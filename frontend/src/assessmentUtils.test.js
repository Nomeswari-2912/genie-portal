import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_TOPICS } from "./assessmentBank.js";
import {
  ADVANCED_AGENTIC_TOPICS,
  ADVANCED_CORE_TOPICS,
  ADVANCED_SECTION_DEFINITIONS,
} from "./advancedAssessmentBank.js";
import {
  ASSESSMENT_QUESTION_BANK,
  ASSESSMENT_LEVELS,
  createQuestionSet,
  getCertificateId,
  getCertificationProgress,
  scoreAssessment,
} from "./assessmentUtils.js";

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

test("each assessment level gets its configured number of unique questions", () => {
  assert.deepEqual(ADVANCED_AGENTIC_TOPICS, [
    "Generative AI",
    "LLM Foundation & Prompt Engineering",
    "MCP",
    "Responsible AI & Security Guardrails",
    "RAG Pipeline",
    "Token Harness and Economics",
    "Software Engineering",
    "Agentic AI & Agents",
    "Vector Database",
    "AI Evaluations",
  ]);
  assert.deepEqual(ADVANCED_CORE_TOPICS, [
    "Agile Project Management",
    "Programming",
    "APIs",
    "Databases",
    "Data Structures",
  ]);
  assert.deepEqual(
    ASSESSMENT_LEVELS.map(({ id, questions, minutes }) => [id, questions, minutes]),
    [["beginner", 20, 30], ["intermediate", 30, 45], ["advanced", 60, 90]],
  );
  const advancedLevels = ASSESSMENT_LEVELS.filter((level) => level.name === "Advanced");
  assert.equal(advancedLevels.length, 1);
  assert.equal(advancedLevels[0].questions, 60);
  assert.equal(advancedLevels[0].minutes, 90);

  const bankById = new Map(ASSESSMENT_QUESTION_BANK.map((item) => [item.id, item]));
  const questionSets = [];
  for (const level of ASSESSMENT_LEVELS) {
    const questions = createQuestionSet(level.id, ASSESSMENT_QUESTION_BANK, seededRandom(42));
    questionSets.push(questions);
    assert.equal(questions.length, level.questions);
    assert.equal(new Set(questions.map((item) => item.id)).size, level.questions);
    assert.ok(questions.every((item) => item.answer >= 0 && item.answer < item.options.length));
    assert.ok(questions.every((item) => item.options[item.answer] === bankById.get(item.id).options[bankById.get(item.id).answer]));
    assert.ok(questions.every((item) => item.options.length === 4 && new Set(item.options).size === 4));
    assert.equal(new Set(questions.map((item) => item.prompt)).size, questions.length);
  }

  const combinedQuestions = questionSets.flat();
  assert.equal(new Set(combinedQuestions.map((item) => item.id)).size, combinedQuestions.length);
  assert.equal(new Set(combinedQuestions.map((item) => item.prompt)).size, combinedQuestions.length);

  const beginnerCounts = Object.fromEntries(ASSESSMENT_TOPICS.map((topic) => [
    topic, questionSets[0].filter((item) => item.topic === topic).length,
  ]));
  assert.deepEqual(Object.values(beginnerCounts), [2, 2, 2, 2, 3, 3, 2, 2, 2]);
  assert.ok(questionSets[0].every((item) => item.difficulty === "beginner"));

  const intermediateCounts = Object.fromEntries(ASSESSMENT_TOPICS.map((topic) => [
    topic, questionSets[1].filter((item) => item.topic === topic).length,
  ]));
  assert.deepEqual(Object.values(intermediateCounts), [3, 3, 3, 4, 5, 3, 2, 3, 4]);
  assert.ok(questionSets[1].every((item) => item.difficulty === "intermediate"));

  const advanced = questionSets[2];
  assert.deepEqual(
    advanced.slice(0, 30).map((item) => item.topic),
    ADVANCED_CORE_TOPICS.flatMap((topic) => Array(6).fill(topic)),
  );
  assert.deepEqual(
    advanced.slice(30).map((item) => item.topic),
    ADVANCED_AGENTIC_TOPICS.flatMap((topic) => Array(3).fill(topic)),
  );
  assert.ok(advanced.slice(0, 30).every((item) => item.sectionId === "core-engineering"));
  assert.ok(advanced.slice(30).every((item) => item.sectionId === "agentic-ai-frontier"));
  assert.deepEqual(ADVANCED_SECTION_DEFINITIONS.map(({ questions }) => questions), [30, 30]);
});

test("assessment score includes unanswered questions and topic performance", () => {
  const questions = createQuestionSet("beginner", ASSESSMENT_QUESTION_BANK, seededRandom(22));
  const answers = Object.fromEntries(questions.slice(0, 7).map((item) => [item.id, item.answer]));
  const score = scoreAssessment({ levelId: "beginner", questions, answers, elapsedSeconds: 93.8 });

  assert.equal(score.correct, 7);
  assert.equal(score.unanswered, 13);
  assert.equal(score.incorrect, 0);
  assert.equal(score.percentage, 35);
  assert.equal(score.passed, false);
  assert.equal(score.elapsedSeconds, 93);
  assert.equal(score.marks, 7);
  assert.equal(score.review.length, questions.length);
  assert.ok(score.review.every((item) => item.explanation && item.correctAnswer));
  assert.ok(score.topics.every((item) => item.total > 0));
});

test("retakes can draw different question sets", () => {
  for (const level of ASSESSMENT_LEVELS) {
    const firstSet = createQuestionSet(level.id, ASSESSMENT_QUESTION_BANK, seededRandom(18));
    const secondSet = createQuestionSet(level.id, ASSESSMENT_QUESTION_BANK, seededRandom(91));
    assert.notDeepEqual(firstSet.map((item) => item.id).sort(), secondSet.map((item) => item.id).sort());
  }
});

test("advanced scoring reports two separate 30-question sections", () => {
  const questions = createQuestionSet("advanced", ASSESSMENT_QUESTION_BANK, seededRandom(4));
  const score = scoreAssessment({
    levelId: "advanced",
    questions,
    answers: Object.fromEntries(questions.slice(0, 12).map((item) => [item.id, item.answer])),
    elapsedSeconds: 120,
  });
  assert.deepEqual(score.sections.map(({ name, total }) => [name, total]), [
    ["Core Engineering", 30],
    ["Agentic AI & Frontier Engineering", 30],
  ]);
  assert.equal(score.correct, 12);
  assert.equal(score.unanswered, 48);
  assert.equal(score.review.length, 60);
  assert.ok(score.review.slice(0, 30).every((item) => item.sectionId === "core-engineering"));
  assert.ok(score.review.slice(30).every((item) => item.sectionId === "agentic-ai-frontier"));
});

test("certificate is issued only after every level has a passing attempt", () => {
  const attempts = ASSESSMENT_LEVELS.map((level, index) => ({
    id: `abcd123${index + 1}-attempt`,
    levelId: level.id,
    passed: true,
    completedAt: `2026-01-0${index + 1}T00:00:00.000Z`,
  }));
  assert.equal(getCertificateId(attempts), "GENIE-2026-ABCD1233");
  assert.equal(getCertificateId(attempts.slice(0, 2)), null);
  assert.equal(getCertificationProgress(attempts).every((level) => level.passed), true);
});
