import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_BANK, ASSESSMENT_TOPICS } from "./assessmentBank.js";
import {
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
  const bankById = new Map(ASSESSMENT_BANK.map((item) => [item.id, item]));
  for (const level of ASSESSMENT_LEVELS) {
    const questions = createQuestionSet(level.id, ASSESSMENT_BANK, seededRandom(42));
    assert.equal(questions.length, level.questions);
    assert.equal(new Set(questions.map((item) => item.id)).size, level.questions);
    assert.ok(questions.every((item) => item.answer >= 0 && item.answer < item.options.length));
    assert.ok(questions.every((item) => item.options[item.answer] === bankById.get(item.id).options[bankById.get(item.id).answer]));
    for (const topic of ["Programming", "Data Structures & Algorithms"]) {
      assert.ok(questions.some((item) => item.topic === topic && item.code), `${level.name} should include a code-reading exercise in ${topic}`);
    }

    const topicCounts = Object.fromEntries(ASSESSMENT_TOPICS.map((topic) => [topic, questions.filter((item) => item.topic === topic).length]));
    if (level.id === "beginner") {
      assert.ok(questions.every((item) => item.difficulty === "beginner"));
      assert.ok(Object.values(topicCounts).every((count) => count === 1 || count === 2));
    } else if (level.id === "intermediate") {
      assert.ok(questions.every((item) => item.difficulty === "intermediate"));
      assert.ok(Object.values(topicCounts).every((count) => count === 3 || count === 4));
    } else {
      assert.ok(Object.values(topicCounts).every((count) => count === 7 || count === 8));
      assert.equal(questions.filter((item) => item.difficulty === "advanced").length, 32);
    }
  }
});

test("assessment score includes unanswered questions and topic performance", () => {
  const questions = createQuestionSet("beginner", ASSESSMENT_BANK, seededRandom(22));
  const answers = Object.fromEntries(questions.slice(0, 7).map((item) => [item.id, item.answer]));
  const score = scoreAssessment({ levelId: "beginner", questions, answers, elapsedSeconds: 93.8 });

  assert.equal(score.correct, 7);
  assert.equal(score.unanswered, 8);
  assert.equal(score.incorrect, 0);
  assert.equal(score.percentage, 47);
  assert.equal(score.passed, false);
  assert.equal(score.elapsedSeconds, 93);
  assert.equal(score.marks, 7);
  assert.equal(score.review.length, questions.length);
  assert.ok(score.review.every((item) => item.explanation && item.correctAnswer));
  assert.ok(score.topics.every((item) => item.total > 0));
});

test("retakes can draw different question sets", () => {
  for (const level of ASSESSMENT_LEVELS) {
    const firstSet = createQuestionSet(level.id, ASSESSMENT_BANK, seededRandom(18));
    const secondSet = createQuestionSet(level.id, ASSESSMENT_BANK, seededRandom(91));
    assert.notDeepEqual(firstSet.map((item) => item.id).sort(), secondSet.map((item) => item.id).sort());
  }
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
