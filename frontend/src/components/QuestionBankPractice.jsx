import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getQuestionBank, saveQuestionBank, savePracticeProgress } from "../dbHelpers.js";
import { analyzeAnswerSpeech } from "../speechAnalysis.js";
import { getCuratedQuestions, localizeQuestionContent, selectNextQuestion } from "../questionBank.js";
import { loadInterviewHistory, saveInterviewHistoryEntry } from "./InterviewHistory.jsx";

const CATEGORIES = [
  { value: "hr-behavioral", label: "HR / Behavioral" },
  { value: "technical", label: "Technical" },
  { value: "project-based", label: "Project-based" },
  { value: "situational", label: "Situational" },
  { value: "communication", label: "Communication / Speech" },
];
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "te", label: "తెలుగు" },
];
const SPEECH_LANGUAGES = { en: "en-US", hi: "hi-IN", te: "te-IN" };
const PUBLISHED_CATEGORIES = [
  ["basic", "Basic"],
  ["technical", "Technical"],
  ["advanced", "Advanced-level"],
  ["company", "Company-based"],
  ["hr", "HR"],
  ["coding", "Programming and coding"],
  ["resume", "Resume-based"],
  ["subject", "Subject-specific"],
];
const TOOL_NAMES = {
  speech: "Speech Analysis",
  hints: "Genie Hints",
  suggestions: "Answer Suggestions",
  replay: "Interview Replay",
  language: "Multi-Language Support",
  plan: "Progress Dashboard",
  practice: "Interview Practice",
};

