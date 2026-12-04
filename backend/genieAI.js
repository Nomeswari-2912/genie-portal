import { createHash } from "node:crypto";
import { isAiConfigured, requestAiContent } from "./sarvam.js";
import { inspectGuardrailInput } from "./guardrails.js";

const CACHE_LIMIT = 256;
const DEFAULT_CACHE_TTL_SECONDS = 300;
const PROVIDERS = new Set(["ollama", "deepseek", "moonshot", "sarvam"]);
const responseCache = new Map();
const usageByMonth = new Map();

export class GenieAiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "GenieAiError";
    this.status = status;
  }
}

function readPositiveInteger(value, fallback, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 0
    ? Math.min(parsed, maximum)
    : fallback;
}

function getProviderConfig(hasImage) {
  const provider = (process.env.GENIE_AI_PROVIDER || "ollama").trim().toLowerCase();
  if (!PROVIDERS.has(provider)) {
    throw new GenieAiError("GENIE_AI_PROVIDER must be ollama, deepseek, moonshot, or sarvam.", 503);
  }

  const externalProvider = provider !== "ollama";
  if (externalProvider && process.env.GENIE_EXTERNAL_AI_ENABLED !== "true") {
    throw new GenieAiError("External AI is disabled. Enable it explicitly in the backend environment to use this provider.", 503);
  }

  const localBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434/v1").trim();
  const selectedModel = hasImage
    ? (process.env.OLLAMA_VISION_MODEL || "qwen3-vl:8b").trim()
    : (process.env.OLLAMA_MODEL || "qwen3:8b").trim();
  const config = {
    provider,
    model: selectedModel,
    baseUrl: localBaseUrl,
    apiKey: "",
  };

  if (provider === "ollama") {
    let url;
    try {
      url = new URL(localBaseUrl);
    } catch {
      throw new GenieAiError("OLLAMA_BASE_URL must be a valid local URL.", 503);
    }
    const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
    if (!["http:", "https:"].includes(url.protocol) || !localHosts.has(url.hostname)) {
      throw new GenieAiError("Ollama must use a loopback URL so student prompts stay on this machine.", 503);
    }
    if (!selectedModel) throw new GenieAiError("Configure an Ollama model in the backend environment.", 503);
    return config;
  }

  if (provider === "deepseek") {
    config.baseUrl = (process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com").trim();
    config.apiKey = (process.env.DEEPSEEK_API_KEY || "").trim();
    config.model = (process.env.DEEPSEEK_MODEL || "deepseek-flash").trim();
  } else if (provider === "moonshot") {
    config.baseUrl = (process.env.MOONSHOT_BASE_URL || "https://api.moonshot.ai/v1").trim();
    config.apiKey = (process.env.MOONSHOT_API_KEY || "").trim();
    config.model = (process.env.MOONSHOT_MODEL || "kimi-k3.1-pro").trim();
  } else {
    config.baseUrl = (process.env.SARVAM_BASE_URL || "https://api.sarvam.ai").trim();
    config.model = hasImage
      ? (process.env.SARVAM_VISION_MODEL || "gemma4").trim()
      : (process.env.SARVAM_MODEL || "sarvam-105b").trim();
    if (!isAiConfigured()) {
      throw new GenieAiError("Sarvam is selected but SARVAM_API_KEY is not configured on the backend.", 503);
    }
  }

  if (provider !== "sarvam" && (!config.apiKey || !config.model || !config.baseUrl)) {
    throw new GenieAiError(`Configure the selected ${provider} provider in the backend environment.`, 503);
  }
  let url;
  try {
    url = new URL(config.baseUrl);
  } catch {
    throw new GenieAiError(`Configure a valid HTTPS base URL for ${provider}.`, 503);
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new GenieAiError(`The ${provider} provider must use HTTPS without embedded credentials.`, 503);
  }
  return config;
}

function getCacheTtlMs() {
  return readPositiveInteger(
    process.env.GENIE_CHAT_CACHE_TTL_SECONDS,
    DEFAULT_CACHE_TTL_SECONDS,
    86400,
  ) * 1000;
}

function hasPersonalContext(messages) {
  const userText = messages
    .filter((message) => message.role === "user" && typeof message.content === "string")
    .map((message) => message.content)
    .join("\n");
  if (!userText) return true;
  const personalQuestion = /\b(?:i|me|my|mine|we|our|personal|account|result|grade|score|progress|assessment)\b/i;
  return personalQuestion.test(userText) || inspectGuardrailInput(userText).privacyWarning;
}

function canCache(messages) {
  return messages.filter((message) => message.role === "user").length === 1 &&
    messages.every((message) => ["system", "user"].includes(message.role)) &&
    messages.every((message) => typeof message.content === "string") &&
    !hasPersonalContext(messages);
}

function cacheKey(config, messages) {
  return createHash("sha256")
    .update(JSON.stringify({ provider: config.provider, model: config.model, messages }))
    .digest("hex");
}

function getCachedAnswer(key, now = Date.now()) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    responseCache.delete(key);
    return null;
  }
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry.text;
}

