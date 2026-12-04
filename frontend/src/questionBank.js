import questionBank from "../../shared/interviewQuestionBank.json";
import { filterQuestionBank, localizeQuestionContent, selectNextQuestion } from "../../shared/questionBankModel.js";

export { filterQuestionBank, localizeQuestionContent, selectNextQuestion };

export function getCuratedQuestions(filters) {
  return filterQuestionBank(questionBank.questions, filters);
}
