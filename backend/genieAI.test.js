import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import {
  clearGenieAiCache,
  clearGenieAiUsage,
  getGenieAiUsage,
  requestGenieCompletion,
} from "./genieAI.js";

const environmentKeys = [
  "GENIE_AI_PROVIDER",
  "GENIE_EXTERNAL_AI_ENABLED",
  "GENIE_CHAT_CACHE_TTL_SECONDS",
  "OLLAMA_BASE_URL",
  "OLLAMA_MODEL",
  "OLLAMA_VISION_MODEL",
  "DEEPSEEK_API_KEY",
  "DEEPSEEK_BASE_URL",
  "DEEPSEEK_MODEL",
  "MOONSHOT_API_KEY",
  "MOONSHOT_BASE_URL",
  "MOONSHOT_MODEL",
  "SARVAM_API_KEY",
  "SARVAM_BASE_URL",
  "SARVAM_MODEL",
  "SARVAM_VISION_MODEL",
  "GENIE_AI_INPUT_PRICE_PER_MILLION",
  "GENIE_AI_OUTPUT_PRICE_PER_MILLION",
  "GENIE_AI_COST_CURRENCY",
];
const originalEnvironment = new Map(environmentKeys.map((key) => [key, process.env[key]]));

beforeEach(() => {
  for (const key of environmentKeys) delete process.env[key];
  clearGenieAiCache();
  clearGenieAiUsage();
});

after(() => {
  for (const [key, value] of originalEnvironment) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function fakeResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const basicMessages = [
  { role: "system", content: "You are Genie." },
  { role: "user", content: "What is recursion?" },
];

test("defaults to local Ollama and records available token usage without paid calls", async () => {
  let requestUrl = "";
  let requestOptions;
  const result = await requestGenieCompletion({
    messages: basicMessages,
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return fakeResponse({
        choices: [{ message: { content: "A function calling itself." } }],
        usage: { prompt_tokens: 14, completion_tokens: 8 },
      });
    },
  });

  assert.equal(requestUrl, "http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(JSON.parse(requestOptions.body).model, "qwen3:8b");
  assert.equal(requestOptions.headers.authorization, undefined);
  assert.equal(result.provider, "ollama");
  assert.equal(result.text, "A function calling itself.");
  assert.equal(result.estimatedCost, null);
  assert.equal(getGenieAiUsage()[0].inputTokens, 14);
});

test("blocks external providers unless explicitly enabled", async () => {
  process.env.GENIE_AI_PROVIDER = "deepseek";
  process.env.DEEPSEEK_API_KEY = "test-key";
  let calls = 0;

  await assert.rejects(
    requestGenieCompletion({ messages: basicMessages, fetchImpl: async () => { calls += 1; } }),
    { status: 503 },
  );
  assert.equal(calls, 0);
});

test("requires HTTPS for external provider endpoints", async () => {
  process.env.GENIE_AI_PROVIDER = "deepseek";
  process.env.GENIE_EXTERNAL_AI_ENABLED = "true";
  process.env.DEEPSEEK_API_KEY = "test-key";
  process.env.DEEPSEEK_BASE_URL = "http://example.com";
  let calls = 0;

  await assert.rejects(
    requestGenieCompletion({ messages: basicMessages, fetchImpl: async () => { calls += 1; } }),
    /must use HTTPS/,
  );
  assert.equal(calls, 0);
});

test("uses configured provider prices only when token usage and rates are available", async () => {
  process.env.GENIE_AI_PROVIDER = "deepseek";
  process.env.GENIE_EXTERNAL_AI_ENABLED = "true";
  process.env.DEEPSEEK_API_KEY = "test-key";
  process.env.GENIE_AI_INPUT_PRICE_PER_MILLION = "1";
  process.env.GENIE_AI_OUTPUT_PRICE_PER_MILLION = "2";
  process.env.GENIE_AI_COST_CURRENCY = "USD";

  const result = await requestGenieCompletion({
    messages: basicMessages,
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.authorization, "Bearer test-key");
      return fakeResponse({
        choices: [{ message: { content: "Answer." } }],
        usage: { prompt_tokens: 2, completion_tokens: 3 },
      });
    },
  });

  assert.equal(result.estimatedCost, 8 / 1_000_000);
  assert.equal(result.currency, "USD");
});

test("uses a single mocked Sarvam request and preserves the system role", async () => {
  process.env.GENIE_AI_PROVIDER = "sarvam";
  process.env.GENIE_EXTERNAL_AI_ENABLED = "true";
  process.env.SARVAM_API_KEY = "test-sarvam-key";
  let calls = 0;
  const result = await requestGenieCompletion({
    messages: basicMessages,
    fetchImpl: async (url, options) => {
      calls += 1;
      assert.equal(url, "https://api.sarvam.ai/v2/chat/completions");
      assert.equal(options.headers["api-subscription-key"], "test-sarvam-key");
      const request = JSON.parse(options.body);
      assert.equal(request.messages[0].role, "system");
      return fakeResponse({
        choices: [{ message: { content: "Mocked Sarvam answer." } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      });
    },
  });

  assert.equal(calls, 1);
  assert.equal(result.text, "Mocked Sarvam answer.");
  assert.equal(result.provider, "sarvam");
});

test("caches eligible repeated text-only questions in memory", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return fakeResponse({
      choices: [{ message: { content: "A cached answer." } }],
      usage: { prompt_tokens: 9, completion_tokens: 4 },
    });
  };

  const first = await requestGenieCompletion({ messages: basicMessages, fetchImpl });
  const second = await requestGenieCompletion({ messages: basicMessages, fetchImpl });

  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);
  assert.equal(second.text, first.text);
  assert.equal(calls, 1);
  assert.equal(getGenieAiUsage()[0].cacheHits, 1);
});

test("does not cache personal questions or conversation history", async () => {
  process.env.GENIE_CHAT_CACHE_TTL_SECONDS = "300";
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return fakeResponse({ choices: [{ message: { content: "Answer." } }] });
  };

  const personalMessages = [
    { role: "system", content: "You are Genie." },
    { role: "user", content: "What is my progress?" },
  ];
  await requestGenieCompletion({ messages: personalMessages, fetchImpl });
  await requestGenieCompletion({ messages: personalMessages, fetchImpl });
  await requestGenieCompletion({
    messages: [
      { role: "system", content: "You are Genie." },
      { role: "user", content: "What is recursion?" },
      { role: "assistant", content: "An answer." },
      { role: "user", content: "Can you explain again?" },
    ],
    fetchImpl,
  });
  assert.equal(calls, 3);
});

test("rejects non-loopback Ollama URLs", async () => {
  process.env.OLLAMA_BASE_URL = "https://example.com/v1";
  let calls = 0;

  await assert.rejects(
    requestGenieCompletion({ messages: basicMessages, fetchImpl: async () => { calls += 1; } }),
    /loopback URL/,
  );
  assert.equal(calls, 0);
});

test("does not fall back to an external provider when local inference fails", async () => {
  process.env.GENIE_EXTERNAL_AI_ENABLED = "true";
  process.env.DEEPSEEK_API_KEY = "test-key";
  let calls = 0;

  await assert.rejects(
    requestGenieCompletion({
      messages: basicMessages,
      fetchImpl: async () => {
        calls += 1;
        throw new Error("local server unavailable");
      },
    }),
    /Local Ollama is unavailable/,
  );
  assert.equal(calls, 1);
});
