import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock3, LockKeyhole, ShieldCheck, ShoppingBag, X } from "lucide-react";
import {
  FRONTIER_COURSES,
} from "../frontierAssessmentBank.js";
import {
  createFrontierQuestionSet,
  FRONTIER_DISCOUNT_PERCENTAGE,
  FRONTIER_INDIVIDUAL_PRICE,
  FRONTIER_ORIGINAL_PRICE,
  getFrontierCourseStatus,
  isFrontierCourseUnlocked,
  recordFrontierPurchase,
  scoreFrontierAssessment,
} from "../frontierAssessmentUtils.js";

const STORAGE_KEY = "genie-frontier-engineering-assessments";
const INSTRUCTIONS = [
  "Each assessment contains 30 multiple-choice questions and is taken separately.",
  "Choose one answer per question. You may move between questions before submitting.",
  "Your score, answer review, and explanations are shown after submission.",
  "A score of 70% or higher is marked as a pass. You may retake an unlocked course.",
];

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      purchases: Array.isArray(saved.purchases) ? saved.purchases : [],
      attempts: Array.isArray(saved.attempts) ? saved.attempts : [],
      error: "",
    };
  } catch {
    return { purchases: [], attempts: [], error: "Saved Frontier assessment data could not be read. New progress will stay in this session." };
  }
}