function makeSessionId() {
  return globalThis.crypto?.randomUUID?.() || `practice-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getOrCreateSessionId() {
  const existing = sessionStorage.getItem("genie-question-practice-session");
  if (existing) return existing;
  const sessionId = makeSessionId();
  sessionStorage.setItem("genie-question-practice-session", sessionId);
  return sessionId;
}

function questionKey(question) {
  return question?.externalQuestionId || question?.id;
}

export default function QuestionBankPractice() {
  const [source, setSource] = useState("curated");
  const [category, setCategory] = useState("technical");
  const [difficulty, setDifficulty] = useState("easy");
  const [skill, setSkill] = useState("");
  const [language, setLanguage] = useState("en");
  const [publishedCategory, setPublishedCategory] = useState("technical");
  const [publishedDifficulty, setPublishedDifficulty] = useState("L1");
  const [publishedQuestions, setPublishedQuestions] = useState([]);
  const [publishedLoading, setPublishedLoading] = useState(false);
  const [publishedError, setPublishedError] = useState("");
  const [sessionId, setSessionId] = useState(getOrCreateSessionId);
  const [sessionStartedAt, setSessionStartedAt] = useState(new Date().toISOString());
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [seenIds, setSeenIds] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [currentQuestionId, setCurrentQuestionId] = useState(null);
  const [currentQuestionAt, setCurrentQuestionAt] = useState(Date.now());
  const [transcriptTurns, setTranscriptTurns] = useState([]);
  const [answer, setAnswer] = useState("");
  const [inputMode, setInputMode] = useState("text");
  const [listenSeconds, setListenSeconds] = useState(0);
  const [practiceEvaluation, setPracticeEvaluation] = useState(null);
  const [speechMetrics, setSpeechMetrics] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [practiceEvaluating, setPracticeEvaluating] = useState(false);
  const [practiceError, setPracticeError] = useState("");
  const [persistenceNotice, setPersistenceNotice] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState("");
  const recognitionRef = useRef(null);
  const voiceTranscriptRef = useRef("");
  const voiceStartedAtRef = useRef(0);

  const curatedPool = useMemo(() => getCuratedQuestions({ category, difficulty, skill }), [category, difficulty, skill]);
  const pool = source === "curated" ? curatedPool : publishedQuestions.filter((question) =>
    !skill || (question.skillTags || []).some((tag) => tag.toLowerCase() === skill.toLowerCase())
  );
  const currentQuestion = pool.find((question) => question.id === currentQuestionId) || null;
  const skills = useMemo(() => {
    const questions = source === "curated"
      ? getCuratedQuestions({ category })
      : publishedQuestions;
    return [...new Set(questions.flatMap((question) => question.skillTags || []))].sort((a, b) => a.localeCompare(b));
  }, [category, publishedQuestions, source]);
  const questionText = currentQuestion
    ? currentQuestion.question
      ? localizeQuestionContent(currentQuestion.question, language)
      : currentQuestion.description || currentQuestion.title || ""
    : "";
  const hintText = currentQuestion ? localizeQuestionContent(currentQuestion.hint, language) : "";

  useEffect(() => () => recognitionRef.current?.stop(), []);

  useEffect(() => {
    let active = true;
    setSessionLoaded(false);
    setPracticeEvaluation(null);
    setAnswer("");
    setPracticeError("");
    (async () => {
      try {
        const [saved, history] = await Promise.all([
          getQuestionBank(sessionId),
          loadInterviewHistory(),
        ]);
        if (!active) return;
        const state = saved?.questions && !Array.isArray(saved.questions) ? saved.questions : saved;
        setSeenIds(Array.isArray(state?.seenQuestionIds) ? state.seenQuestionIds : []);
        setAttempts(Array.isArray(state?.attempts) ? state.attempts : []);
        setCurrentQuestionId(state?.currentQuestionId || null);
        setSessionStartedAt(state?.startedAt || new Date().toISOString());
        const entry = history.find((item) => item.id === `question-practice-${sessionId}`);
        setTranscriptTurns(Array.isArray(entry?.transcript) ? entry.transcript : []);
      } catch (error) {
        console.error("Could not load question-practice session state.", error);
        if (active) setPersistenceNotice("Saved practice history could not be loaded. A new local session is available.");
      } finally {
        if (active) setSessionLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [sessionId]);

  useEffect(() => {
    if (source !== "published") return undefined;
    let active = true;
    setPublishedLoading(true);
    setPublishedError("");
    fetch(`/api/interview-questions/practice?category=${encodeURIComponent(publishedCategory)}&difficulty=${encodeURIComponent(publishedDifficulty)}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load approved interview questions.");
        if (!active) return;
        setPublishedQuestions((result.questions || []).map((question) => ({
          ...question,
          id: question.questionId,
          externalQuestionId: question.questionId,
          question: { en: question.description || question.title },
          skillTags: question.subject ? [question.subject] : [],
        })));
      })
      .catch((error) => {
        if (active) {
          setPublishedQuestions([]);
          setPublishedError(error instanceof Error ? error.message : "Could not load approved interview questions.");
        }
      })
      .finally(() => {
        if (active) setPublishedLoading(false);
      });
    return () => { active = false; };
  }, [publishedCategory, publishedDifficulty, source]);

  const persistSessionState = useCallback(async (nextSeenIds, nextQuestionId, nextAttempts, startedAt = sessionStartedAt) => {
    const result = await saveQuestionBank(sessionId, {
      seenQuestionIds: nextSeenIds,
      currentQuestionId: nextQuestionId,
      attempts: nextAttempts,
      startedAt,
      updatedAt: new Date().toISOString(),
    });
    if (!result?.success) {
      setPersistenceNotice("Session state is saved on this device; the database is unavailable.");
    }
  }, [sessionId, sessionStartedAt]);

  const pickNextQuestion = useCallback(async () => {
    const available = pool.filter((question) => !seenIds.includes(questionKey(question)));
    const next = selectNextQuestion(available);
    if (!next) {
      setCurrentQuestionId(null);
      setPracticeEvaluation(null);
      await persistSessionState(seenIds, null, attempts);
      return;
    }
    const id = questionKey(next);
    const nextSeenIds = [...seenIds, id];
    setSeenIds(nextSeenIds);
    setCurrentQuestionId(id);
    setCurrentQuestionAt(Date.now());
    setAnswer("");
    setInputMode("text");
    setListenSeconds(0);
    setPracticeEvaluation(null);
    setSpeechMetrics(null);
    setShowHint(false);
    setPracticeError("");
    await persistSessionState(nextSeenIds, id, attempts);
  }, [attempts, persistSessionState, pool, seenIds]);

  useEffect(() => {
    if (!sessionLoaded || source === "published" && publishedLoading) return;
    if (currentQuestionId && pool.some((question) => questionKey(question) === currentQuestionId)) return;
    if (!pool.length) {
      setCurrentQuestionId(null);
      return;
    }
    pickNextQuestion();
  }, [currentQuestionId, pickNextQuestion, pool, publishedLoading, sessionLoaded, source]);

  const changeSource = (event) => {
    setSource(event.target.value);
    if (event.target.value === "published") setLanguage("en");
    setCurrentQuestionId(null);
    setSkill("");
  };

  const startNewSession = () => {
    const nextId = makeSessionId();
    sessionStorage.setItem("genie-question-practice-session", nextId);
    setSessionId(nextId);
    setSessionStartedAt(new Date().toISOString());
    setSessionLoaded(false);
    setSeenIds([]);
    setAttempts([]);
    setCurrentQuestionId(null);
    setTranscriptTurns([]);
    setPersistenceNotice("");
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setPracticeError("Voice input is not supported in this browser. You can type your answer instead.");
      return;
    }
    setPracticeError("");
    voiceTranscriptRef.current = "";
    setVoiceDraft("");
    voiceStartedAtRef.current = Date.now();
    const recognition = new SpeechRecognition();
    recognition.lang = SPEECH_LANGUAGES[language] || "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript?.trim();
        if (!transcript) continue;
        if (event.results[index].isFinal) {
          voiceTranscriptRef.current = `${voiceTranscriptRef.current} ${transcript}`.trim();
        } else {
          interim = `${interim} ${transcript}`.trim();
        }
      }
      setVoiceDraft([voiceTranscriptRef.current, interim].filter(Boolean).join(" "));
    };
    recognition.onerror = (event) => {
      setPracticeError(event.error === "not-allowed"
        ? "Microphone access was denied. Allow microphone access or type your answer."
        : event.error === "no-speech"
          ? "No speech was detected. Try again or type your answer."
          : `Voice input failed (${event.error}). You can type your answer instead.`);
      setListening(false);
    };
    recognition.onend = () => {
      const transcript = voiceTranscriptRef.current.trim();
      if (transcript) {
        setAnswer((existing) => [existing.trim(), transcript].filter(Boolean).join(" ").slice(0, 5000));
        setInputMode("voice");
        setListenSeconds(Math.max(0, (Date.now() - voiceStartedAtRef.current) / 1000));
      }
      setVoiceDraft("");
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (error) {
      console.error("Could not start interview-practice voice input.", error);
      recognitionRef.current = null;
      setListening(false);
      setPracticeError("Could not start voice input. Check microphone permission and try again.");
    }
  };

  const submitAnswer = async (event) => {
    event.preventDefault();
    if (!currentQuestion || !answer.trim() || practiceEvaluating || practiceEvaluation) return;
    setPracticeEvaluating(true);
    setPracticeError("");
    try {
      const [speech, response] = await Promise.all([
        analyzeAnswerSpeech({
          transcript: answer.trim(),
          listenSeconds: inputMode === "voice" ? listenSeconds : 0,
        }),
        fetch("/api/interview-questions/practice/evaluate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            questionId: questionKey(currentQuestion),
            answer: answer.trim(),
            language,
          }),
        }),
      ]);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Genie could not evaluate this answer.");
      setSpeechMetrics(speech);
      setPracticeEvaluation(result);

      const now = new Date().toISOString();
      const replayEvaluation = {
        assessment: result.score >= 70 ? "strong" : result.score >= 40 ? "developing" : "needs_improvement",
        feedback: result.feedback,
        strengths: result.strengths || [],
        improvements: result.improvements || [],
        scores: {
          quality: {
            "Answer Quality": result.score,
            "Communication Clarity": speech.clarity ?? result.score,
          },
        },
      };
      const nextTurns = [
        ...transcriptTurns,
        { speaker: "interviewer", text: questionText, at: currentQuestionAt },
        { speaker: "candidate", text: answer.trim(), at: Date.now(), evaluation: replayEvaluation, speech },
      ];
      const attempt = {
        id: `${sessionId}:${questionKey(currentQuestion)}`,
        questionId: questionKey(currentQuestion),
        questionCategory: currentQuestion.category,
        difficulty: currentQuestion.difficulty,
        skillTags: currentQuestion.skillTags || [],
        score: result.score,
        speechMetrics: speech,
        updatedAt: now,
      };
      const nextAttempts = [...attempts, attempt];
      setTranscriptTurns(nextTurns);
      setAttempts(nextAttempts);
      const progressId = `interview-question-bank-${sessionId}-${questionKey(currentQuestion)}`;
      const progressResult = await savePracticeProgress(progressId, {
        kind: "interview-question-practice",
        sessionId,
        questionId: questionKey(currentQuestion),
        questionCategory: currentQuestion.category,
        difficulty: currentQuestion.difficulty,
        skillTags: currentQuestion.skillTags || [],
        score: result.score,
        overall: result.score,
        speechMetrics: speech,
        updatedAt: now,
      });
      if (!progressResult?.success) {
        setPersistenceNotice("Scores are saved on this device; the database is unavailable.");
      }
      await persistSessionState(seenIds, currentQuestionId, nextAttempts);

      const scores = nextAttempts.map((item) => item.score).filter(Number.isFinite);
      const average = scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null;
      const replayEntry = {
        id: `question-practice-${sessionId}`,
        role: "Interview Practice",
        type: "Question Bank Practice",
        mode: inputMode,
        date: sessionStartedAt,
        durationSeconds: Math.max(0, Math.round((Date.now() - new Date(sessionStartedAt).getTime()) / 1000)),
        questions: nextAttempts.length,
        overall: average,
        transcript: nextTurns,
        report: `Practice session: ${nextAttempts.length} question${nextAttempts.length === 1 ? "" : "s"} completed.\nAverage answer score: ${average ?? "not available"}/100.\nLatest speech clarity: ${speech.clarity ?? "not available"}.`,
      };
      const savedToDatabase = await saveInterviewHistoryEntry(replayEntry);
      if (!savedToDatabase) {
        setPersistenceNotice("Practice history is saved on this device; the database is unavailable.");
      }
    } catch (error) {
      setPracticeError(error instanceof Error ? error.message : "Genie could not evaluate this answer.");
    } finally {
      setPracticeEvaluating(false);
    }
  };

  const availableCount = pool.filter((question) => !seenIds.includes(questionKey(question))).length;
  const answerPoints = currentQuestion?.idealAnswerPoints?.map((point) => localizeQuestionContent(point, language)) || [];
  const selectedToolName = currentQuestion ? TOOL_NAMES[currentQuestion.tool] || "Interview Practice" : "";

  return (
    <section className="genie-practice-panel panel" aria-label="Interview question practice">
      <div className="genie-practice-source-row">
        <label>Question source
          <select value={source} onChange={changeSource}>
            <option value="curated">Curated multilingual question bank</option>
            <option value="published">Approved admin question bank</option>
          </select>
        </label>
        <label>Answer language
          <select value={language} onChange={(event) => setLanguage(event.target.value)} disabled={source === "published"}>
            {(source === "curated" ? LANGUAGES : LANGUAGES.slice(0, 1)).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
        <button type="button" className="secondary-button" onClick={startNewSession}>Start new session</button>
      </div>

      {source === "curated" ? (
        <div className="genie-practice-filters">
          <label>Interview category
            <select value={category} onChange={(event) => { setCategory(event.target.value); setSkill(""); }}>
              {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>Difficulty
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              {["easy", "medium", "hard"].map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
            </select>
          </label>
          <label>Skill
            <select value={skill} onChange={(event) => setSkill(event.target.value)}>
              <option value="">All skills</option>
              {skills.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
      ) : (
        <div className="genie-practice-filters">
          <label>Interview category
            <select value={publishedCategory} onChange={(event) => setPublishedCategory(event.target.value)}>
              {PUBLISHED_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Difficulty
            <select value={publishedDifficulty} onChange={(event) => setPublishedDifficulty(event.target.value)}>
              {["L1", "L2", "L3"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>Subject
            <select value={skill} onChange={(event) => setSkill(event.target.value)}>
              <option value="">All subjects</option>
              {skills.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>
      )}

      {source === "published" && publishedCategory === "company" && (
        <p className="genie-practice-disclaimer">Company-based questions are AI-generated practice material, not verified or actual company interview questions.</p>
      )}
      {source === "published" && (
        <>
          <p className="genie-practice-disclaimer">Only approved and published general questions are available here. Course-specific practice is unavailable until verified student enrollment data is integrated.</p>
        </>
      )}
      <p className="genie-practice-disclaimer">Your answer is sent to the configured Genie AI provider and saved in Interview Replay. Do not include personal or confidential information.</p>
      {persistenceNotice && <p className="genie-practice-persistence" role="status">{persistenceNotice}</p>}

      {source === "published" && publishedLoading ? (
        <div className="answer-placeholder loading-answer" role="status"><span className="answer-spinner" /><p>Loading approved questions…</p></div>
      ) : source === "published" && publishedError && !publishedQuestions.length ? (
        <div className="answer-notice" role="alert"><span>!</span><p>{publishedError}</p></div>
      ) : sessionLoaded && currentQuestion ? (
        <form onSubmit={submitAnswer}>
          <article className="genie-practice-question">
            <div className="genie-practice-question-meta">
              <span>{CATEGORIES.find((item) => item.value === currentQuestion.category)?.label || currentQuestion.category}</span>
              <span>{currentQuestion.difficulty}</span>
              <span>{availableCount} remaining</span>
              {selectedToolName && <span>{selectedToolName}</span>}
            </div>
            <h2>{currentQuestion.title || questionText}</h2>
            {currentQuestion.title && <p>{questionText}</p>}
            {currentQuestion.subject && <small>Subject: {currentQuestion.subject}</small>}
            {currentQuestion.companyName && <small>Company practice: {currentQuestion.companyName}{currentQuestion.jobRole ? ` · ${currentQuestion.jobRole}` : ""}</small>}
            {currentQuestion.coding && <div className="genie-practice-coding">
              <p><strong>Problem</strong><br />{currentQuestion.coding.problemStatement}</p>
              <p><strong>Input format</strong><br />{currentQuestion.coding.inputFormat}</p>
              <p><strong>Output format</strong><br />{currentQuestion.coding.outputFormat}</p>
              <p><strong>Constraints</strong><br />{currentQuestion.coding.constraints}</p>
              <div><strong>Sample input</strong><pre>{currentQuestion.coding.sampleInput}</pre></div>
              <div><strong>Sample output</strong><pre>{currentQuestion.coding.sampleOutput}</pre></div>
            </div>}
          </article>
          {currentQuestion.hint && (
            <div className="genie-practice-hint">
              <button type="button" className="secondary-button" onClick={() => setShowHint((visible) => !visible)}>
                {showHint ? "Hide hint" : "Need a hint?"}
              </button>
              {showHint && <p>{hintText}</p>}
            </div>
          )}
          <label className="genie-practice-answer-label" htmlFor="genie-practice-answer">Your answer</label>
          <textarea
            id="genie-practice-answer"
            className="genie-practice-answer"
            value={listening ? [answer, voiceDraft].filter(Boolean).join(" ") : answer}
            onChange={(event) => { setAnswer(event.target.value); setInputMode("text"); }}
            maxLength={5000}
            rows={6}
            placeholder="Write your answer here, or use voice input…"
            disabled={practiceEvaluating || Boolean(practiceEvaluation)}
          />
          {practiceError && <p className="question-bank-error" role="alert">{practiceError}</p>}
          <div className="genie-practice-actions">
            <button type="button" className="secondary-button" onClick={toggleVoiceInput} disabled={practiceEvaluating || Boolean(practiceEvaluation)}>
              {listening ? "Stop recording" : "Answer with voice"}
            </button>
            <button type="submit" className="primary-button" disabled={!answer.trim() || practiceEvaluating || Boolean(practiceEvaluation)}>
              {practiceEvaluating ? "Evaluating…" : practiceEvaluation ? "Answer submitted" : "Submit answer"}
            </button>
            <button type="button" className="secondary-button" onClick={pickNextQuestion} disabled={practiceEvaluating || !availableCount}>
              Next question
            </button>
          </div>
          {practiceEvaluation && (
            <article className="genie-practice-feedback" aria-live="polite">
              <div><span className="section-kicker">GENIE FEEDBACK</span><strong>{practiceEvaluation.score}/100</strong></div>
              <p>{practiceEvaluation.feedback}</p>
              {!!practiceEvaluation.strengths?.length && <section><h3>Strengths</h3><ul>{practiceEvaluation.strengths.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
              {!!practiceEvaluation.improvements?.length && <section><h3>Suggestions to improve</h3><ul>{practiceEvaluation.improvements.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
              {!!answerPoints.length && <section><h3>Answer suggestions</h3><ul>{answerPoints.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
              {speechMetrics && <section className="genie-speech-metrics">
                <h3>Speech analysis</h3>
                <p>Clarity: {speechMetrics.clarity ?? "not available"}% · Filler words: {speechMetrics.fillerWords} · Repeated words: {speechMetrics.repeatedWords} · Pace: {speechMetrics.wpm ? `${speechMetrics.wpm} wpm` : "not measured"}{speechMetrics.longPauses !== null ? ` · Long pauses: ${speechMetrics.longPauses}` : ""}</p>
              </section>}
              {practiceEvaluation.followUp && <section><h3>Suggested follow-up question</h3><p>{practiceEvaluation.followUp}</p></section>}
              <small>Evaluation by {practiceEvaluation.provider} · {practiceEvaluation.model}</small>
            </article>
          )}
        </form>
      ) : sessionLoaded ? (
        <div className="question-bank-empty">
          {pool.length
            ? "You have answered all matching questions in this session. Start a new session to practice them again."
            : "No questions match these filters. Choose another category, difficulty, or skill."}
          {pool.length > 0 && <button type="button" className="secondary-button" onClick={startNewSession}>Start a new session</button>}
        </div>
      ) : (
        <div className="answer-placeholder loading-answer" role="status"><span className="answer-spinner" /><p>Loading your practice session…</p></div>
      )}
    </section>
  );
}
