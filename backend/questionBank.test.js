import test from "node:test";
import assert from "node:assert/strict";
import {
  QuestionBankError,
  generateQuestionsWithClaude,
  makeQuestionRecord,
  questionDuplicateKey,
  updateQuestionRecord,
  validateGenerationRequest,
  validateQuestionPayload,
} from "./questionBank.js";

const questionInput = {
  title: "Explain encapsulation",
  category: "technical",
  courseName: "",
  subject: "Object-oriented programming",
  difficulty: "L1",
  companyName: "",
  jobRole: "",
  programmingLanguage: "",
  description: "What is encapsulation?",
  expectedAnswer: "It bundles data and behavior while controlling access.",
  concepts: ["data hiding"],
  followUps: ["How does encapsulation help maintainability?"],
  answerPoints: ["Access modifiers"],
  marks: 10,
  evaluationCriteria: ["Accuracy"],
  coding: null,
};

test("validates structured questions and requires coding details for coding category", () => {
  assert.equal(validateQuestionPayload(questionInput).title, questionInput.title);
  assert.throws(
    () => validateQuestionPayload({ ...questionInput, category: "coding" }),
    (error) => error instanceof QuestionBankError && error.message.includes("Coding questions require"),
  );
});

test("question duplicate key ignores title punctuation and case", () => {
  const first = validateQuestionPayload(questionInput);
  const second = validateQuestionPayload({ ...questionInput, title: "EXPLAIN: Encapsulation!" });
  assert.equal(questionDuplicateKey(first), questionDuplicateKey(second));
});

test("editing a question creates a new draft version and records the prior version", () => {
  let edited = { ...makeQuestionRecord(validateQuestionPayload(questionInput), "claude"), status: "published", approved: true, published: true };
  for (let version = 2; version <= 5; version += 1) {
    edited = updateQuestionRecord(edited, validateQuestionPayload({ ...questionInput, title: `Explain encapsulation ${version}` }));
  }
  assert.equal(edited.version, 5);
  assert.equal(edited.history.length, 2);
  assert.equal(edited.history[1].snapshot.title, "Explain encapsulation 4");
  assert.equal(edited.status, "draft");
  assert.equal(edited.approved, false);
  assert.equal(edited.published, false);
});

test("Claude generation rejects invalid batches and makes no call when unconfigured", async () => {
  assert.throws(
    () => validateGenerationRequest({ category: "technical", difficulty: "L1", count: 9 }),
    QuestionBankError,
  );
  let called = false;
  await assert.rejects(
    generateQuestionsWithClaude(
      { category: "technical", difficulty: "L1", count: 1 },
      { env: {}, fetchImpl: async () => { called = true; } },
    ),
    (error) => error instanceof QuestionBankError && error.status === 503,
  );
  assert.equal(called, false);
});

test("Claude batch generation enforces requested metadata and parses the structured response", async () => {
  const payload = {
    questions: [{
      ...questionInput,
      category: "basic",
      difficulty: "L1",
      courseName: "made-up course",
      subject: "made-up subject",
      companyName: "made-up company",
    }],
  };
  let requestOptions;
  const result = await generateQuestionsWithClaude(
    {
      category: "technical",
      difficulty: "L3",
      count: 1,
      courseName: "Verified course",
      subject: "Databases",
      companyName: "",
      jobRole: "Developer",
      programmingLanguage: "",
      syllabusContext: "",
    },
    {
      env: { ANTHROPIC_API_KEY: "test-key", ANTHROPIC_MODEL: "test-model" },
      fetchImpl: async (_url, options) => {
        requestOptions = options;
        return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(payload) }] }), { status: 200 });
      },
    },
  );
  assert.equal(requestOptions.headers["x-api-key"], "test-key");
  assert.equal(result[0].category, "technical");
  assert.equal(result[0].difficulty, "L3");
  assert.equal(result[0].courseName, "Verified course");
  assert.equal(result[0].subject, "Databases");
  assert.equal(result[0].companyName, "");
});