function setCachedAnswer(key, text, now = Date.now()) {
  const ttlMs = getCacheTtlMs();
  if (!ttlMs) return;
  responseCache.delete(key);
  responseCache.set(key, { text, expiresAt: now + ttlMs });
  while (responseCache.size > CACHE_LIMIT) {
    responseCache.delete(responseCache.keys().next().value);
  }
}

function tokenCount(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function usageFromOpenAi(result) {
  return {
    inputTokens: tokenCount(result?.usage?.prompt_tokens),
    outputTokens: tokenCount(result?.usage?.completion_tokens),
  };
}

function usageFromSarvam(result) {
  return {
    inputTokens: tokenCount(result?.usageMetadata?.promptTokenCount),
    outputTokens: tokenCount(result?.usageMetadata?.candidatesTokenCount),
  };
}

function estimatedCost(provider, usage) {
  if (provider === "ollama" || usage.inputTokens === null || usage.outputTokens === null) {
    return { amount: null, currency: null };
  }
  const inputPrice = (process.env.GENIE_AI_INPUT_PRICE_PER_MILLION || "").trim();
  const outputPrice = (process.env.GENIE_AI_OUTPUT_PRICE_PER_MILLION || "").trim();
  const inputRate = Number(process.env.GENIE_AI_INPUT_PRICE_PER_MILLION);
  const outputRate = Number(process.env.GENIE_AI_OUTPUT_PRICE_PER_MILLION);
  const currency = (process.env.GENIE_AI_COST_CURRENCY || "").trim().toUpperCase();
  if (
    !inputPrice || !outputPrice ||
    !Number.isFinite(inputRate) || inputRate < 0 ||
    !Number.isFinite(outputRate) || outputRate < 0 ||
    !currency
  ) {
    return { amount: null, currency: null };
  }
  return {
    amount: (usage.inputTokens * inputRate + usage.outputTokens * outputRate) / 1_000_000,
    currency,
  };
}

function updateUsage({ provider, model, usage, cost, cacheHit, failed, elapsedMs }) {
  const month = new Date().toISOString().slice(0, 7);
  const key = `${month}:${provider}:${model}`;
  const stats = usageByMonth.get(key) || {
    month,
    provider,
    model,
    modelRequests: 0,
    cacheHits: 0,
    failures: 0,
    inputTokens: 0,
    outputTokens: 0,
    requestsWithTokenUsage: 0,
    estimatedCost: 0,
    costCurrency: cost.currency,
    requestsWithCostEstimate: 0,
    totalLatencyMs: 0,
  };
  if (cacheHit) stats.cacheHits += 1;
  else if (failed) stats.failures += 1;
  else {
    stats.modelRequests += 1;
    stats.totalLatencyMs += elapsedMs;
    if (usage.inputTokens !== null && usage.outputTokens !== null) {
      stats.inputTokens += usage.inputTokens;
      stats.outputTokens += usage.outputTokens;
      stats.requestsWithTokenUsage += 1;
    }
    if (cost.amount !== null) {
      stats.estimatedCost += cost.amount;
      stats.costCurrency = cost.currency;
      stats.requestsWithCostEstimate += 1;
    }
  }
  usageByMonth.set(key, stats);
  console.info("[genie-ai-usage]", JSON.stringify({
    provider,
    model,
    cacheHit,
    failed,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    estimatedCost: cost.amount,
    currency: cost.currency,
    elapsedMs,
  }));
}

function dataUrlToGeminiPart(url) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(url);
  if (!match) throw new GenieAiError("The uploaded image could not be prepared for the selected AI provider.", 400);
  return { inline_data: { mime_type: match[1], data: match[2] } };
}

function toSarvamContents(messages) {
  return messages.map((message) => {
    const role = message.role === "assistant" ? "model" : message.role;
    const content = typeof message.content === "string" ? [{ type: "text", text: message.content }] : message.content;
    const parts = content.map((part) => {
      if (part.type === "text") return { text: part.text };
      if (part.type === "image_url" && typeof part.image_url?.url === "string") {
        return dataUrlToGeminiPart(part.image_url.url);
      }
      throw new GenieAiError("The selected AI provider does not support this message format.", 400);
    });
    return { role, parts };
  });
}

