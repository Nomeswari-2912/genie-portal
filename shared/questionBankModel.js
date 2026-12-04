export function localizeQuestionContent(content, language = "en") {
  if (typeof content === "string") return content;
  if (!content || typeof content !== "object") return "";
  return content[language] || content.en || "";
}

export function filterQuestionBank(questions, { category, difficulty, skill } = {}) {
  const normalizedSkill = String(skill || "").trim().toLowerCase();
  return (questions || []).filter((question) =>
    (!category || question.category === category) &&
    (!difficulty || question.difficulty === difficulty) &&
    (!normalizedSkill || (question.skillTags || []).some((tag) => String(tag).toLowerCase() === normalizedSkill))
  );
}

export function selectNextQuestion(questions, seenIds = [], random = Math.random) {
  const seen = new Set(seenIds);
  const available = (questions || []).filter((question) => !seen.has(question.id));
  if (!available.length) return null;
  const index = Math.min(available.length - 1, Math.floor(random() * available.length));
  return available[index];
}