function makeAttemptId() {
  return globalThis.crypto?.randomUUID?.() || `frontier-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

function IndividualPrice() {
  return (
    <div className="frontier-individual-price" aria-label={`Discounted price ₹${FRONTIER_INDIVIDUAL_PRICE}, ${FRONTIER_DISCOUNT_PERCENTAGE}% off, original price ₹${FRONTIER_ORIGINAL_PRICE}`}>
      <strong>₹{FRONTIER_INDIVIDUAL_PRICE}</strong>
      <span>{FRONTIER_DISCOUNT_PERCENTAGE}% OFF</span>
      <del>₹{FRONTIER_ORIGINAL_PRICE}</del>
    </div>
  );
}

function CourseCatalog({ purchases, attempts, onSelectCourse, onBack }) {
  return (
    <div className="frontier-assessments">
      <header className="frontier-heading">
        <button type="button" className="frontier-back" onClick={onBack}>
          <ArrowLeft size={15} /> Assessments
        </button>
        <span className="assessment-eyebrow"><span /> FRONTIER ENGINEERING</span>
        <h1>Frontier Engineering <em>Assessments</em></h1>
        <p>Build practical engineering skills with 13 independent assessments, each focused on one topic.</p>
        <p className="frontier-demo-note"><ShieldCheck size={14} /> Demo mode: purchases and access are saved only in this browser. No payment is processed.</p>
      </header>

      <div className="assessment-section-heading frontier-courses-heading">
        <div><span className="assessment-overline">CHOOSE YOUR COURSE</span><h2>Individual assessments</h2></div>
        <span className="topics-count">13 COURSES · 30 QUESTIONS EACH</span>
      </div>
      <section className="frontier-course-grid">
        {FRONTIER_COURSES.map((course, index) => {
          const courseAttempts = attempts.filter((attempt) => attempt.courseId === course.id);
          const status = getFrontierCourseStatus(purchases, attempts, course.id);
          return (
            <article className="frontier-course-card" key={course.id}>
              <div className="frontier-course-card-top">
                <span className={`assessment-topic-icon topic-tone-${index % 4}`} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {status === "completed"
                  ? <span className="frontier-completed"><CheckCircle2 size={13} /> Completed</span>
                  : status === "purchased"
                    ? <span className="frontier-unlocked"><CheckCircle2 size={13} /> Purchased</span>
                    : <span className="frontier-locked"><LockKeyhole size={12} /> Available</span>}
              </div>
              <h3>{course.name}</h3>
              <p>{course.description}</p>
              <div className="frontier-course-card-facts"><span><BookOpen size={14} /> {course.questionCount} Questions</span></div>
              {status === "available" && <IndividualPrice />}
              {courseAttempts.length > 0 && <small className="frontier-last-score">Latest score: {courseAttempts[0].percentage}% · {courseAttempts.length} {courseAttempts.length === 1 ? "attempt" : "attempts"}</small>}
              <button type="button" className="frontier-course-button" onClick={() => onSelectCourse(course.id)}>
                {status === "available" ? "View Course" : status === "completed" ? "Review Results" : "Open Assessment"} <ArrowRight size={15} />
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function CourseLanding({ course, status, attempts, onBack, onBuy, onStart, onViewResult }) {
  return (
    <div className="frontier-assessments">
      <button type="button" className="frontier-back" onClick={onBack}><ArrowLeft size={15} /> All Frontier assessments</button>
      <section className="frontier-landing-card">
        <span className="assessment-overline">INDIVIDUAL ASSESSMENT · 30 QUESTIONS</span>
        <h1>{course.name}</h1>
        <p>{course.description}</p>
        {status === "available" ? <IndividualPrice /> : (
          <p className={`frontier-course-state state-${status}`}>
            {status === "completed"
              ? "Assessment completed · results are available below."
              : status === "pending"
                ? "Purchase pending · confirm checkout to unlock this assessment."
                : "Purchased · assessment is ready to start."}
          </p>
        )}
        {status === "available" ? (
          <button type="button" className="assessment-primary-button" onClick={onBuy}><ShoppingBag size={16} /> Buy this assessment · ₹99</button>
        ) : status !== "pending" && (
          <button type="button" className="assessment-primary-button" onClick={onStart}><BookOpen size={16} /> Start Assessment</button>
        )}
        <h2>Assessment instructions</h2>
        <ol className="frontier-instructions">{INSTRUCTIONS.map((instruction) => <li key={instruction}>{instruction}</li>)}</ol>
        {attempts.length > 0 && (
          <section className="frontier-attempt-history">
            <h2>Your {course.name} results</h2>
            {attempts.slice(0, 5).map((attempt) => (
              <button type="button" className="frontier-attempt-row" key={attempt.id} onClick={() => onViewResult(attempt)}>
                <span>{new Date(attempt.completedAt).toLocaleDateString()} · {formatDuration(attempt.elapsedSeconds)}</span>
                <strong>{attempt.percentage}% · {attempt.passed ? "Passed" : "Keep practicing"}</strong>
                <ArrowRight size={14} />
              </button>
            ))}
          </section>
        )}
      </section>
    </div>
  );
}

function FrontierQuiz({ course, questions, answers, currentIndex, startedAt, onAnswer, onMove, onSubmit }) {
  const question = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  return (
    <div className="frontier-assessments">
      <header className="frontier-quiz-header">
        <button type="button" className="frontier-back" onClick={onSubmit}><ArrowLeft size={15} /> Submit assessment</button>
        <span>{course.name} · QUESTION {currentIndex + 1} OF {questions.length}</span>
        <span><Clock3 size={14} /> {formatDuration(Math.floor((Date.now() - startedAt) / 1000))}</span>
      </header>
      <div className="exam-progress-track"><span style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} /></div>
      <div className="frontier-quiz-layout">
        <main className="frontier-question-card">
          <span className="assessment-overline">QUESTION {String(currentIndex + 1).padStart(2, "0")} OF 30</span>
          <h1>{question.prompt}</h1>
          <div className="exam-option-list" role="radiogroup" aria-label="Answer choices">
            {question.options.map((option, index) => (
              <button
                type="button"
                role="radio"
                aria-checked={answers[question.id] === index}
                className={`exam-option ${answers[question.id] === index ? "option-selected" : ""}`}
                key={`${question.id}-${option}`}
                onClick={() => onAnswer(question.id, index)}
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span>
                {answers[question.id] === index && <CheckCircle2 size={16} />}
              </button>
            ))}
          </div>
          <div className="frontier-quiz-actions">
            <button type="button" className="exam-previous-button" disabled={currentIndex === 0} onClick={() => onMove(currentIndex - 1)}>Previous</button>
            {currentIndex < questions.length - 1
              ? <button type="button" className="exam-next-button" onClick={() => onMove(currentIndex + 1)}>Next <ArrowRight size={15} /></button>
              : <button type="button" className="exam-next-button exam-submit-button" onClick={onSubmit}>Submit assessment <CheckCircle2 size={15} /></button>}
          </div>
        </main>
        <aside className="frontier-question-map">
          <strong>QUESTION MAP</strong>
          <small>{answeredCount} of {questions.length} answered</small>
          <div>{questions.map((item, index) => (
            <button
              type="button"
              key={item.id}
              className={`${index === currentIndex ? "map-current" : ""} ${answers[item.id] !== undefined ? "map-answered" : ""}`}
              aria-label={`Question ${index + 1}${answers[item.id] !== undefined ? ", answered" : ", unanswered"}`}
              aria-current={index === currentIndex ? "step" : undefined}
              onClick={() => onMove(index)}
            >{index + 1}</button>
          ))}</div>
        </aside>
      </div>
    </div>
  );
}

function FrontierResult({ attempt, onBack }) {
  return (
    <div className="frontier-assessments">
      <button type="button" className="frontier-back" onClick={onBack}><ArrowLeft size={15} /> Back to {attempt.courseName}</button>
      <section className="frontier-result-hero">
        <span className="assessment-overline">FRONTIER ENGINEERING · SCORECARD</span>
        <h1>{attempt.courseName}</h1>
        <strong className={attempt.passed ? "frontier-result-pass" : "frontier-result-retry"}>{attempt.percentage}%</strong>
        <p>{attempt.correct} correct of {attempt.total} · {attempt.passed ? "Assessment passed" : "Keep practicing"} · {formatDuration(attempt.elapsedSeconds)}</p>
      </section>
      <section className="frontier-review">
        <div className="assessment-section-heading"><div><span className="assessment-overline">ANSWER REVIEW</span><h2>Correct answers & explanations</h2></div><span className="topics-count">{attempt.review.length} QUESTIONS</span></div>
        {attempt.review.map((item) => (
          <article className="frontier-review-item" key={item.id}>
            <div className="frontier-review-meta"><span>QUESTION {String(item.number).padStart(2, "0")}</span><strong className={item.isCorrect ? "review-correct" : "review-incorrect"}>{item.isCorrect ? "Correct" : item.selectedAnswer === null ? "Unanswered" : "Incorrect"}</strong></div>
            <h3>{item.prompt}</h3>
            {item.selectedAnswer !== null && <p><span>Your answer:</span> {item.selectedAnswer}</p>}
            <p><span>Correct answer:</span> {item.correctAnswer}</p>
            <p><span>Explanation:</span> {item.explanation}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

export default function FrontierEngineeringAssessments({ onBack }) {
  const saved = useMemo(readSavedState, []);
  const [purchases, setPurchases] = useState(saved.purchases);
  const [attempts, setAttempts] = useState(saved.attempts);
  const [storageMessage, setStorageMessage] = useState(saved.error);
  const [page, setPage] = useState("catalog");
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [checkout, setCheckout] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [currentAttempt, setCurrentAttempt] = useState(null);

  const selectedCourse = FRONTIER_COURSES.find((course) => course.id === selectedCourseId);
  const selectedAttempts = attempts.filter((attempt) => attempt.courseId === selectedCourseId)
    .sort((left, right) => String(right.completedAt).localeCompare(String(left.completedAt)));
  const selectedCourseStatus = selectedCourse
    ? getFrontierCourseStatus(purchases, attempts, selectedCourse.id, checkout?.productId)
    : "available";

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ purchases, attempts }));
      setStorageMessage("");
    } catch {
      setStorageMessage("This browser could not save Frontier purchases or results. Keep this tab open to retain your progress.");
    }
  }, [purchases, attempts]);

  function chooseCourse(courseId) {
    setSelectedCourseId(courseId);
    setPage("course");
  }

  function requestPurchase(productId) {
    const course = FRONTIER_COURSES.find((item) => item.id === productId);
    if (!course) {
      setStorageMessage("Choose a valid Frontier Engineering assessment.");
      return;
    }
    setCheckout({
      productId,
      name: course.name,
      price: FRONTIER_INDIVIDUAL_PRICE,
      questionCount: course.questionCount,
    });
  }

  function confirmDemoPurchase() {
    try {
      setPurchases((current) => recordFrontierPurchase(current, checkout.productId));
      setCheckout(null);
    } catch (error) {
      setStorageMessage(error.message);
    }
  }

  function startAssessment() {
    if (!selectedCourse || !isFrontierCourseUnlocked(purchases, selectedCourse.id)) {
      setStorageMessage("Purchase this individual assessment or the bundle before starting.");
      return;
    }
    setQuestions(createFrontierQuestionSet(selectedCourse.id));
    setAnswers({});
    setCurrentIndex(0);
    setStartedAt(Date.now());
    setPage("quiz");
  }

  function finishAssessment() {
    if (!questions.length || !selectedCourse) return;
    const attempt = {
      id: makeAttemptId(),
      ...scoreFrontierAssessment({
        courseId: selectedCourse.id,
        questions,
        answers,
        elapsedSeconds: (Date.now() - startedAt) / 1000,
      }),
    };
    setAttempts((current) => [attempt, ...current]);
    setCurrentAttempt(attempt);
    setPage("result");
  }

  function returnToCourse() {
    setPage("course");
    setCurrentAttempt(null);
  }

  return (
    <div className="assessment-dashboard">
      {page === "catalog" && (
        <CourseCatalog
          purchases={purchases}
          attempts={attempts}
          onSelectCourse={chooseCourse}
        />
      )}
      {page === "course" && selectedCourse && (
        <CourseLanding
          course={selectedCourse}
          status={selectedCourseStatus}
          attempts={selectedAttempts}
          onBack={() => setPage("catalog")}
          onBuy={() => requestPurchase(selectedCourse.id)}
          onStart={startAssessment}
          onViewResult={(attempt) => { setCurrentAttempt(attempt); setPage("result"); }}
        />
      )}
      {page === "quiz" && selectedCourse && questions.length > 0 && (
        <FrontierQuiz
          course={selectedCourse}
          questions={questions}
          answers={answers}
          currentIndex={currentIndex}
          startedAt={startedAt}
          onAnswer={(questionId, answer) => setAnswers((current) => ({ ...current, [questionId]: answer }))}
          onMove={(index) => setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)))}
          onSubmit={finishAssessment}
        />
      )}
      {page === "result" && currentAttempt && <FrontierResult attempt={currentAttempt} onBack={returnToCourse} />}
      {storageMessage && <div className="assessment-inline-message" role="status">{storageMessage}<button type="button" onClick={() => setStorageMessage("")} aria-label="Dismiss message"><X size={14} /></button></div>}
      {page === "catalog" && <div className="frontier-bottom-back"><button type="button" className="frontier-back" onClick={onBack}><ArrowLeft size={15} /> Back to existing assessments</button></div>}
      {checkout && (
        <div className="assessment-modal-backdrop" role="presentation">
          <section className="assessment-modal checkout-modal" role="dialog" aria-modal="true" aria-labelledby="frontier-checkout-title">
            <button type="button" className="assessment-modal-close" onClick={() => setCheckout(null)} aria-label="Close demo checkout"><X size={18} /></button>
            <span className="modal-icon"><ShieldCheck size={19} /></span>
            <span className="assessment-overline">DEMO CHECKOUT · NO PAYMENT</span>
            <h2 id="frontier-checkout-title">Confirm demo access</h2>
            <p>This project has no payment gateway or sign-in. Continuing records a browser-local demo purchase; no money will be charged.</p>
            <div className="checkout-summary"><span>{checkout.name}<small>{checkout.questionCount} questions · separate assessments</small></span><strong>₹{checkout.price}</strong></div>
            <div className="checkout-demo-note"><CheckCircle2 size={15} /><span>This purchase unlocks only this individual assessment.</span></div>
            <button type="button" className="assessment-primary-button checkout-confirm-button" onClick={confirmDemoPurchase}>Continue in demo mode <ArrowRight size={16} /></button>
            <button type="button" className="checkout-cancel-button" onClick={() => setCheckout(null)}>Not right now</button>
          </section>
        </div>
      )}
    </div>
  );
}
