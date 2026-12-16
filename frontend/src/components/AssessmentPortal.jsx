import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  Flag,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { ASSESSMENT_TOPICS } from "../assessmentBank.js";
import { ADVANCED_SECTION_DEFINITIONS } from "../advancedAssessmentBank.js";
import {
  ASSESSMENT_TOPIC_BANK,
  ASSESSMENT_LEVELS,
  createQuestionSet,
  getCertificateId,
  getCertificationProgress,
  scoreAssessment,
} from "../assessmentUtils.js";

const STORAGE_KEY = "genie-assessment-portal";
const PASS_PERCENTAGE = 70;
const FrontierEngineeringAssessments = lazy(() => import("./FrontierEngineeringAssessments.jsx"));

function validateSavedAssessment(assessment) {
  if (!assessment || typeof assessment !== "object") return null;
  const level = ASSESSMENT_LEVELS.find((item) => item.id === assessment.levelId);
  if (!level || !Array.isArray(assessment.questions) || assessment.questions.length !== level.questions) return null;
  if (!assessment.answers || typeof assessment.answers !== "object" || Array.isArray(assessment.answers)) return null;
  if (!Number.isInteger(assessment.currentIndex) || assessment.currentIndex < 0 || assessment.currentIndex >= level.questions) return null;
  if (!Number.isFinite(assessment.startedAt) || !Number.isFinite(assessment.endsAt)) return null;
  if (!Array.isArray(assessment.marked) || !assessment.marked.every((id) => typeof id === "string")) return null;
  const questionIds = new Set();
  for (const question of assessment.questions) {
    if (
      !question || typeof question.id !== "string" || questionIds.has(question.id) ||
      typeof question.topic !== "string" || typeof question.prompt !== "string" ||
      !Array.isArray(question.options) || question.options.length !== 4 ||
      !question.options.every((option) => typeof option === "string") ||
      !Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length ||
      typeof question.explanation !== "string"
    ) return null;
    questionIds.add(question.id);
  }
  if (Object.entries(assessment.answers).some(([id, answer]) => !questionIds.has(id) || !Number.isInteger(answer) || answer < 0 || answer > 3)) {
    return null;
  }
  if (assessment.marked.some((id) => !questionIds.has(id))) return null;
  return {
    ...assessment,
    marked: [...new Set(assessment.marked)],
  };
}

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const activeAssessment = validateSavedAssessment(saved.activeAssessment);
    return {
      name: typeof saved.name === "string" && saved.name.trim() ? saved.name : "Vaka Nomeswari",
      attempts: Array.isArray(saved.attempts) ? saved.attempts : [],
      activeAssessment,
      error: saved.activeAssessment && !activeAssessment
        ? "Saved assessment progress could not be resumed and has been discarded."
        : "",
    };
  } catch {
    return { name: "Vaka Nomeswari", attempts: [], activeAssessment: null, error: "Saved assessment data could not be read. New results will stay in this session." };
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

function makeAttemptId() {
  return globalThis.crypto?.randomUUID?.() || `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function TopicIcon({ index }) {
  const icons = ["✦", "⌘", "▤", "</>", "⌁", "◉", "▦", "↗"];
  const safeIndex = ((index % icons.length) + icons.length) % icons.length;
  return <span className={`assessment-topic-icon topic-tone-${safeIndex % 4}`} aria-hidden="true">{icons[safeIndex]}</span>;
}

function PageHeading({ onEditName, name }) {
  return (
    <header className="assessment-heading">
      <div>
        <span className="assessment-eyebrow"><span /> GENIE CERTIFICATION</span>
        <h1>Your skills, <em>verified.</em></h1>
        <p>Hi {name.split(" ")[0] || "there"} — build confidence across the tools shaping modern software.</p>
      </div>
      <button className="assessment-profile-button" onClick={onEditName} aria-label="Edit candidate name">
        <span>{name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
        <span><strong>{name}</strong><small>Candidate profile · local demo</small></span>
        <ChevronRight size={17} />
      </button>
    </header>
  );
}

function LevelCard({ level, status, latest, best, onStart }) {
  return (
    <article className={`assessment-level-card level-${level.id} ${status.passed ? "level-complete" : ""}`}>
      <div className="level-card-top">
        <span className="level-label">{level.id === "beginner" ? "01" : level.id === "intermediate" ? "02" : "03"} / LEVEL</span>
        {status.passed ? <span className="assessment-status status-passed"><CheckCircle2 size={14} /> Passed</span> :
          status.attempts > 0 ? <span className="assessment-status status-retry">Retake available</span> :
            <span className="assessment-status status-ready">Ready to start</span>}
      </div>
      <div className="level-title-row">
        <span className="level-symbol" aria-hidden="true">{level.id === "beginner" ? "✳" : level.id === "intermediate" ? "◈" : "✦"}</span>
        <div><h3>{level.name} Assessment</h3><span>{level.id === "beginner" ? "Build your foundations" : level.id === "intermediate" ? "Apply your knowledge" : "Prove your expertise"}</span></div>
      </div>
      <p className="level-card-description">{level.id === "beginner" ? "Core concepts across AI, programming, data, and delivery." : level.id === "intermediate" ? "Practical problem-solving across engineering, APIs, databases, Agile, and AI." : "A single assessment across core engineering and agentic AI."}</p>
      <span className="level-difficulty">Difficulty: {level.name}</span>
      <div className="level-facts">
        <span><BookOpen size={15} /> {level.questions} questions</span>
        <span><Clock3 size={15} /> {level.minutes} min</span>
        {status.attempts === 0
          ? <strong>₹{level.fee}</strong>
          : <span className="level-completion-label">{status.passed ? "Completed" : "Assessment completed"}</span>}
      </div>
      {level.id === "advanced" && (
        <div className="advanced-assessment-sections">
          {ADVANCED_SECTION_DEFINITIONS.map((section) => (
            <section className="advanced-assessment-section" key={section.id}>
              <strong>{section.name} – {section.questions} Questions</strong>
              <ol>{section.topics.map((topic) => <li key={topic}>{topic}</li>)}</ol>
            </section>
          ))}
        </div>
      )}
      {(latest || best !== null) && (
        <div className="level-scoreline">
          <span>Latest <strong>{latest === null ? "—" : `${latest}%`}</strong></span>
          <span>Best <strong>{best === null ? "—" : `${best}%`}</strong></span>
        </div>
      )}
      <button className={`level-cta ${status.passed ? "level-cta-secondary" : ""}`} onClick={() => onStart(level)}>
        {status.passed ? "Retake Assessment" : "Start Assessment"}
        <ArrowRight size={16} />
      </button>
    </article>
  );
}

function TopicOverview() {
  return (
    <section className="assessment-panel assessment-topics-panel">
      <div className="assessment-section-heading">
        <div><span className="assessment-overline">YOUR SYLLABUS</span><h2>{ASSESSMENT_TOPICS.length} topics. One stronger you.</h2></div>
        <span className="topics-count">{ASSESSMENT_TOPICS.length} TOPICS</span>
      </div>
      <div className="assessment-topic-grid">
        {ASSESSMENT_TOPICS.map((topic, index) => {
          const count = ASSESSMENT_TOPIC_BANK.filter((item) => item.topic === topic).length;
          return (
            <div className="assessment-topic" key={topic}>
              <TopicIcon index={index} />
              <span><strong>{topic}</strong><small>{count} practice questions</small></span>
              <ChevronRight size={15} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Dashboard({ name, attempts, onStart, onShowCertificate, onExploreFrontier, certificateId }) {
  const progress = getCertificationProgress(attempts);
  const overallBest = attempts.length ? Math.max(...attempts.map((attempt) => attempt.percentage)) : null;
  const passedCount = progress.filter((item) => item.passed).length;
  const latestAttempts = [...attempts].sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt))).slice(0, 4);

  return (
    <>
      <PageHeading name={name} onEditName={() => window.dispatchEvent(new Event("genie-edit-profile"))} />
      <section className="assessment-hero">
        <div className="assessment-hero-copy">
          <span className="assessment-hero-kicker"><Sparkles size={14} /> YOUR CERTIFICATION PATH</span>
          <h2>Make your next skill<br /><em>official.</em></h2>
          <p>Pass all three levels to earn your Genie Technical Skills certificate. Start where you are — grow from there.</p>
          <button onClick={() => passedCount === 3 ? onShowCertificate() : onStart(progress.find((item) => !item.passed) || progress[0])}>
            {passedCount === 3 ? "View your certificate" : passedCount ? "Continue your pathway" : "Begin your journey"}
            <ArrowRight size={16} />
          </button>
        </div>
        <div className="assessment-path-visual" aria-label={`${passedCount} of 3 levels passed`}>
          <div className="path-orbit orbit-a" /><div className="path-orbit orbit-b" />
          <div className="path-center"><GraduationCap size={35} /><span>YOUR PATH</span></div>
          {progress.map((item, index) => (
            <div className={`path-node path-node-${index + 1} ${item.passed ? "path-node-done" : ""}`} key={item.id}>
              <span>{item.passed ? <Check size={14} /> : `0${index + 1}`}</span><small>{item.name}</small>
            </div>
          ))}
          <div className="path-completion">{passedCount}<small> / 3</small></div>
        </div>
        <span className="assessment-hero-decoration">✳</span>
      </section>
      <section className="assessment-stats">
        <div className="assessment-stat"><span className="stat-icon stat-violet"><Target size={17} /></span><span><small>ASSESSMENTS TAKEN</small><strong>{attempts.length}</strong></span></div>
        <div className="assessment-stat"><span className="stat-icon stat-mint"><Award size={17} /></span><span><small>LEVELS COMPLETED</small><strong>{passedCount}<small className="stat-out-of"> / 3</small></strong></span></div>
        <div className="assessment-stat"><span className="stat-icon stat-amber"><BarChart3 size={17} /></span><span><small>HIGHEST SCORE</small><strong>{overallBest === null ? "—" : `${overallBest}%`}</strong></span></div>
      </section>
      <div className="assessment-section-heading levels-heading">
        <div><span className="assessment-overline">CHOOSE YOUR CHALLENGE</span><h2>Certification levels</h2></div>
        <span className="assessment-pass-note"><ShieldCheck size={15} /> Pass mark: {PASS_PERCENTAGE}%</span>
      </div>
      <section className="assessment-level-grid">
        {progress.map((item) => {
          const levelAttempts = [...attempts].filter((attempt) => attempt.levelId === item.id).sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
          return (
            <LevelCard
              key={item.id}
              level={item}
              status={{ passed: item.passed, attempts: levelAttempts.length }}
              latest={levelAttempts[0]?.percentage ?? null}
              best={levelAttempts.length ? Math.max(...levelAttempts.map((attempt) => attempt.percentage)) : null}
              onStart={onStart}
            />
          );
        })}
      </section>
      <section className="frontier-promo-card">
        <div><span className="assessment-overline">NEW · 13 SEPARATE COURSES</span><h2>Frontier Engineering Assessments</h2><p>Explore 390 questions across AI, data, programming, and engineering practice.</p></div>
        <button type="button" className="assessment-primary-button" onClick={onExploreFrontier}>Explore assessments <ArrowRight size={16} /></button>
      </section>
      {certificateId && (
        <section className="assessment-certificate-banner">
          <span><Award size={23} /></span><div><strong>Your certification is ready</strong><small>Genie Technical Skills · {certificateId}</small></div>
          <button onClick={onShowCertificate}>View certificate <ArrowRight size={15} /></button>
        </section>
      )}
      <TopicOverview />
      <section className="assessment-panel assessment-history-panel">
        <div className="assessment-section-heading">
          <div><span className="assessment-overline">KEEP GETTING BETTER</span><h2>Recent attempts</h2></div>
          <span className="attempt-count">{attempts.length} {attempts.length === 1 ? "attempt" : "attempts"}</span>
        </div>
        {latestAttempts.length ? (
          <div className="assessment-history-list">
            {latestAttempts.map((attempt) => (
              <div className="assessment-history-row" key={attempt.id}>
                <span className={`history-level-mark mark-${attempt.levelId}`}>{attempt.level.slice(0, 1)}</span>
                <div className="history-level-copy"><strong>{attempt.level} assessment</strong><small>{new Date(attempt.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · {formatDuration(attempt.elapsedSeconds)}</small></div>
                <span className={`history-score ${attempt.passed ? "history-passed" : "history-needs-work"}`}>{attempt.percentage}%</span>
                <span className={`history-result ${attempt.passed ? "history-passed" : "history-needs-work"}`}>{attempt.passed ? "Passed" : "Keep practicing"}</span>
              </div>
            ))}
          </div>
        ) : <div className="assessment-empty-history"><span>✦</span><p>Your first scorecard is one assessment away.</p></div>}
      </section>
      <p className="assessment-storage-note"><ShieldCheck size={13} /> Demo mode: your profile and results are saved in this browser only.</p>
    </>
  );
}

function Exam({ level, questions, answers, currentIndex, marked, remaining, onAnswer, onMove, onMark, onSubmit }) {
  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const currentTopicIndex = Math.max(0, ASSESSMENT_TOPICS.indexOf(currentQuestion.topic));
  const currentSectionIndex = ADVANCED_SECTION_DEFINITIONS.findIndex((section) => section.id === currentQuestion.sectionId);
  const remainingLabel = formatTime(remaining);
  return (
    <div className="assessment-exam">
      <header className="exam-header">
        <button className="exam-exit" onClick={onSubmit}><ArrowLeft size={16} /> Submit assessment</button>
        <span className="exam-level-label">{level.name.toUpperCase()} CERTIFICATION</span>
        <div className={`exam-timer ${remaining < 300 ? "timer-warning" : ""}`} aria-live="polite"><Clock3 size={17} /><span>{remainingLabel}</span></div>
      </header>
      <div className="exam-progress-track"><span style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} /></div>
      <div className="exam-layout">
        <main className="exam-question-panel">
          <div className="exam-question-meta">
            <span>QUESTION {String(currentIndex + 1).padStart(2, "0")} <i>OF</i> {String(questions.length).padStart(2, "0")}</span>
            <span className={`exam-difficulty difficulty-${currentQuestion.difficulty}`}>{currentQuestion.difficulty}</span>
          </div>
          {currentQuestion.sectionName && (
            <div className="exam-section-tag">
              SECTION {currentSectionIndex + 1} OF {ADVANCED_SECTION_DEFINITIONS.length} · {currentQuestion.sectionName}
            </div>
          )}
          <div className="exam-topic-tag"><TopicIcon index={currentTopicIndex} /> {currentQuestion.topic}</div>
          <h1>{currentQuestion.prompt}</h1>
          {currentQuestion.code && <pre className="exam-code-sample"><code>{currentQuestion.code}</code></pre>}
          <div className="exam-option-list" role="radiogroup" aria-label="Answer choices">
            {currentQuestion.options.map((option, index) => (
              <button
                type="button"
                role="radio"
                aria-checked={answers[currentQuestion.id] === index}
                className={`exam-option ${currentQuestion.code ? "code-option" : ""} ${answers[currentQuestion.id] === index ? "option-selected" : ""}`}
                key={`${currentQuestion.id}-${index}`}
                onClick={() => onAnswer(currentQuestion.id, index)}
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span>
                {answers[currentQuestion.id] === index && <Check size={17} />}
              </button>
            ))}
          </div>
          <div className="exam-question-actions">
            <button type="button" className={`mark-review-button ${marked.has(currentQuestion.id) ? "is-marked" : ""}`} onClick={() => onMark(currentQuestion.id)}>
              <Flag size={15} /> {marked.has(currentQuestion.id) ? "Marked for review" : "Mark for review"}
            </button>
            <div>
              <button type="button" className="exam-previous-button" disabled={currentIndex === 0} onClick={() => onMove(currentIndex - 1)}><ArrowLeft size={15} /> Previous</button>
              {currentIndex < questions.length - 1 ?
                <button type="button" className="exam-next-button" onClick={() => onMove(currentIndex + 1)}>Next <ArrowRight size={15} /></button> :
                <button type="button" className="exam-next-button exam-submit-button" onClick={onSubmit}>Submit <Check size={15} /></button>}
            </div>
          </div>
        </main>
        <aside className="exam-navigation-panel">
          <div className="exam-nav-heading"><span>QUESTION MAP</span><span>{answeredCount}/{questions.length}</span></div>
          <p>Jump to any question</p>
          <div className="exam-question-map">
            {questions.map((item, index) => (
              <button
                type="button"
                key={item.id}
                className={`${index === currentIndex ? "map-current" : ""} ${answers[item.id] !== undefined ? "map-answered" : ""} ${marked.has(item.id) ? "map-review" : ""}`}
                aria-label={`Question ${index + 1}${answers[item.id] !== undefined ? ", answered" : ", unanswered"}${marked.has(item.id) ? ", marked for review" : ""}`}
                aria-current={index === currentIndex ? "step" : undefined}
                onClick={() => onMove(index)}
              >{index + 1}</button>
            ))}
          </div>
          <div className="exam-map-legend"><span><i className="legend-answered" /> Answered</span><span><i className="legend-review" /> Review</span></div>
          <div className="exam-map-summary"><strong>{questions.length - answeredCount}</strong><span>questions left<br />to answer</span></div>
          <button type="button" className="exam-sidebar-submit" onClick={onSubmit}>Review & submit <ArrowRight size={15} /></button>
        </aside>
      </div>
      <div className="exam-mobile-submit"><span>{answeredCount} of {questions.length} answered</span><button type="button" onClick={onSubmit}>Review & submit</button></div>
    </div>
  );
}

function Results({ attempt, name, onBack, onRetake, certificateId }) {
  const improving = attempt.improvements.length ? attempt.improvements : ["Keep exploring the assessment topics"];
  const correctShare = (attempt.correct / attempt.total) * 100;
  const incorrectShare = (attempt.incorrect / attempt.total) * 100;
  const incorrectEnd = correctShare + incorrectShare;
  const suggestions = attempt.passed
    ? attempt.nextLevel ? [`You're ready to take the ${attempt.nextLevel} assessment.`, "Try a fresh question set to keep your knowledge sharp."] : ["You completed the full certification pathway. Download your certificate below."]
    : [`Review ${improving.slice(0, 2).join(" and ")} before your next attempt.`, "Retake any time with a newly randomized question set."];
  return (
    <div className="assessment-results">
      <div className="results-topline">
        <button className="results-back" onClick={onBack}><ArrowLeft size={15} /> Dashboard</button>
        <span>ASSESSMENT SCORECARD</span>
        <button className="results-print" onClick={() => window.print()}><Download size={15} /> Save as PDF</button>
      </div>
      <section className="results-hero">
        <div className={`results-score-ring ${attempt.passed ? "score-ring-pass" : "score-ring-retry"}`} style={{ "--score": `${attempt.percentage}%` }}>
          <span><strong>{attempt.percentage}</strong><small>%</small><i>OVERALL</i></span>
        </div>
        <div className="results-hero-copy">
          <span className={`results-outcome ${attempt.passed ? "outcome-pass" : "outcome-retry"}`}>{attempt.passed ? <CheckCircle2 size={15} /> : <Target size={15} />}{attempt.passed ? "ASSESSMENT PASSED" : "KEEP BUILDING"}</span>
          <h1>{attempt.level} <em>assessment</em></h1>
          <p>{name} · {new Date(attempt.completedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</p>
          <span className="results-id">Attempt ID {attempt.id.slice(0, 8).toUpperCase()}</span>
        </div>
        <div className="results-total"><span>{attempt.marks}<small> / {attempt.totalMarks}</small></span><small>TOTAL MARKS</small></div>
      </section>
      <section className="results-metric-grid">
        <div><span className="metric-dot metric-green" /><small>Correct</small><strong>{attempt.correct}</strong></div>
        <div><span className="metric-dot metric-red" /><small>Incorrect</small><strong>{attempt.incorrect}</strong></div>
        <div><span className="metric-dot metric-gray" /><small>Unanswered</small><strong>{attempt.unanswered}</strong></div>
        <div><span className="metric-dot metric-violet" /><small>Time taken</small><strong>{formatDuration(attempt.elapsedSeconds)}</strong></div>
      </section>
      <section className="assessment-panel results-distribution-panel">
        <div><span className="assessment-overline">ANSWER DISTRIBUTION</span><strong>How you answered</strong></div>
        <div className="results-answer-pie" role="img" aria-label={`${attempt.correct} correct, ${attempt.incorrect} incorrect, ${attempt.unanswered} unanswered`} style={{ background: `conic-gradient(#59a886 0 ${correctShare}%, #d77c77 ${correctShare}% ${incorrectEnd}%, #c7c4ce ${incorrectEnd}% 100%)` }}><span>{attempt.total}<small>Q</small></span></div>
        <div className="results-pie-legend">
          <span><i className="metric-green" /> Correct <strong>{attempt.correct}</strong></span>
          <span><i className="metric-red" /> Incorrect <strong>{attempt.incorrect}</strong></span>
          <span><i className="metric-gray" /> Unanswered <strong>{attempt.unanswered}</strong></span>
        </div>
      </section>
      <div className="results-body-grid">
        <section className="assessment-panel results-topics-panel">
          <div className="assessment-section-heading"><div><span className="assessment-overline">PERFORMANCE BREAKDOWN</span><h2>Topic-wise score</h2></div><BarChart3 size={18} /></div>
          {attempt.sections?.length > 0 && (
            <div className="results-section-breakdown">
              {attempt.sections.map((section) => (
                <div className="results-section-score" key={section.id}>
                  <strong>{section.name}</strong>
                  <span>{section.correct}/{section.total} correct · {section.percentage}%</span>
                </div>
              ))}
            </div>
          )}
          <div className="results-topic-list">
            {attempt.topics.map((score, index) => {
              const topicIndex = ASSESSMENT_TOPICS.indexOf(score.topic);
              return (
                <div className="results-topic-row" key={score.topic}>
                  <div className="topic-result-heading"><span><TopicIcon index={topicIndex < 0 ? index : topicIndex} />{score.topic}</span><small>{score.correct}/{score.total} correct <strong>{score.percentage}%</strong></small></div>
                  {score.sectionName && <small className="results-topic-section">{score.sectionName}</small>}
                  <div className="topic-result-track"><span className={score.percentage >= PASS_PERCENTAGE ? "topic-bar-good" : "topic-bar-needs-work"} style={{ width: `${score.percentage}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>
        <aside className="results-insight-column">
          <section className="assessment-panel results-insight-card">
            <span className="insight-sparkle"><Sparkles size={17} /></span>
            <span className="assessment-overline">YOUR LEARNING INSIGHTS</span>
            <h2>{attempt.passed ? "A strong result." : "Every attempt counts."}</h2>
            <p>{attempt.passed ? "You met the pass mark. Keep that momentum going." : `You scored ${attempt.percentage}%. Reach ${PASS_PERCENTAGE}% to pass this level.`}</p>
            <div className="insight-divider" />
            <strong>{attempt.strengths.length ? "Strengths" : "Focus next"}</strong>
            <div className="insight-tags">
              {(attempt.strengths.length ? attempt.strengths : improving).slice(0, 3).map((topic) => <span key={topic}>{topic}</span>)}
            </div>
            <div className="insight-divider" />
            <strong>Recommended next step</strong>
            <ul>{suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul>
          </section>
          <div className="results-cta-card">
            {attempt.passed && certificateId ? <><Award size={20} /><strong>Certification unlocked</strong><p>All three levels are complete. Your certificate is ready on the dashboard.</p></> :
              <><BookOpen size={20} /><strong>{attempt.passed ? "Next level unlocked" : "Your next step"}</strong><p>{attempt.passed ? `Continue to ${attempt.nextLevel || "your next challenge"}.` : "Review the topics above and give it another go."}</p></>}
            <button onClick={onRetake}>{attempt.passed && attempt.nextLevel ? `Start ${attempt.nextLevel}` : "Back to levels"} <ArrowRight size={15} /></button>
          </div>
        </aside>
      </div>
      {attempt.review?.length > 0 && (
        <details className="assessment-panel results-answer-review">
          <summary><span><span className="assessment-overline">LEARNING REVIEW</span><strong>Review questions & explanations</strong></span><span>{attempt.review.length} questions</span></summary>
          <div className="answer-review-list">
            {attempt.review.map((item) => (
              <article className="answer-review-item" key={item.id}>
                <div className="answer-review-meta"><span>QUESTION {String(item.number).padStart(2, "0")} · {item.sectionName ? `${item.sectionName} · ` : ""}{item.topic}</span><strong className={item.isCorrect ? "review-correct" : item.selected === null ? "review-unanswered" : "review-incorrect"}>{item.isCorrect ? "Correct" : item.selected === null ? "Unanswered" : "Incorrect"}</strong></div>
                <h3>{item.prompt}</h3>
                {item.code && <pre className="exam-code-sample"><code>{item.code}</code></pre>}
                {item.selected !== null && <p><span>Your answer:</span> {item.selected}</p>}
                <p><span>Correct answer:</span> {item.correctAnswer}</p>
                <p className="answer-review-explanation"><span>Explanation:</span> {item.explanation}</p>
              </article>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Certificate({ name, certificateId, onBack }) {
  return (
    <div className="assessment-certificate-page">
      <button className="results-back" onClick={onBack}><ArrowLeft size={15} /> Back to dashboard</button>
      <div className="certificate-paper">
        <span className="certificate-mark"><span>g</span></span>
        <div className="certificate-kicker">GENIE PORTAL · CERTIFICATION</div>
        <h1>Certificate <em>of Achievement</em></h1>
        <p className="certificate-intro">This certificate is proudly presented to</p>
        <h2>{name}</h2>
        <p className="certificate-copy">for successfully completing all three levels of the<br /><strong>Genie Technical Skills Certification</strong></p>
        <div className="certificate-seal"><Award size={29} /><span>VERIFIED<br />LEARNER</span></div>
        <div className="certificate-footer">
          <div><strong>{new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</strong><span>ISSUE DATE</span></div>
          <span className="certificate-signature">Genie Portal</span>
          <div><strong>{certificateId}</strong><span>CERTIFICATE ID</span></div>
        </div>
      </div>
      <div className="certificate-actions"><p><ShieldCheck size={15} /> Demo certificate ID is stored only in this browser.</p><button className="assessment-primary-button" onClick={() => window.print()}><Download size={16} /> Download certificate PDF</button></div>
    </div>
  );
}

export default function AssessmentPortal() {
  const saved = useMemo(readSavedState, []);
  const [name, setName] = useState(saved.name);
  const [attempts, setAttempts] = useState(saved.attempts);
  const [storageMessage, setStorageMessage] = useState(saved.error);
  const [nameEditorOpen, setNameEditorOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(saved.name);
  const [mode, setMode] = useState(saved.activeAssessment ? "quiz" : "dashboard");
  const [checkoutLevel, setCheckoutLevel] = useState(null);
  const [pendingLevel, setPendingLevel] = useState(saved.activeAssessment?.levelId ?? null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [questions, setQuestions] = useState(saved.activeAssessment?.questions ?? []);
  const [answers, setAnswers] = useState(saved.activeAssessment?.answers ?? {});
  const [marked, setMarked] = useState(() => new Set(saved.activeAssessment?.marked ?? []));
  const [currentIndex, setCurrentIndex] = useState(saved.activeAssessment?.currentIndex ?? 0);
  const [startedAt, setStartedAt] = useState(saved.activeAssessment?.startedAt ?? 0);
  const [endsAt, setEndsAt] = useState(saved.activeAssessment?.endsAt ?? 0);
  const [clock, setClock] = useState(Date.now());
  const [currentAttempt, setCurrentAttempt] = useState(null);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [certificateInput, setCertificateInput] = useState("");
  const [certificateMessage, setCertificateMessage] = useState("");
  const submissionLock = useRef(false);
  const certificateId = getCertificateId(attempts);
  const activeLevel = questions.length ? ASSESSMENT_LEVELS.find((item) => item.id === pendingLevel) : null;
  const remaining = endsAt ? Math.max(0, Math.ceil((endsAt - clock) / 1000)) : 0;

  useEffect(() => {
    const openEditor = () => {
      setNameDraft(name);
      setNameEditorOpen(true);
    };
    window.addEventListener("genie-edit-profile", openEditor);
    return () => window.removeEventListener("genie-edit-profile", openEditor);
  }, [name]);

  useEffect(() => {
    if (mode !== "quiz") return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (mode === "quiz" && remaining === 0) completeAssessment(true);
  }, [mode, remaining, answers]);

  useEffect(() => {
    try {
      const activeAssessment = mode === "quiz" && pendingLevel && questions.length
        ? {
          levelId: pendingLevel,
          questions,
          answers,
          marked: [...marked],
          currentIndex,
          startedAt,
          endsAt,
        }
        : null;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, attempts, activeAssessment }));
      setStorageMessage("");
    } catch {
      setStorageMessage("This browser could not save your profile or results. Keep this tab open to retain your progress.");
    }
  }, [name, attempts, mode, pendingLevel, questions, answers, marked, currentIndex, startedAt, endsAt]);

  function requestAssessment(level) {
    if (!level) return;
    setCheckoutLevel(level);
    setStorageMessage("");
  }

  function startAssessment(level) {
    const newQuestions = createQuestionSet(level.id);
    const now = Date.now();
    submissionLock.current = false;
    setPendingLevel(level.id);
    setQuestions(newQuestions);
    setAnswers({});
    setMarked(new Set());
    setCurrentIndex(0);
    setStartedAt(now);
    setEndsAt(now + level.minutes * 60 * 1000);
    setClock(now);
    setConfirmSubmit(false);
    setCheckoutLevel(null);
    setMode("quiz");
  }

  function completeAssessment(autoSubmitted = false) {
    if (mode !== "quiz" || !questions.length || submissionLock.current) return;
    if (!autoSubmitted) {
      setConfirmSubmit(true);
      return;
    }
    submissionLock.current = true;
    const score = scoreAssessment({
      levelId: pendingLevel,
      questions,
      answers,
      elapsedSeconds: Math.min(Date.now() - startedAt, ASSESSMENT_LEVELS.find((item) => item.id === pendingLevel).minutes * 60 * 1000) / 1000,
    });
    const attempt = {
      id: makeAttemptId(),
      ...score,
      completedAt: new Date().toISOString(),
    };
    setAttempts((current) => [attempt, ...current]);
    setCurrentAttempt(attempt);
    setMode("results");
    setConfirmSubmit(false);
  }

  function saveName() {
    const updatedName = nameDraft.trim().slice(0, 80);
    if (updatedName) setName(updatedName);
    setNameEditorOpen(false);
  }

  function showCertificate() {
    setCertificateOpen(true);
    setCertificateMessage("");
  }

  function verifyCertificate(event) {
    event.preventDefault();
    setCertificateMessage(certificateId && certificateInput.trim().toUpperCase() === certificateId ? "Verified — this certificate is valid." : "No certificate matches that ID.");
  }

  const selectedLevel = ASSESSMENT_LEVELS.find((item) => item.id === pendingLevel);

  if (mode === "quiz" && selectedLevel && questions.length) {
    return (
      <>
        <Exam
          level={selectedLevel}
          questions={questions}
          answers={answers}
          currentIndex={currentIndex}
          marked={marked}
          remaining={remaining}
          onAnswer={(questionId, answer) => setAnswers((current) => ({ ...current, [questionId]: answer }))}
          onMove={(index) => setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)))}
          onMark={(questionId) => setMarked((current) => {
            const next = new Set(current);
            if (next.has(questionId)) next.delete(questionId);
            else next.add(questionId);
            return next;
          })}
          onSubmit={() => completeAssessment(false)}
        />
        {confirmSubmit && (
          <div className="assessment-modal-backdrop" role="presentation">
            <section className="assessment-modal" role="dialog" aria-modal="true" aria-labelledby="submit-confirm-title">
              <button className="assessment-modal-close" onClick={() => setConfirmSubmit(false)} aria-label="Continue assessment"><X size={18} /></button>
              <span className="modal-icon"><Flag size={19} /></span>
              <h2 id="submit-confirm-title">Ready to submit?</h2>
              <p>{Object.keys(answers).length} of {questions.length} questions answered. {questions.length - Object.keys(answers).length ? `${questions.length - Object.keys(answers).length} will be recorded as unanswered.` : "You’ve answered every question."}</p>
              <div className="assessment-modal-actions"><button className="modal-quiet-button" onClick={() => setConfirmSubmit(false)}>Keep reviewing</button><button className="assessment-primary-button" onClick={() => completeAssessment(true)}>Submit assessment <ArrowRight size={15} /></button></div>
            </section>
          </div>
        )}
      </>
    );
  }

  if (mode === "results" && currentAttempt) {
    return <Results attempt={currentAttempt} name={name} onBack={() => setMode("dashboard")} onRetake={() => {
      if (currentAttempt.passed && currentAttempt.nextLevel) {
        requestAssessment(ASSESSMENT_LEVELS.find((level) => level.id === currentAttempt.nextLevel));
      } else {
        setMode("dashboard");
      }
    }} certificateId={certificateId} />;
  }

  if (mode === "frontier") {
    return <Suspense fallback={<div className="assessment-inline-message" role="status">Loading Frontier Engineering Assessments…</div>}><FrontierEngineeringAssessments onBack={() => setMode("dashboard")} /></Suspense>;
  }

  if (certificateOpen) {
    return (
      <div className="assessment-certificate-layout">
        {certificateId ? <Certificate name={name} certificateId={certificateId} onBack={() => setCertificateOpen(false)} /> : (
          <section className="certificate-empty-state">
            <button className="results-back" onClick={() => setCertificateOpen(false)}><ArrowLeft size={15} /> Back to dashboard</button>
            <span><ShieldCheck size={25} /></span><h1>Verify a certificate</h1>
            <p>Certificate verification is limited to this browser in demo mode.</p>
          </section>
        )}
        <section className="assessment-panel certificate-verify-panel">
          <div><span className="assessment-overline">LOCAL DEMO VERIFICATION</span><h2>Verify a certificate</h2><p>Enter an ID issued in this browser to check its status.</p></div>
          <form onSubmit={verifyCertificate}><input value={certificateInput} onChange={(event) => setCertificateInput(event.target.value)} aria-label="Certificate ID" placeholder="GENIE-2026-XXXXXXXX" /><button className="assessment-primary-button" type="submit">Verify</button></form>
          {certificateMessage && <p className={`certificate-verify-message ${certificateMessage.startsWith("Verified") ? "is-valid" : "is-invalid"}`}>{certificateMessage}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="assessment-dashboard">
      <Dashboard
        name={name}
        attempts={attempts}
        onStart={requestAssessment}
        onShowCertificate={showCertificate}
        onExploreFrontier={() => setMode("frontier")}
        certificateId={certificateId}
      />
      {storageMessage && <div className="assessment-inline-message" role="status">{storageMessage}<button onClick={() => setStorageMessage("")} aria-label="Dismiss message"><X size={14} /></button></div>}
      <div className="certificate-check-row"><span><ShieldCheck size={15} /> Have a certificate ID to verify?</span><button onClick={() => setCertificateOpen(true)}>Verify certificate <ArrowRight size={14} /></button></div>
      {checkoutLevel && (
        <div className="assessment-modal-backdrop" role="presentation">
          <section className="assessment-modal checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
            <button className="assessment-modal-close" onClick={() => setCheckoutLevel(null)} aria-label="Close demo checkout"><X size={18} /></button>
            <span className="modal-icon"><ShieldCheck size={19} /></span>
            <span className="assessment-overline">DEMO CHECKOUT</span>
            <h2 id="checkout-title">Your next challenge awaits.</h2>
            <p>This prototype does not process payments. No money will be charged.</p>
            <div className="checkout-summary"><span>{checkoutLevel.name} assessment <small>{checkoutLevel.questions} questions · {checkoutLevel.minutes} minutes</small></span><strong>₹{checkoutLevel.fee}</strong></div>
            <div className="checkout-demo-note"><CheckCircle2 size={15} /><span>Continue in demo mode — payment provider not connected</span></div>
            <button className="assessment-primary-button checkout-confirm-button" onClick={() => startAssessment(checkoutLevel)}>Continue to assessment <ArrowRight size={16} /></button>
            <button className="checkout-cancel-button" onClick={() => setCheckoutLevel(null)}>Not right now</button>
          </section>
        </div>
      )}
      {nameEditorOpen && (
        <div className="assessment-modal-backdrop" role="presentation">
          <form className="assessment-modal name-editor-modal" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title" onSubmit={(event) => { event.preventDefault(); saveName(); }}>
            <button type="button" className="assessment-modal-close" onClick={() => setNameEditorOpen(false)} aria-label="Close profile editor"><X size={18} /></button>
            <span className="assessment-overline">LOCAL DEMO PROFILE</span>
            <h2 id="profile-edit-title">How should we address you?</h2>
            <p>This name appears on your scorecards and certificate.</p>
            <label className="assessment-name-label">Candidate name<input autoFocus maxLength={80} value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} required /></label>
            <button className="assessment-primary-button" type="submit">Save profile <Check size={15} /></button>
          </form>
        </div>
      )}
    </div>
  );
}
