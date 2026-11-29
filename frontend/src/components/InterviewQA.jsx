import React, { useMemo, useState } from "react";
import { loadInterviewHistory } from "./InterviewHistory.jsx";

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function evalScore(evaluation) {
  const groups = evaluation?.scores || {};
  const values = [
    ...Object.values(groups.video || {}),
    ...Object.values(groups.workmap || {}),
    ...Object.values(groups.quality || {}),
  ].filter((v) => Number.isFinite(v));
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

function questionItems(entry) {
  const turns = Array.isArray(entry?.transcript) ? entry.transcript.filter((t) => t && t.text) : [];
  const items = [];
  turns.forEach((turn, index) => {
    if (turn.speaker !== "candidate") return;
    const questionTurn = [...turns.slice(0, index)].reverse().find((t) => t.speaker === "interviewer");
    items.push({
      number: items.length + 1,
      question: questionTurn?.text || "Question unavailable",
      answer: turn.text,
      evaluation: turn.evaluation || null,
    });
  });
  return items;
}

function QAcard({ item }) {
  const [open, setOpen] = useState(false);
  const evaluation = item.evaluation;
  const score = evalScore(evaluation);
  return (
    <article className={`qa-card panel ${open ? "open" : ""}`}>
      <button type="button" className="qa-card-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="qa-number">Q{item.number}</span>
        <span className="qa-question-text">{item.question}</span>
        <span className="qa-score">{score !== null ? `${score}%` : "—"}</span>
        <span className="qa-chevron">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="qa-card-body">
          <div className="qa-block qa-block-question">
            <strong>Interviewer asked</strong>
            <p>{item.question}</p>
          </div>
          <div className="qa-block qa-block-answer">
            <strong>Your answer</strong>
            <p>{item.answer || "No answer recorded."}</p>
          </div>
          {evaluation ? (
            <>
              <div className="qa-block qa-block-ai">
                <strong>Genie AI feedback</strong>
                <p>{evaluation.feedback || "No written feedback was generated for this answer."}</p>
                {evaluation.assessment && <span className="qa-assessment">Assessment: {String(evaluation.assessment).replace(/_/g, " ")}</span>}
              </div>
              {evaluation.strengths?.length > 0 && (
                <div className="qa-block">
                  <strong>Expected / strong points</strong>
                  <ul>{evaluation.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
              )}
              {evaluation.improvements?.length > 0 && (
                <div className="qa-block">
                  <strong>How to improve</strong>
                  <ul>{evaluation.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
              )}
            </>
          ) : (
            <p className="qa-empty-note">This answer was not evaluated — no AI feedback is available.</p>
          )}
        </div>
      )}
    </article>
  );
}

export default function InterviewQA({ onBack }) {
  const [entries] = useState(loadInterviewHistory);
  const [selectedId, setSelectedId] = useState(() => entries[0]?.id || "");

  const sessions = useMemo(() => entries.filter((e) => Array.isArray(e.transcript) && e.transcript.length), [entries]);
  const selected = sessions.find((e) => e.id === selectedId) || sessions[0] || null;
  const items = useMemo(() => (selected ? questionItems(selected) : []), [selected]);

  return (
    <div className="qa-page">
      <header className="replay-heading">
        <button type="button" className="prep-back" onClick={onBack}>← Back to workspace</button>
        <span className="section-kicker">Q&amp;A</span>
        <h1>Interview Q&amp;A</h1>
        <p>Review the actual questions Genie asked and your recorded answers.</p>
      </header>

      {!sessions.length ? (
        <div className="history-empty panel">
          <span className="history-empty-icon">💬</span>
          <h2>No interview Q&amp;A yet</h2>
          <p>Complete a mock interview and its questions and answers will appear here.</p>
        </div>
      ) : (
        <>
          <div className="qa-session-bar">
            <label htmlFor="qa-session">Interview session</label>
            <select id="qa-session" value={selected?.id || ""} onChange={(e) => setSelectedId(e.target.value)}>
              {sessions.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.role || "Mock Interview"}{entry.company ? ` @ ${entry.company}` : ""} — {formatDate(entry.date)}
                </option>
              ))}
            </select>
            {selected && (
              <span className="qa-session-meta">
                {selected.type || "Interview"} · {items.length} Q&amp;A pairs · Score {selected.overall ?? "—"}/100
              </span>
            )}
          </div>
          {!items.length ? (
            <p className="qa-empty-note">No question/answer pairs were recorded for this session.</p>
          ) : (
            <div className="qa-list">
              {items.map((item) => <QAcard key={item.number} item={item} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
