// Centralized Sarvam AI service.
//
// The rest of the backend was written against the Gemini generateContent
// API. To keep every existing endpoint, prompt, and response parser working
// unchanged, this module accepts the same Gemini-style payload
//   { contents: [{ role, parts: [{ text } | { inline_data }] }],
//     generationConfig: { temperature, maxOutputTokens, responseMimeType, ... } }
// translates it to Sarvam's OpenAI-compatible chat/completions format,
// and returns a real Response whose JSON body is Gemini-shaped:
//   { candidates: [{ content: { parts: [{ text }] }, finishReason }], ... }
//
// API docs: https://docs.sarvam.ai/api-reference/chat/chat-completions-v2
//   POST {SARVAM_BASE_URL}/v2/chat/completions
//   api-subscription-key: $SARVAM_API_KEY   (Authorization: Bearer also works)
//
// Model routing:
//   - text-only requests  -> SARVAM_MODEL            (default sarvam-105b)
//   - requests with images -> SARVAM_VISION_MODEL    (default gemma4; the
//     sarvam-105b chat models are text-only, while gemma4/glm5.3-flash/etc.
//     accept inline image_url parts on /v2/chat/completions)
//   - audio input is not supported by the chat API (same limitation as before)

const DEFAULT_BASE_URL = "https://api.sarvam.ai";
const DEFAULT_MODEL = "sarvam-105b";          // flagship: reasoning, coding, 128K ctx
const DEFAULT_VISION_MODEL = "gemma4";        // text + image on /v2
const DEFAULT_TIMEOUT_MS = 30 * 1000;
const MAX_ATTEMPTS = 3; // initial try + 2 retries for transient failures
const RETRYABLE_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);
// Account-level billing/quota problems are not transient — they must not be
// retried and should surface to the user as a clear "top up" message.
const BILLING_PATTERN = /insufficient|suspended|recharge|billing|arrears|payment|no available quota|quota.{0,20}exceed|credit|balance|top.?up|plan/i;

export function isAiConfigured() {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim());
}

export function aiModel() {
  return (process.env.SARVAM_MODEL || "").trim() || DEFAULT_MODEL;
}

function aiVisionModel() {
  return (process.env.SARVAM_VISION_MODEL || "").trim() || DEFAULT_VISION_MODEL;
}

function aiBaseUrl() {
  return (process.env.SARVAM_BASE_URL || "").trim().replace(/\/+$/, "") || DEFAULT_BASE_URL;
}

// sarvam-105b thinks by default and reasoning tokens are billed as completion
// tokens — with small max_tokens budgets the reply comes back empty. Default
// to "none" (verified: content populates immediately, no reasoning overhead);
// override with SARVAM_REASONING_EFFORT=low|minimal|medium|high|xhigh|max.
function reasoningEffort() {
  const value = (process.env.SARVAM_REASONING_EFFORT || "").trim().toLowerCase();
  return ["none", "minimal", "low", "medium", "high", "xhigh", "max"].includes(value) ? value : "none";
}

// ---- Gemini payload -> OpenAI messages ------------------------------------

function mapRole(role) {
  if (role === "system") return "system";
  return role === "model" || role === "assistant" ? "assistant" : "user";
}

function partToOpenAI(part) {
  if (typeof part?.text === "string" && part.text) {
    return { type: "text", text: part.text };
  }
  const inline = part?.inline_data;
  if (inline?.data) {
    const mime = typeof inline.mime_type === "string" && inline.mime_type.trim()
      ? inline.mime_type.trim()
      : "application/octet-stream";
    if (mime.startsWith("audio/")) {
      // Sarvam chat completions do not accept audio input.
      return null;
    }
    if (!mime.startsWith("image/")) {
      return null; // documents/video are not supported by the chat API
    }
    return { type: "image_url", image_url: { url: `data:${mime};base64,${inline.data}` } };
  }
  return null;
}

function payloadHasAudio(contents) {
  if (!Array.isArray(contents)) return false;
  return contents.some((turn) =>
    Array.isArray(turn?.parts) && turn.parts.some((part) => {
      const mime = part?.inline_data?.mime_type;
      return typeof mime === "string" && mime.startsWith("audio/");
    })
  );
}

function payloadHasImage(contents) {
  if (!Array.isArray(contents)) return false;
  return contents.some((turn) =>
    Array.isArray(turn?.parts) && turn.parts.some((part) => {
      const mime = part?.inline_data?.mime_type;
      return typeof mime === "string" && mime.startsWith("image/");
    })
  );
}

export function toOpenAIMessages(contents) {
  if (!Array.isArray(contents)) return [];
  const messages = [];
  for (const turn of contents) {
    const parts = Array.isArray(turn?.parts) ? turn.parts : [];
    const converted = parts.map(partToOpenAI).filter(Boolean);
    if (!converted.length) continue;

    // OpenAI accepts a plain string for text-only messages; multipart content
    // (text + image) must be an array of typed parts.
    const isTextOnly = converted.every((part) => part.type === "text");
    messages.push({
      role: mapRole(turn?.role),
      content: isTextOnly
        ? converted.map((part) => part.text).join("\n")
        : converted,
    });
  }
  return messages;
}

