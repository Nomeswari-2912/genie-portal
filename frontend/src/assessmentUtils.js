import { ASSESSMENT_BANK, ASSESSMENT_TOPICS } from "./assessmentBank.js";

export const ASSESSMENT_LEVELS = [
  { id: "beginner", name: "Beginner", fee: 99, questions: 15, minutes: 30, color: "#47a888" },
  { id: "intermediate", name: "Intermediate", fee: 299, questions: 30, minutes: 60, color: "#7860d4" },
  { id: "advanced", name: "Advanced", fee: 499, questions: 60, minutes: 90, color: "#e49a50" },
];

export function shuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function createQuestionSet(levelId, bank = ASSESSMENT_BANK, random = Math.random) {
  const level = ASSESSMENT_LEVELS.find((item) => item.id === levelId);
  if (!level) throw new Error("Choose a valid assessment level.");
  if (bank.length < level.questions) throw new Error(`The question bank needs at least ${level.questions} questions for this assessment.`);

  const selected = [];
  const questionForTopic = (topic, difficulty, exclude = [], codeOnly = false) => {
    const excludedIds = new Set(exclude.map((item) => item.id));
    return shuffle(bank.filter((item) =>
      item.topic === topic && item.difficulty === difficulty && !excludedIds.has(item.id) && (!codeOnly || item.code),
    ), random);
  };
  const topics = shuffle(ASSESSMENT_TOPICS, random);

  if (levelId === "beginner") {
    for (const topic of ASSESSMENT_TOPICS) {
      const codingTopic = topic === "Programming" || topic === "Data Structures & Algorithms";
      const preferred = questionForTopic(topic, "beginner", [], codingTopic);
      selected.push(...(preferred.length ? preferred : questionForTopic(topic, "beginner")).slice(0, 1));
    }
    for (const topic of topics.slice(0, 7)) {
      selected.push(...questionForTopic(topic, "beginner", selected).slice(0, 1));
    }
  } else if (levelId === "intermediate") {
    for (const topic of ASSESSMENT_TOPICS) {
      const codingTopic = topic === "Programming" || topic === "Data Structures & Algorithms";
      const preferred = questionForTopic(topic, "intermediate", selected, codingTopic);
      const firstQuestion = preferred.length ? preferred.slice(0, 1) : questionForTopic(topic, "intermediate", selected).slice(0, 1);
      selected.push(...firstQuestion);
      selected.push(...questionForTopic(topic, "intermediate", selected).slice(0, 2));
    }
    for (const topic of topics.slice(0, 6)) {
      selected.push(...questionForTopic(topic, "intermediate", selected).slice(0, 1));
    }
  } else {
    for (const topic of ASSESSMENT_TOPICS) {
      const codingTopic = topic === "Programming" || topic === "Data Structures & Algorithms";
      const advancedQuestions = questionForTopic(topic, "advanced");
      const codingQuestion = codingTopic ? advancedQuestions.find((item) => item.code) : null;
      const selectedAdvanced = codingQuestion
        ? [codingQuestion, ...advancedQuestions.filter((item) => item.id !== codingQuestion.id).slice(0, 3)]
        : advancedQuestions.slice(0, 4);
      selected.push(...selectedAdvanced);
      selected.push(...questionForTopic(topic, "intermediate").slice(0, 3));
    }
    for (const topic of topics.slice(0, 4)) {
      selected.push(...questionForTopic(topic, "beginner").slice(0, 1));
    }
  }

  if (selected.length !== level.questions) {
    throw new Error(`The question bank does not have enough questions for ${level.name}.`);
  }
  return shuffle(selected, random).map((item) => {
    const answerText = item.options[item.answer];
    const options = shuffle(item.options, random);
    return {
      id: item.id,
      topic: item.topic,
      difficulty: item.difficulty,
      prompt: item.prompt,
      options,
      answer: options.indexOf(answerText),
      explanation: item.explanation,
      code: item.code,
    };
  });
}

export function scoreAssessment({ levelId, questions, answers, elapsedSeconds }) {
  const level = ASSESSMENT_LEVELS.find((item) => item.id === levelId);
  if (!level) throw new Error("Choose a valid assessment level.");
  const topicScores = Object.fromEntries(ASSESSMENT_TOPICS.map((topic) => [topic, { correct: 0, total: 0 }]));
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  for (const item of questions) {
    topicScores[item.topic].total += 1;
    if (!Number.isInteger(answers[item.id])) {
      unanswered += 1;
    } else if (answers[item.id] === item.answer) {
      correct += 1;
      topicScores[item.topic].correct += 1;
    } else {
      incorrect += 1;
    }
  }
  const percentage = Math.round((correct / questions.length) * 100);
  const topics = Object.entries(topicScores)
    .filter(([, result]) => result.total > 0)
    .map(([topic, result]) => ({
      topic,
      ...result,
      percentage: Math.round((result.correct / result.total) * 100),
    }));
  const rankedTopics = [...topics].sort((left, right) => right.percentage - left.percentage);

  return {
    levelId,
    level: level.name,
    total: questions.length,
    totalMarks: questions.length,
    marks: correct,
    correct,
    incorrect,
    unanswered,
    percentage,
    passed: percentage >= 70,
    elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
    topics,
    strengths: rankedTopics.filter((item) => item.percentage >= 70).slice(0, 3).map((item) => item.topic),
    improvements: [...rankedTopics].reverse().filter((item) => item.percentage < 70).slice(0, 3).map((item) => item.topic),
    nextLevel: levelId === "beginner" ? "intermediate" : levelId === "intermediate" ? "advanced" : null,
    review: questions.map((item, index) => ({
      number: index + 1,
      id: item.id,
      topic: item.topic,
      prompt: item.prompt,
      code: item.code,
      selected: Number.isInteger(answers[item.id]) ? item.options[answers[item.id]] : null,
      correctAnswer: item.options[item.answer],
      isCorrect: answers[item.id] === item.answer,
      explanation: item.explanation,
    })),
  };
}

export function getCertificationProgress(attempts) {
  return ASSESSMENT_LEVELS.map((level) => ({
    ...level,
    passed: attempts.some((attempt) => attempt.levelId === level.id && attempt.passed),
  }));
}

export function getCertificateId(attempts) {
  const progress = getCertificationProgress(attempts);
  if (!progress.every((level) => level.passed)) return null;
  const latest = [...attempts]
    .filter((attempt) => attempt.passed)
    .sort((left, right) => String(left.completedAt).localeCompare(String(right.completedAt)))
    .at(-1);
  return latest ? `GENIE-${new Date(latest.completedAt).getFullYear()}-${latest.id.slice(0, 8).toUpperCase()}` : null;
}
