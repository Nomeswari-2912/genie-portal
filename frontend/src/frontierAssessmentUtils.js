import { FRONTIER_COURSES, FRONTIER_QUESTION_BANKS } from "./frontierAssessmentBank.js";

const LEGACY_FRONTIER_BUNDLE_ID = "frontier-all-courses";

export const FRONTIER_INDIVIDUAL_PRICE = 99;
export const FRONTIER_ORIGINAL_PRICE = 495;
export const FRONTIER_DISCOUNT_PERCENTAGE = Math.round(
  ((FRONTIER_ORIGINAL_PRICE - FRONTIER_INDIVIDUAL_PRICE) / FRONTIER_ORIGINAL_PRICE) * 100,
);
export const FRONTIER_PASS_PERCENTAGE = 70;

export function shuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function createFrontierQuestionSet(courseId, random = Math.random) {
  const questions = FRONTIER_QUESTION_BANKS[courseId];
  if (!questions) throw new Error("Choose a valid Frontier Engineering assessment.");
  return shuffle(questions, random).map((question) => {
    const answerText = question.options[question.answer];
    const options = shuffle(question.options, random);
    return { ...question, options, answer: options.indexOf(answerText) };
  });
}

export function isFrontierCourseUnlocked(purchases, courseId) {
  return purchases.some((purchase) =>
    purchase.productId === courseId || purchase.productId === LEGACY_FRONTIER_BUNDLE_ID,
  );
}

export function recordFrontierPurchase(purchases, productId, purchasedAt = new Date().toISOString()) {
  if (purchases.some((purchase) => purchase.productId === productId)) return purchases;
  if (!FRONTIER_COURSES.some((course) => course.id === productId)) {
    throw new Error("Choose a valid Frontier Engineering course.");
  }
  return [...purchases, {
    productId,
    amount: FRONTIER_INDIVIDUAL_PRICE,
    purchasedAt,
    demo: true,
  }];
}

export function getFrontierCourseStatus(purchases, attempts, courseId, pendingCourseId = null) {
  if (attempts.some((attempt) => attempt.courseId === courseId)) return "completed";
  if (isFrontierCourseUnlocked(purchases, courseId)) return "purchased";
  if (pendingCourseId === courseId) return "pending";
  return "available";
}

export function scoreFrontierAssessment({ courseId, questions, answers, elapsedSeconds }) {
  const course = FRONTIER_COURSES.find((item) => item.id === courseId);
  if (!course) throw new Error("Choose a valid Frontier Engineering assessment.");
  let correct = 0;
  let unanswered = 0;
  const review = questions.map((question, index) => {
    const selectedAnswer = Number.isInteger(answers[question.id]) ? question.options[answers[question.id]] : null;
    const isCorrect = answers[question.id] === question.answer;
    if (selectedAnswer === null) unanswered += 1;
    else if (isCorrect) correct += 1;
    return {
      number: index + 1,
      id: question.id,
      prompt: question.prompt,
      selectedAnswer,
      correctAnswer: question.options[question.answer],
      isCorrect,
      explanation: question.explanation,
    };
  });
  const total = questions.length;
  const percentage = total ? Math.round((correct / total) * 100) : 0;

  return {
    courseId,
    courseName: course.name,
    total,
    correct,
    incorrect: total - correct - unanswered,
    unanswered,
    percentage,
    passed: percentage >= FRONTIER_PASS_PERCENTAGE,
    elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
    completedAt: new Date().toISOString(),
    review,
  };
}
