// Centralized Perplexity AI (Sonar) service.
//
// The rest of the backend was written against the Gemini generateContent
// API. To keep every existing endpoint, prompt, and response parser working
// unchanged, this module accepts the same Gemini-style payload
//   { contents: [{ role, parts: [{ text } | { inline_data }] }],
//     generationConfig: { temperature, maxOutputTokens, ... } }
// translates it to the OpenAI-compatible Perplexity chat/completions format,
// and returns a real Response whose JSON body is Gemini-shaped:
//   { candidates: [{ content: { parts: [{ text }] }, finishReason }], ... }
//
// API docs: https://docs.perplexity.ai/docs/sonar/openai-compatibility
//   POST {PERPLEXITY_BASE_URL}/chat/completions
//   Authorization: Bearer $PERPLEXITY_API_KEY

const DEFAULT_BASE_URL = "https://api.perplexity.ai";
const DEFAULT_MODEL = "sonar"; // cheap general-purpose sonar model; use sonar-pro for higher quality
const DEFAULT_TIMEOUT_MS = 30 * 1000;
const MAX_ATTEMPTS = 3; // initial try + 2 retries for transient failures
const RETRYABLE_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);
// Account-level billing/quota problems are not transient — they must not be
// retried and should surface to the user as a clear "top up" message.
const BILLING_PATTERN = /insufficient balance|suspended|recharge|billing|arrears|payment|no available quota|quota.{0,20}exceed|credit/i;

export function isAiConfigured() {
  return Boolean(process.env.PERPLEXITY_API_KEY && process.env.PERPLEXITY_API_KEY.trim());
}

export function aiModel() {
  return (process.env.PERPLEXITY_MODEL || "").trim() || DEFAULT_MODEL;
}

function aiBaseUrl() {
  return (process.env.PERPLEXITY_BASE_URL || "").trim().replace(/\/+$/, "") || DEFAULT_BASE_URL;
}

// ---- Gemini payload -> OpenAI messages ------------------------------------

function mapRole(role) {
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
      // Perplexity Sonar does not accept audio input.
      return null;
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
  const text = textFromOpenAIContent(choice?.message?.content).trim();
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
 * Drop-in replacement for the old requestGeminiContent().
 * Returns a Response with a Gemini-shaped JSON body on success,
 * or an OpenAI-style error body ({ error: { message } }) on failure —
 * both shapes are already understood by every existing endpoint.
 */
export async function requestAiContent(payload = {}) {
  if (!isAiConfigured()) {
    return jsonResponse(
      { error: { message: "Perplexity AI is not configured. Add PERPLEXITY_API_KEY to your local .env file and restart the app." } },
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
  const requestBody = {
    model: aiModel(),
    messages,
    temperature: typeof generation.temperature === "number" ? generation.temperature : undefined,
    max_tokens: typeof generation.maxOutputTokens === "number" ? generation.maxOutputTokens : undefined,
    top_p: typeof generation.topP === "number" ? generation.topP : undefined,
  };
  // Strip undefined so the API receives a clean payload.
  for (const key of Object.keys(requestBody)) {
    if (requestBody[key] === undefined) delete requestBody[key];
  }

  let lastError = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await sleep(400 * attempt + Math.floor(Math.random() * 300));
    }

    let upstream;
    try {
      upstream = await fetch(`${aiBaseUrl()}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        body: JSON.stringify(requestBody),
      });
    } catch (error) {
      lastError = error;
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      console.warn(`Perplexity request failed (${timedOut ? "timeout" : "network"}), attempt ${attempt + 1}/${MAX_ATTEMPTS}.`);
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
    const message = result?.error?.message || upstream.statusText || "Perplexity request failed.";
    console.warn(`Perplexity returned HTTP ${status}: ${message}`);

    if (BILLING_PATTERN.test(message)) {
      return jsonResponse(
        { error: { message, type: "billing_error", code: result?.error?.code } },
        402
      );
    }

    // Non-retryable client errors surface immediately.
    if (!RETRYABLE_STATUSES.has(status) || attempt === MAX_ATTEMPTS - 1) {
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
