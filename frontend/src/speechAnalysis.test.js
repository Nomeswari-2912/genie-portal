import test from "node:test";
import assert from "node:assert/strict";
import { analyzeAnswerSpeech } from "./speechAnalysis.js";

test("speech metrics count words and filler phrases in Hindi and Telugu transcripts", async () => {
  const metrics = await analyzeAnswerSpeech({
    transcript: "उम्म, मैंने एक छोटा प्रोजेक्ट बनाया। అంటే, నేను బృందంతో పని చేశాను.",
  });

  assert.equal(metrics.fillerWords, 2);
  assert.ok(metrics.wordCount >= 10);
  assert.ok(metrics.clarity >= 0 && metrics.clarity <= 100);
});
