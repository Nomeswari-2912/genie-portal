import React, { useEffect, useMemo, useState } from "react";
import { loadInterviewHistory } from "./InterviewHistory.jsx";

const FEEDBACK_KEY = "genie-interview-feedback";

const criteria = [
  { id: "experience", label: "Overall interview experience" },
  { id: "aiQuality", label: "AI interviewer quality" },
  { id: "relevance", label: "Question relevance" },
  { id: "difficulty", label: "Difficulty level" },
  { id: "voice", label: "Voice interaction quality" },
  { id: "satisfaction", label: "Overall satisfaction" },
];

function loadFeedback() {
  try {
    const saved = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveFeedback(list) {
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Storage may be unavailable.
  }
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function Stars({ value, onChange }) {
  return (
    <div className="fb-stars" role="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          className={n <= value ? "active" : ""}
          onClick={() => onChange(n)}
        >★</button>
      ))}
    </div>
  );
}

export default function InterviewFeedback({ onBack }) {
  const [entries] = useState(loadInterviewHistory);
  const [feedbackList, setFeedbackList] = useState(loadFeedback);
  const [sessionId, setSessionId] = useState("");
  const [ratings, setRatings] = useState({});
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [comments, setComments] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const sessions = useMemo(() => entries.filter((e) => Number.isFinite(e.overall)), [entries]);
  const selected = sessions.find((e) => e.id === sessionId) || sessions[0] || null;
  const existing = selected ? feedbackList.find((f) => f.sessionId === selected.id) : null;

  useEffect(() => {
    setRatings({});
    setLiked("");
    setImprove("");
    setComments("");
    setSubmitted(false);
    setError("");
  }, [selected?.id]);

  const averageRating = useMemo(() => {
    const values = Object.values(ratings).filter((v) => Number.isFinite(v));
    return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : null;
  }, [ratings]);

  const submit = (event) => {
    event.preventDefault();
    if (!selected) return;
    if (existing) {
      setError("Feedback has already been submitted for this interview session.");
      return;
    }
    const missing = criteria.filter((c) => !Number.isFinite(ratings[c.id]));
    if (missing.length) {
      setError(`Please rate: ${missing.map((c) => c.label).join(", ")}.`);
      return;
    }
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sessionId: selected.id,
      interview: `${selected.role || "Mock Interview"}${selected.company ? ` @ ${selected.company}` : ""}`,
      date: new Date().toISOString(),
      ratings,
      average: Number(averageRating),
      liked: liked.trim(),
      improve: improve.trim(),
      comments: comments.trim(),
    };
    const next = [record, ...feedbackList];
    setFeedbackList(next);
    saveFeedback(next);
    setSubmitted(true);
    setError("");
  };

  return (
    <div className="qa-page">
      <header className="replay-heading">
        <button type="button" className="prep-back" onClick={onBack}>← Back to workspace</button>
        <span className="section-kicker">FEEDBACK</span>
        <h1>Interview Feedback</h1>
        <p>Tell Genie how your interview went — your feedback shapes future sessions.</p>
      </header>

      {!sessions.length ? (
        <div className="history-empty panel">
          <span className="history-empty-icon">★</span>
          <h2>No completed interviews yet</h2>
          <p>Finish a mock interview first — then you can rate your experience here.</p>
        </div>
      ) : (
        <div className="fb-layout">
          <section className="panel fb-form-panel">
            <div className="qa-session-bar">
              <label htmlFor="fb-session">Interview session</label>
              <select id="fb-session" value={selected?.id || ""} onChange={(e) => setSessionId(e.target.value)}>
                {sessions.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.role || "Mock Interview"}{entry.company ? ` @ ${entry.company}` : ""} — {formatDate(entry.date)}
                  </option>
                ))}
              </select>
            </div>

            {existing ? (
              <div className="fb-existing">
                <strong>Feedback already submitted for this session</strong>
                <p>You rated it {existing.average}/5 on {formatDate(existing.date)}.</p>
              </div>
            ) : submitted ? (
              <div className="fb-success">
                <strong>Thank you — feedback submitted!</strong>
                <p>Your rating ({averageRating}/5) was saved for “{selected?.role || "this interview"}”.</p>
                <button type="button" className="secondary-button" onClick={() => { setSubmitted(false); setRatings({}); setLiked(""); setImprove(""); setComments(""); }}>Submit another rating</button>
              </div>
            ) : (
              <form className="fb-form" onSubmit={submit}>
                {criteria.map((c) => (
                  <div className="fb-rating-row" key={c.id}>
                    <span>{c.label}</span>
                    <Stars value={ratings[c.id] || 0} onChange={(n) => setRatings((r) => ({ ...r, [c.id]: n }))} />
                  </div>
                ))}
                <label className="fb-field">
                  <span>What did you like about the interview?</span>
                  <textarea value={liked} onChange={(e) => setLiked(e.target.value)} rows="3" placeholder="Questions, AI behaviour, voice quality…" />
                </label>
                <label className="fb-field">
                  <span>What should be improved?</span>
                  <textarea value={improve} onChange={(e) => setImprove(e.target.value)} rows="3" placeholder="Pace, difficulty, feedback…" />
                </label>
                <label className="fb-field">
                  <span>Additional comments</span>
                  <textarea value={comments} onChange={(e) => setComments(e.target.value)} rows="2" placeholder="Anything else Genie should know" />
                </label>
                {error && <p className="preparation-error" role="alert">{error}</p>}
                <button type="submit" className="primary-button">Submit Feedback</button>
              </form>
            )}
          </section>

          <section className="panel fb-history-panel">
            <h2>Feedback history</h2>
            {!feedbackList.length ? (
              <p className="qa-empty-note">No feedback submitted yet.</p>
            ) : (
              <ul className="fb-history-list">
                {feedbackList.map((f) => (
                  <li key={f.id}>
                    <div className="fb-history-head">
                      <strong>{f.interview}</strong>
                      <span className="fb-history-score">{f.average}/5</span>
                    </div>
                    <small>{formatDate(f.date)}</small>
                    {f.liked && <p>Liked: {f.liked}</p>}
                    {f.improve && <p>Improve: {f.improve}</p>}
                    {f.comments && <p>{f.comments}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
