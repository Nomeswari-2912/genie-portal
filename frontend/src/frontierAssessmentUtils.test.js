import test from "node:test";
import assert from "node:assert/strict";
import {
  FRONTIER_BUNDLE,
  FRONTIER_COURSES,
  FRONTIER_QUESTION_BANKS,
} from "./frontierAssessmentBank.js";
import {
  createFrontierQuestionSet,
  FRONTIER_INDIVIDUAL_PRICE,
  isFrontierCourseUnlocked,
  recordFrontierPurchase,
  scoreFrontierAssessment,
} from "./frontierAssessmentUtils.js";

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

test("the Frontier catalog contains 13 separate 30-question assessments", () => {
  assert.equal(FRONTIER_COURSES.length, 13);
  assert.equal(FRONTIER_COURSES.reduce((total, course) => total + course.questionCount, 0), 390);
  for (const course of FRONTIER_COURSES) {
    const questions = FRONTIER_QUESTION_BANKS[course.id];
    assert.equal(questions.length, 30, course.name);
    assert.equal(new Set(questions.map((question) => question.id)).size, 30, course.name);
    assert.equal(new Set(questions.map((question) => question.prompt)).size, 30, course.name);
    assert.ok(questions.every((question) =>
      question.options.length === 4 &&
      new Set(question.options).size === 4 &&
      question.options[question.answer] &&
      question.explanation,
    ), course.name);
  }
});

test("individual and bundle prices use the requested exact INR amounts", () => {
  assert.equal(FRONTIER_INDIVIDUAL_PRICE, 99);
  assert.equal(FRONTIER_BUNDLE.price, 799);
  assert.equal(FRONTIER_BUNDLE.courseCount, 13);
  assert.equal(FRONTIER_BUNDLE.questionCount, 390);
});

test("question sets shuffle answer positions without changing the correct answer", () => {
  const questions = createFrontierQuestionSet(FRONTIER_COURSES[0].id, seededRandom(42));
  assert.equal(questions.length, 30);
  for (const question of questions) {
    assert.ok(question.answer >= 0 && question.answer < question.options.length);
    assert.equal(question.options[question.answer], FRONTIER_QUESTION_BANKS[question.courseId].find((item) => item.id === question.id).options[
      FRONTIER_QUESTION_BANKS[question.courseId].find((item) => item.id === question.id).answer
    ]);
  }
});

test("a purchase unlocks only its course and bundle purchases unlock every course", () => {
  const oneCourse = recordFrontierPurchase([], FRONTIER_COURSES[0].id, "2026-01-01T00:00:00.000Z");
  assert.equal(oneCourse[0].amount, 99);
  assert.equal(isFrontierCourseUnlocked(oneCourse, FRONTIER_COURSES[0].id), true);
  assert.equal(isFrontierCourseUnlocked(oneCourse, FRONTIER_COURSES[1].id), false);

  const bundle = recordFrontierPurchase([], FRONTIER_BUNDLE.id, "2026-01-01T00:00:00.000Z");
  assert.equal(bundle[0].amount, 799);
  assert.ok(FRONTIER_COURSES.every((course) => isFrontierCourseUnlocked(bundle, course.id)));
});

test("duplicate product purchases are idempotent and invalid products are rejected", () => {
  const first = recordFrontierPurchase([], FRONTIER_COURSES[0].id, "2026-01-01T00:00:00.000Z");
  assert.equal(recordFrontierPurchase(first, FRONTIER_COURSES[0].id), first);
  assert.throws(() => recordFrontierPurchase([], "unknown-course"), /valid Frontier Engineering/);
});

test("course scoring preserves a separate 30-question review and counts unanswered answers", () => {
  const courseId = FRONTIER_COURSES[0].id;
  const questions = createFrontierQuestionSet(courseId, seededRandom(7));
  const answers = Object.fromEntries(questions.slice(0, 20).map((question) => [question.id, question.answer]));
  const result = scoreFrontierAssessment({ courseId, questions, answers, elapsedSeconds: 65.8 });

  assert.equal(result.total, 30);
  assert.equal(result.correct, 20);
  assert.equal(result.incorrect, 0);
  assert.equal(result.unanswered, 10);
  assert.equal(result.percentage, 67);
  assert.equal(result.passed, false);
  assert.equal(result.elapsedSeconds, 65);
  assert.equal(result.review.length, 30);
  assert.ok(result.review.every((item) => item.correctAnswer && item.explanation));

  const allCorrect = scoreFrontierAssessment({
    courseId,
    questions,
    answers: Object.fromEntries(questions.map((question) => [question.id, question.answer])),
    elapsedSeconds: 30,
  });
  assert.equal(allCorrect.percentage, 100);
  assert.equal(allCorrect.passed, true);
});
