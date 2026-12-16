import { ASSESSMENT_BANK } from "./assessmentBank.js";
import {
  ADVANCED_AGENTIC_QUESTIONS,
  ADVANCED_AGENTIC_TOPICS,
  ADVANCED_SECTION_DEFINITIONS,
  API_QUESTION_BANK,
} from "./advancedAssessmentBank.js";

export const ASSESSMENT_TOPIC_BANK = [...ASSESSMENT_BANK, ...API_QUESTION_BANK];
export const ASSESSMENT_QUESTION_BANK = [
  ...ASSESSMENT_TOPIC_BANK,
  ...ADVANCED_AGENTIC_QUESTIONS,
];

export const ASSESSMENT_LEVELS = [
  { id: "beginner", name: "Beginner", fee: 99, questions: 20, minutes: 30, color: "#47a888" },
  { id: "intermediate", name: "Intermediate", fee: 299, questions: 30, minutes: 45, color: "#7860d4" },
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

const BASIC_QUESTION_DISTRIBUTIONS = {
  beginner: [
    ["Generative AI", 2],
    ["Prompt Engineering", 2],
    ["Retrieval-Augmented Generation", 2],
    ["APIs", 2],
    ["Programming", 3],
    ["Data Structures & Algorithms", 3],
    ["Memory Management & AI Memory", 2],
    ["Database Management Systems", 2],
    ["Agile & Software Development", 2],
  ],
  intermediate: [
    ["Generative AI", 3],
    ["Prompt Engineering", 3],
    ["Retrieval-Augmented Generation", 3],
    ["APIs", 4],
    ["Programming", 5],
    ["Data Structures & Algorithms", 3],
    ["Memory Management & AI Memory", 2],
    ["Database Management Systems", 3],
    ["Agile & Software Development", 4],
  ],
};

const ADVANCED_CORE_DISTRIBUTION = [
  ["Agile Project Management", "Agile & Software Development"],
  ["Programming", "Programming"],
  ["APIs", "APIs"],
  ["Databases", "Database Management Systems"],
  ["Data Structures", "Data Structures & Algorithms"],
];

function chooseQuestions(bank, topic, difficulty, count, random) {
  const candidates = bank.filter((item) => item.topic === topic && item.difficulty === difficulty);
  if (candidates.length < count) {
    throw new Error(`${topic} needs at least ${count} ${difficulty} questions; found ${candidates.length}.`);
  }
  return shuffle(candidates, random).slice(0, count);
}

function withSection(question, sectionId, sectionName, topic = question.topic) {
  return { ...question, topic, sectionId, sectionName };
}

function createAdvancedQuestionSet(bank, random) {
  const coreSection = ADVANCED_SECTION_DEFINITIONS[0];
  const agenticSection = ADVANCED_SECTION_DEFINITIONS[1];
  const coreQuestions = ADVANCED_CORE_DISTRIBUTION.flatMap(([topic, sourceTopic]) =>
    chooseQuestions(bank, sourceTopic, "advanced", 6, random)
      .map((item) => withSection(item, coreSection.id, coreSection.name, topic)),
  );
  const agenticQuestions = ADVANCED_AGENTIC_TOPICS.flatMap((topic) =>
    chooseQuestions(bank, topic, "advanced", 3, random)
      .map((item) => withSection(item, agenticSection.id, agenticSection.name)),
  );
  return [...coreQuestions, ...agenticQuestions];
}

export function createQuestionSet(levelId, bank = ASSESSMENT_QUESTION_BANK, random = Math.random) {
  const level = ASSESSMENT_LEVELS.find((item) => item.id === levelId);
  if (!level) throw new Error("Choose a valid assessment level.");
  if (bank.length < level.questions) throw new Error(`The question bank needs at least ${level.questions} questions for this assessment.`);

  let selected;
  if (levelId === "advanced") {
    selected = createAdvancedQuestionSet(bank, random);
  } else {
    selected = BASIC_QUESTION_DISTRIBUTIONS[levelId].flatMap(([topic, count]) =>
      chooseQuestions(bank, topic, levelId, count, random),
    );
    selected = shuffle(selected, random);
  }

  if (selected.length !== level.questions) {
    throw new Error(`The question bank does not have enough questions for ${level.name}.`);
  }
  const orderedQuestions = levelId === "advanced" ? selected : shuffle(selected, random);
  return orderedQuestions.map((item) => {
    const answerText = item.options[item.answer];
    const options = shuffle(item.options, random);
    return {
      id: item.id,
      topic: item.topic,
      difficulty: item.difficulty,
      sectionId: item.sectionId,
      sectionName: item.sectionName,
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
  const topicScores = new Map();
  const sectionScores = new Map();
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  for (const item of questions) {
    if (!topicScores.has(item.topic)) {
      topicScores.set(item.topic, { topic: item.topic, sectionId: item.sectionId, sectionName: item.sectionName, correct: 0, total: 0 });
    }
    const topicScore = topicScores.get(item.topic);
    topicScore.total += 1;
    if (item.sectionId && !sectionScores.has(item.sectionId)) {
      sectionScores.set(item.sectionId, { id: item.sectionId, name: item.sectionName, correct: 0, total: 0 });
    }
    const sectionScore = item.sectionId ? sectionScores.get(item.sectionId) : null;
    if (sectionScore) sectionScore.total += 1;
    if (!Number.isInteger(answers[item.id])) {
      unanswered += 1;
    } else if (answers[item.id] === item.answer) {
      correct += 1;
      topicScore.correct += 1;
      if (sectionScore) sectionScore.correct += 1;
    } else {
      incorrect += 1;
    }
  }
  const percentage = Math.round((correct / questions.length) * 100);
  const topics = [...topicScores.values()].map((result) => ({
    ...result,
    percentage: Math.round((result.correct / result.total) * 100),
  }));
  const sections = [...sectionScores.values()].map((result) => ({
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
    sections,
    strengths: rankedTopics.filter((item) => item.percentage >= 70).slice(0, 3).map((item) => item.topic),
    improvements: [...rankedTopics].reverse().filter((item) => item.percentage < 70).slice(0, 3).map((item) => item.topic),
    nextLevel: levelId === "beginner" ? "intermediate" : levelId === "intermediate" ? "advanced" : null,
    review: questions.map((item, index) => ({
      number: index + 1,
      id: item.id,
      topic: item.topic,
      sectionId: item.sectionId,
      sectionName: item.sectionName,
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