function openAiContentText(content) {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content.map((part) => typeof part?.text === "string" ? part.text : "").join("\n").trim();
  }
  return "";
}

async function requestOpenAiCompatible(config, messages, fetchImpl) {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const response = await fetchImpl(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2,
      max_tokens: 1200,
      stream: false,
    }),
  });
  if (!response.ok) {
    console.warn(`[genie-ai] ${config.provider} returned HTTP ${response.status}.`);
    throw new GenieAiError(
      response.status === 401 || response.status === 403
        ? `The selected ${config.provider} provider could not authorize this request.`
        : "The selected AI provider could not answer right now.",
      response.status === 429 ? 429 : 502,
    );
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new GenieAiError("The selected AI provider returned an unreadable response.", 502);
  }
  const text = openAiContentText(result?.choices?.[0]?.message?.content);
  if (!text) throw new GenieAiError("The selected AI provider returned no answer.", 502);
  return { text, usage: usageFromOpenAi(result) };
}

async function requestSarvam(config, messages, fetchImpl) {
  const upstream = await requestAiContent({
    contents: toSarvamContents(messages),
    generationConfig: { temperature: 0.2, maxOutputTokens: 1200 },
  }, { maxAttempts: 1, fetchImpl });
  let result;
  try {
    result = await upstream.json();
  } catch {
    throw new GenieAiError("Sarvam returned an unreadable response.", 502);
  }
  if (!upstream.ok) {
    console.warn(`[genie-ai] sarvam returned HTTP ${upstream.status}.`);
    throw new GenieAiError(
      upstream.status === 401 || upstream.status === 403
        ? "Sarvam could not authorize this request. Check the backend configuration."
        : "Sarvam could not answer right now.",
      upstream.status === 429 ? 429 : 502,
    );
  }
  const text = result?.candidates?.[0]?.content?.parts
    ?.map((part) => typeof part.text === "string" ? part.text : "")
    .join("\n")
    .trim();
  if (!text) throw new GenieAiError("Sarvam returned no answer.", 502);
  return { text, usage: usageFromSarvam(result) };
}

export async function requestGenieCompletion({ messages, hasImage = false, fetchImpl = fetch }) {
  if (!Array.isArray(messages) || messages.length < 1) {
    throw new GenieAiError("A chat message is required.", 400);
  }
  const config = getProviderConfig(hasImage);
  const mayCache = canCache(messages) && getCacheTtlMs() > 0;
  const key = mayCache ? cacheKey(config, messages) : null;
  if (key) {
    const cachedText = getCachedAnswer(key);
    if (cachedText) {
      updateUsage({
        provider: config.provider,
        model: config.model,
        usage: { inputTokens: null, outputTokens: null },
        cost: { amount: null, currency: null },
        cacheHit: true,
        failed: false,
        elapsedMs: 0,
      });
      return { text: cachedText, provider: config.provider, model: config.model, cacheHit: true };
    }
  }

  const startedAt = Date.now();
  try {
    const result = config.provider === "sarvam"
      ? await requestSarvam(config, messages, fetchImpl)
      : await requestOpenAiCompatible(config, messages, fetchImpl);
    const cost = estimatedCost(config.provider, result.usage);
    if (key) setCachedAnswer(key, result.text);
    updateUsage({
      provider: config.provider,
      model: config.model,
      usage: result.usage,
      cost,
      cacheHit: false,
      failed: false,
      elapsedMs: Date.now() - startedAt,
    });
    return {
      ...result,
      provider: config.provider,
      model: config.model,
      cacheHit: false,
      estimatedCost: cost.amount,
      currency: cost.currency,
    };
  } catch (error) {
    updateUsage({
      provider: config.provider,
      model: config.model,
      usage: { inputTokens: null, outputTokens: null },
      cost: { amount: null, currency: null },
      cacheHit: false,
      failed: true,
      elapsedMs: Date.now() - startedAt,
    });
    if (error instanceof GenieAiError) throw error;
    if (config.provider === "ollama") {
      throw new GenieAiError("Local Ollama is unavailable. Start Ollama and pull the configured model.", 503);
    }
    throw new GenieAiError(`Could not reach the selected ${config.provider} provider.`, 502);
  }
}

export function getGenieAiUsage() {
  return [...usageByMonth.values()].map((item) => ({
    ...item,
    averageLatencyMs: item.modelRequests ? Math.round(item.totalLatencyMs / item.modelRequests) : null,
    estimatedCost: item.modelRequests > 0 && item.requestsWithCostEstimate === item.modelRequests
      ? item.estimatedCost
      : null,
  }));
}

export function clearGenieAiCache() {
  responseCache.clear();
}

export function clearGenieAiUsage() {
  usageByMonth.clear();
}
