import { FRONTIER_BUNDLE, FRONTIER_COURSES, FRONTIER_QUESTION_BANKS } from "./frontierAssessmentBank.js";

export const FRONTIER_INDIVIDUAL_PRICE = 99;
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
    purchase.productId === FRONTIER_BUNDLE.id || purchase.productId === courseId,
  );
}

export function recordFrontierPurchase(purchases, productId, purchasedAt = new Date().toISOString()) {
  if (purchases.some((purchase) => purchase.productId === FRONTIER_BUNDLE.id || purchase.productId === productId)) {
    return purchases;
  }
  if (productId !== FRONTIER_BUNDLE.id && !FRONTIER_COURSES.some((course) => course.id === productId)) {
    throw new Error("Choose a valid Frontier Engineering course or bundle.");
  }
  return [...purchases, {
    productId,
    amount: productId === FRONTIER_BUNDLE.id ? FRONTIER_BUNDLE.price : FRONTIER_INDIVIDUAL_PRICE,
    purchasedAt,
    demo: true,
  }];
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
