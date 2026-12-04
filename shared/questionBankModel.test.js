import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { filterQuestionBank, localizeQuestionContent, selectNextQuestion } from "./questionBankModel.js";

const questionBank = JSON.parse(readFileSync(
  fileURLToPath(new URL("./interviewQuestionBank.json", import.meta.url)),
  "utf8",
));

test("curated question bank has unique, fully localized entry-level questions", () => {
  const ids = questionBank.questions.map((question) => question.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    Object.fromEntries(["hr-behavioral", "technical", "project-based", "situational", "communication"]
      .map((category) => [category, questionBank.questions.filter((question) => question.category === category).length])),
    { "hr-behavioral": 8, technical: 10, "project-based": 8, situational: 8, communication: 8 },
  );
  for (const question of questionBank.questions) {
    assert.ok(["easy", "medium", "hard"].includes(question.difficulty));
    for (const language of questionBank.languages) {
      assert.ok(question.question[language], `${question.id} is missing ${language} question text`);
      assert.ok(question.hint[language], `${question.id} is missing ${language} hint`);
      assert.ok(question.idealAnswerPoints.every((point) => point[language]));
      assert.ok(question.followUpQuestions.every((followUp) => followUp[language]));
    }
  }
});

test("question filters localize content and exclude already-seen questions", () => {
  const technical = filterQuestionBank(questionBank.questions, { category: "technical", difficulty: "easy", skill: "sql" });
  assert.equal(technical.length, 1);
  assert.match(localizeQuestionContent(technical[0].question, "te"), /SQL/);
  assert.equal(selectNextQuestion(technical, [technical[0].id]), null);
});

test("question selection chooses an unseen question without exceeding the pool", () => {
  const questions = [{ id: "one" }, { id: "two" }];
  assert.equal(selectNextQuestion(questions, ["one"], () => 0.9).id, "two");
  assert.equal(selectNextQuestion(questions, [], () => 1).id, "two");
});