// ---- OpenAI response -> Gemini-shaped response ------------------------------

function textFromOpenAIContent(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("\n")
      .trim();
  }
  return "";
}

export function toGeminiShape(openaiJson) {
  const choice = openaiJson?.choices?.[0];
  const message = choice?.message || {};
  // sarvam-105b may return an empty content when the token budget was spent
  // on reasoning — fall back to reasoning_content rather than returning "".
  const text = textFromOpenAIContent(message.content).trim()
    || String(message.reasoning_content || "").trim();
  const usage = openaiJson?.usage;
  return {
    candidates: [{
      content: { role: "model", parts: text ? [{ text }] : [] },
      finishReason: typeof choice?.finish_reason === "string" ? choice.finish_reason.toUpperCase() : "STOP",
      index: 0,
    }],
    model: openaiJson?.model || aiModel(),
    usageMetadata: usage ? {
      promptTokenCount: usage.prompt_tokens,
      candidatesTokenCount: usage.completion_tokens,
      totalTokenCount: usage.total_tokens,
    } : undefined,
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---- Main entry point --------------------------------------------------------

/**
 * Drop-in replacement for the old requestGeminiContent()/requestAiContent().
 * Returns a Response with a Gemini-shaped JSON body on success,
 * or an OpenAI-style error body ({ error: { message } }) on failure —
 * both shapes are already understood by every existing endpoint.
 */
export async function requestAiContent(payload = {}, options = {}) {
  const maxAttempts = Number.isInteger(options.maxAttempts)
    ? Math.max(1, Math.min(options.maxAttempts, MAX_ATTEMPTS))
    : MAX_ATTEMPTS;
  const fetchImpl = typeof options.fetchImpl === "function" ? options.fetchImpl : fetch;

  if (!isAiConfigured()) {
    return jsonResponse(
      { error: { message: "Sarvam AI is not configured. Add SARVAM_API_KEY to your local .env file and restart the app." } },
      503
    );
  }

  if (payloadHasAudio(payload.contents)) {
    return jsonResponse(
      { error: { message: "The configured AI provider does not support audio input. Type your answer instead of using voice." } },
      400
    );
  }

  const messages = toOpenAIMessages(payload.contents);
  if (!messages.length) {
    return jsonResponse({ error: { message: "The AI request contained no messages." } }, 400);
  }

  const generation = payload.generationConfig || {};
  const hasImage = payloadHasImage(payload.contents);
  const model = hasImage ? aiVisionModel() : aiModel();
  const requestBody = {
    model,
    messages,
    temperature: typeof generation.temperature === "number" ? generation.temperature : undefined,
    max_tokens: typeof generation.maxOutputTokens === "number" ? generation.maxOutputTokens : undefined,
    top_p: typeof generation.topP === "number" ? generation.topP : undefined,
    reasoning_effort: reasoningEffort(),
  };
  // Gemini's responseMimeType: "application/json" maps to Sarvam's
  // OpenAI-compatible JSON mode (prompts already demand JSON output).
  if (generation.responseMimeType === "application/json") {
    requestBody.response_format = { type: "json_object" };
  }
  // Strip undefined so the API receives a clean payload.
  for (const key of Object.keys(requestBody)) {
    if (requestBody[key] === undefined) delete requestBody[key];
  }

  let lastError = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      await sleep(400 * attempt + Math.floor(Math.random() * 300));
    }

    let upstream;
    try {
      upstream = await fetchImpl(`${aiBaseUrl()}/v2/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // Sarvam's documented auth header; Bearer is also accepted.
          "api-subscription-key": process.env.SARVAM_API_KEY,
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        body: JSON.stringify(requestBody),
      });
    } catch (error) {
      lastError = error;
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      console.warn(`Sarvam request failed (${timedOut ? "timeout" : "network"}), attempt ${attempt + 1}/${maxAttempts}.`);
      continue; // retry network errors and timeouts
    }

    let result;
    try {
      result = await upstream.json();
    } catch {
      result = null;
    }

    if (upstream.ok) {
      return jsonResponse(toGeminiShape(result));
    }

    const status = upstream.status;
    const message = result?.error?.message || upstream.statusText || "Sarvam request failed.";
    // Never log the API key — only the status and provider message.
    console.warn(`Sarvam returned HTTP ${status}: ${message}`);

    if (BILLING_PATTERN.test(message) || status === 402 || status === 403) {
      return jsonResponse(
        { error: { message, type: "billing_error", code: result?.error?.code } },
        status === 403 ? 403 : 402
      );
    }

    // Non-retryable client errors surface immediately.
    if (!RETRYABLE_STATUSES.has(status) || attempt === maxAttempts - 1) {
      return jsonResponse(
        { error: { message, type: result?.error?.type || "api_error", code: result?.error?.code } },
        status
      );
    }
    lastError = new Error(message);
  }

  return jsonResponse(
    { error: { message: lastError?.name === "TimeoutError"
      ? "The AI service timed out. Please try again shortly."
      : "Could not reach the AI service. Check the server connection and try again." } },
    502
  );
}
