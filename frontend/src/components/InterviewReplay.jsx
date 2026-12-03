import React, { useEffect, useMemo, useRef, useState } from "react";
import { loadInterviewHistory } from "./InterviewHistory.jsx";
import AnswerSuggestions from "./AnswerSuggestions.jsx";

const BOOKMARKS_KEY = "genie-replay-bookmarks";
const SPEEDS = [0.5, 1, 1.5, 2];

const typeOptions = ["All types", "Technical", "HR", "Behavioral", "Coding", "Mixed", "Aptitude"];

function loadBookmarks() {
  try {
    const saved = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

function saveBookmarks(all) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(all));
  } catch {
    // Storage may be unavailable.
  }
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) +
    " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m ? `${m}m ${s}s` : `${s}s`;
}

function buildTimeline(entry) {
  const turns = Array.isArray(entry.transcript) ? entry.transcript.filter((t) => t && t.text) : [];
  const timed = turns.filter((t) => Number.isFinite(t.at));
  if (!timed.length) return { turns, t0: 0, duration: 0, items: [] };
  const t0 = Math.min(...timed.map((t) => t.at));
  const t1 = Math.max(...timed.map((t) => t.at));
  const items = turns.map((turn) => ({
    ...turn,
    offset: Number.isFinite(turn.at) ? Math.max(0, (turn.at - t0) / 1000) : null,
  }));
  return { turns: items, t0, duration: Math.max(1, (t1 - t0) / 1000), items };
}

function questionItems(turns) {
  const items = [];
  turns.forEach((turn, index) => {
    if (turn.speaker !== "candidate" || !turn.evaluation) return;
    const questionTurn = [...turns.slice(0, index)].reverse().find((t) => t.speaker === "interviewer");
    const prevCandidate = [...turns.slice(0, index)].reverse().find((t) => t.speaker === "candidate");
    const endTurn = turns[index + 1];
    items.push({
      number: items.length + 1,
      question: questionTurn?.text || "Question unavailable",
      answer: turn.text,
      evaluation: turn.evaluation,
      startOffset: questionTurn?.offset ?? turn.offset,
      answerOffset: turn.offset,
      endOffset: endTurn?.offset ?? turn.offset,
      questionAt: questionTurn?.at ?? null,
      answerAt: turn.at ?? null,
    });
  });
  return items;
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

export default function InterviewReplay({ onBack, onOpenSuggestions }) {
  const [entries, setEntries] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("latest");
  const [tab, setTab] = useState("transcript");
  const [transcriptQuery, setTranscriptQuery] = useState("");
  const [speakerFilter, setSpeakerFilter] = useState("all");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [bookmarks, setBookmarks] = useState(loadBookmarks);
  const [bookmarkDraft, setBookmarkDraft] = useState({ label: "", note: "" });
  const [editingBookmark, setEditingBookmark] = useState(null);
  const [expandedEval, setExpandedEval] = useState(null);
  const [expandedSuggestions, setExpandedSuggestions] = useState(null);
  const listRef = useRef(null);
  const lastFrame = useRef(null);

  useEffect(() => {
    let active = true;
    loadInterviewHistory()
      .then((history) => {
        if (active) setEntries(Array.isArray(history) ? history : []);
      })
      .catch(() => {
        if (active) setEntries([]);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const timeline = useMemo(() => (selected ? buildTimeline(selected) : null), [selected]);
  const qItems = useMemo(() => (timeline ? questionItems(timeline.turns) : []), [timeline]);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setTab("transcript");
    setTranscriptQuery("");
    setSpeakerFilter("all");
  }, [selected]);

  useEffect(() => {
    if (!playing || !timeline) return undefined;
    lastFrame.current = performance.now();
    let raf;
    const tick = (now) => {
      const dt = (now - lastFrame.current) / 1000;
      lastFrame.current = now;
      setCurrentTime((t) => {
        const next = t + dt * speed;
        if (next >= timeline.duration) {
          setPlaying(false);
          return timeline.duration;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, timeline]);

  const activeIndex = useMemo(() => {
    if (!timeline) return -1;
    let idx = -1;
    timeline.turns.forEach((turn, i) => {
      if (turn.offset !== null && turn.offset <= currentTime) idx = i;
    });
    return idx;
  }, [timeline, currentTime]);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-turn="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeIndex]);

  const seek = (seconds) => {
    if (!timeline) return;
    setCurrentTime(Math.min(timeline.duration, Math.max(0, seconds)));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    let list = entries.filter((entry) => {
      if (typeFilter !== "All types" && (entry.type || "Technical") !== typeFilter) return false;
      if (dateFilter === "7d" && now - new Date(entry.date).getTime() > 7 * dayMs) return false;
      if (dateFilter === "30d" && now - new Date(entry.date).getTime() > 30 * dayMs) return false;
      if (q) {
        const hay = `${entry.role || ""} ${entry.company || ""} ${entry.type || ""} ${entry.report || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => sortBy === "score"
      ? (b.overall ?? -1) - (a.overall ?? -1)
      : new Date(b.date) - new Date(a.date));
    return list;
  }, [entries, search, typeFilter, dateFilter, sortBy]);

  const stats = useMemo(() => {
    const scored = entries.filter((e) => Number.isFinite(e.overall));
    const totalSec = entries.reduce((sum, e) => sum + (Number.isFinite(e.durationSeconds) ? e.durationSeconds : 0), 0);
    return {
      total: entries.length,
      completed: entries.length,
      avg: scored.length ? Math.round(scored.reduce((s, e) => s + e.overall, 0) / scored.length) : null,
      duration: formatDuration(totalSec),
    };
  }, [entries]);

  const entryBookmarks = selected ? (bookmarks[selected.id] || []) : [];

  const addBookmark = () => {
    if (!selected) return;
    const at = Math.round(currentTime);
    const item = {
      id: `${Date.now()}`,
      at,
      label: bookmarkDraft.label.trim() || `Bookmark ${formatClock(at)}`,
      note: bookmarkDraft.note.trim(),
    };
    const all = { ...bookmarks, [selected.id]: [...entryBookmarks, item] };
    setBookmarks(all);
    saveBookmarks(all);
    setBookmarkDraft({ label: "", note: "" });
    setEditingBookmark(null);
  };

  const updateBookmark = (bmId) => {
    if (!selected) return;
    const all = {
      ...bookmarks,
      [selected.id]: entryBookmarks.map((bm) => bm.id === bmId
        ? { ...bm, label: bookmarkDraft.label.trim() || bm.label, note: bookmarkDraft.note.trim() }
        : bm),
    };
    setBookmarks(all);
    saveBookmarks(all);
    setEditingBookmark(null);
    setBookmarkDraft({ label: "", note: "" });
  };

  const deleteBookmark = (bmId) => {
    if (!selected) return;
    const all = { ...bookmarks, [selected.id]: entryBookmarks.filter((bm) => bm.id !== bmId) };
    setBookmarks(all);
    saveBookmarks(all);
  };

  const downloadReport = (entry) => {
    const lines = [
      `INTERVIEW REPORT — Genie Portal`,
      `Candidate: Vaka Nomeswari`,
      `Interview: ${entry.role || "Mock Interview"}${entry.company ? ` @ ${entry.company}` : ""}`,
      `Type: ${entry.type || "—"} · Mode: ${entry.mode === "video" ? "Video" : entry.mode === "text" ? "Text" : "Voice"}`,
      `Date: ${formatDate(entry.date)}`,
      `Duration: ${formatDuration(entry.durationSeconds)}`,
      `Questions answered: ${entry.questions ?? "—"}`,
      `Overall score: ${entry.overall ?? "—"}/100`,
      `AI Video Score: ${entry.videoScore ?? "—"}% · Workmap: ${entry.workmapScore ?? "—"}%`,
      `Technical: ${entry.technicalScore ?? "—"}% · Communication: ${entry.communicationScore ?? "—"}%`,
      ``,
      entry.report || "No detailed report was saved for this session.",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `interview-report-${(entry.role || "mock").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const visibleTurns = useMemo(() => {
    if (!timeline) return [];
    const q = transcriptQuery.trim().toLowerCase();
    return timeline.turns
      .map((turn, index) => ({ ...turn, index }))
      .filter((turn) => {
        if (speakerFilter !== "all" && turn.speaker !== speakerFilter) return false;
        if (q && !turn.text.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [timeline, transcriptQuery, speakerFilter]);

  const performanceBars = selected ? [
    { label: "Overall Interview Score", value: selected.overall, suffix: "/100" },
    { label: "Communication", value: selected.communicationScore, suffix: "%" },
    { label: "Technical Knowledge", value: selected.technicalScore, suffix: "%" },
    { label: "AI Video Score", value: selected.videoScore, suffix: "%" },
    { label: "Workmap Score", value: selected.workmapScore, suffix: "%" },
  ].filter((b) => Number.isFinite(b.value)) : [];

  const dimensionGroups = selected?.dimensionScores ? Object.entries(selected.dimensionScores) : [];
  const allStrengths = [...new Set(qItems.flatMap((q) => q.evaluation?.strengths || []))].slice(0, 5);
  const allImprovements = [...new Set(qItems.flatMap((q) => q.evaluation?.improvements || []))].slice(0, 5);
  const weakDims = dimensionGroups
    .flatMap(([group, dims]) => Object.entries(dims).map(([name, score]) => ({ group, name, score })))
    .sort((a, b) => a.score - b.score)
    .slice(0, 4);

  if (!selected) {
    return (
      <div className="replay-page">
        <header className="replay-heading">
          <button type="button" className="prep-back" onClick={onBack}>← Back to workspace</button>
          <span className="section-kicker">INTERVIEW REPLAY</span>
          <h1>Interview Replay</h1>
          <p>Review your previous interviews, analyse your performance and improve your interview skills.</p>
        </header>

        <div className="replay-stats">
          <div className="replay-stat panel"><strong>{stats.total}</strong><span>Total Interviews</span></div>
          <div className="replay-stat panel"><strong>{stats.completed}</strong><span>Completed Interviews</span></div>
          <div className="replay-stat panel"><strong>{stats.avg ?? "—"}</strong><span>Average Score</span></div>
          <div className="replay-stat panel"><strong>{stats.duration}</strong><span>Total Practice Duration</span></div>
        </div>

        <div className="replay-filters">
          <input
            type="search"
            placeholder="Search interviews…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search interviews"
          />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type">
            {typeOptions.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} aria-label="Filter by date">
            <option value="all">All dates</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort interviews">
            <option value="latest">Latest first</option>
            <option value="score">Highest score</option>
          </select>
        </div>

        {historyLoading ? (
          <div className="history-empty panel">
            <span className="history-empty-icon">◷</span>
            <h2>Loading interviews…</h2>
            <p>Fetching your saved interview replay history.</p>
          </div>
        ) : !filtered.length ? (
          <div className="history-empty panel">
            <span className="history-empty-icon">◷</span>
            <h2>{entries.length ? "No matching interviews" : "No interviews yet"}</h2>
            <p>{entries.length ? "Try a different search or filter." : "Complete a mock interview and it will appear here for replay."}</p>
          </div>
        ) : (
          <div className="replay-grid">
            {filtered.map((entry) => (
              <article className="replay-card panel" key={entry.id}>
                <div className="replay-card-head">
                  <div>
                    <h3>{entry.role || "Mock Interview"}</h3>
                    <p className="replay-card-sub">
                      {entry.company ? `🏢 ${entry.company} · ` : ""}{entry.type || "Interview"}
                      {entry.mode ? ` · ${entry.mode === "text" ? "Text" : entry.mode === "video" ? "Video" : "Voice"}` : ""}
                    </p>
                  </div>
                  <span className={`replay-status ${entry.performance === "Improved" ? "improved" : "needs-work"}`}>
                    {entry.performance || "Completed"}
                  </span>
                </div>
                <div className="replay-card-meta">
                  <span>{formatDate(entry.date)}</span>
                  <span>{formatDuration(entry.durationSeconds)}</span>
                  <span>{entry.questions ?? "—"} questions</span>
                  <span className="replay-rec-note">{entry.transcript?.length ? "Transcript saved" : "Recording unavailable"}</span>
                </div>
                <div className="replay-card-score">
                  <strong>{entry.overall ?? "—"}</strong>
                  <span>/100 overall</span>
                </div>
                <div className="replay-card-actions">
                  <button type="button" className="primary-button" onClick={() => setSelected(entry)}>▶ Play Interview</button>
                  <button type="button" className="secondary-button" onClick={() => { setSelected(entry); setTab("transcript"); }}>View Transcript</button>
                  <button type="button" className="secondary-button" onClick={() => { setSelected(entry); setTab("performance"); }}>View Performance</button>
                  <button type="button" className="secondary-button" onClick={() => downloadReport(entry)}>Download Report</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="replay-page replay-detail">
      <header className="replay-heading">
        <button type="button" className="prep-back" onClick={() => setSelected(null)}>← All interviews</button>
        <span className="section-kicker">INTERVIEW REPLAY</span>
        <h1>{selected.role || "Mock Interview"}</h1>
        <p>{selected.company ? `${selected.company} · ` : ""}{selected.type || "Interview"} · {formatDate(selected.date)}</p>
      </header>

      <div className="replay-detail-grid">
        <div className="replay-left">
          <section className="replay-player panel">
            <div className="replay-player-screen">
              <span className="replay-no-video">🎬</span>
              <strong>{timeline?.turns.length ? "Transcript replay" : "Recording unavailable"}</strong>
              <small>{timeline?.turns.length
                ? "No audio/video was recorded for this session — replaying the saved transcript timeline."
                : "Neither a recording nor a transcript was saved for this session."}</small>
            </div>
            <div className="replay-transport">
              <button type="button" onClick={() => seek(currentTime - 10)} title="Back 10 seconds">⏪</button>
              <button type="button" onClick={() => setPlaying((p) => !p)} className="replay-play" title={playing ? "Pause" : "Play"}>
                {playing ? "⏸" : "▶"}
              </button>
              <button type="button" onClick={() => seek(currentTime + 10)} title="Forward 10 seconds">⏩</button>
              <button type="button" onClick={() => { setPlaying(false); seek(0); }} title="Replay from beginning">↺</button>
              <div className="replay-speeds">
                {SPEEDS.map((s) => (
                  <button key={s} type="button" className={speed === s ? "active" : ""} onClick={() => setSpeed(s)}>{s}x</button>
                ))}
              </div>
            </div>
            <div className="replay-progress">
              <span>{formatClock(currentTime)}</span>
              <input
                type="range"
                min="0"
                max={Math.max(1, timeline?.duration || 1)}
                step="0.1"
                value={currentTime}
                onChange={(e) => seek(Number(e.target.value))}
                aria-label="Playback position"
              />
              <span>{formatClock(timeline?.duration || 0)}</span>
            </div>
          </section>

          <section className="replay-info panel">
            <div className="replay-info-grid">
              <div><span>Candidate</span><strong>Vaka Nomeswari</strong></div>
              <div><span>Company</span><strong>{selected.company || "—"}</strong></div>
              <div><span>Job Role</span><strong>{selected.role || "—"}</strong></div>
              <div><span>Interview Date</span><strong>{formatDate(selected.date)}</strong></div>
              <div><span>Duration</span><strong>{formatDuration(selected.durationSeconds)}</strong></div>
              <div><span>Type</span><strong>{selected.type || "—"}</strong></div>
              <div><span>Overall Score</span><strong>{selected.overall ?? "—"}/100</strong></div>
              <div><span>Questions Answered</span><strong>{selected.questions ?? "—"}</strong></div>
            </div>
          </section>
        </div>

        <div className="replay-right">
          <div className="replay-tabs" role="tablist">
            {[["transcript", "Transcript"], ["questions", "Question-wise"], ["performance", "Performance"], ["bookmarks", "Bookmarks"]].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          <section className="replay-tab-panel panel">
            {tab === "transcript" && (
              <>
                <div className="replay-tab-tools">
                  <input type="search" placeholder="Search transcript…" value={transcriptQuery} onChange={(e) => setTranscriptQuery(e.target.value)} aria-label="Search transcript" />
                  <select value={speakerFilter} onChange={(e) => setSpeakerFilter(e.target.value)} aria-label="Filter speaker">
                    <option value="all">All speakers</option>
                    <option value="interviewer">AI Interviewer</option>
                    <option value="candidate">Candidate</option>
                  </select>
                </div>
                <div className="replay-transcript" ref={listRef}>
                  {!visibleTurns.length ? (
                    <p className="replay-empty-note">{timeline?.turns.length ? "No transcript lines match your filters." : "No transcript was saved for this interview."}</p>
                  ) : visibleTurns.map((turn) => (
                    <button
                      type="button"
                      key={turn.index}
                      data-turn={turn.index}
                      className={`replay-turn ${turn.speaker} ${turn.index === activeIndex ? "active" : ""}`}
                      onClick={() => seek(turn.offset ?? 0)}
                    >
                      <span className="replay-turn-head">
                        <strong>{turn.speaker === "candidate" ? "You" : "Genie AI"}</strong>
                        <em>{turn.offset !== null ? formatClock(turn.offset) : "—"}</em>
                      </span>
                      <p>{turn.text}</p>
                    </button>
                  ))}
                </div>
              </>
            )}

            {tab === "questions" && (
              <div className="replay-questions">
                {!qItems.length ? (
                  <p className="replay-empty-note">No evaluated answers were saved for this interview.</p>
                ) : qItems.map((item) => (
                  <article className="replay-qcard" key={item.number}>
                    <div className="replay-qcard-head">
                      <strong>Q{item.number}</strong>
                      <span className={`replay-assess ${item.evaluation?.assessment || ""}`}>{item.evaluation?.assessment ? item.evaluation.assessment.replace(/_/g, " ") : "—"}</span>
                      <span className="replay-qscore">{evalScore(item.evaluation) ?? "—"}/100</span>
                    </div>
                    <p className="replay-q-text"><em>Interviewer:</em> {item.question}</p>
                    <p className="replay-q-text"><em>You:</em> {item.answer}</p>
                    <div className="replay-q-meta">
                      <span>{formatClock(item.startOffset ?? 0)} → {formatClock(item.endOffset ?? 0)}</span>
                      <span>{item.endOffset !== null && item.startOffset !== null ? formatClock(Math.max(0, item.endOffset - item.startOffset)) : "—"} answer</span>
                    </div>
                    {item.evaluation?.feedback && <p className="replay-q-feedback"><strong>Genie feedback:</strong> {item.evaluation.feedback}</p>}
                    <div className="replay-q-actions">
                      <button type="button" className="secondary-button" onClick={() => { seek(item.startOffset ?? 0); setTab("transcript"); setPlaying(true); }}>▶ Replay This Answer</button>
                      <button type="button" className="secondary-button" onClick={() => setExpandedSuggestions(expandedSuggestions === item.number ? null : item.number)}>✨ View Answer Suggestions</button>
                      <button type="button" className="secondary-button" onClick={() => setExpandedEval(expandedEval === item.number ? null : item.number)}>View Evaluation</button>
                    </div>
                    {expandedSuggestions === item.number && (
                      <AnswerSuggestions question={item.question} answer={item.answer} role={selected.role} evaluation={item.evaluation} defaultOpen />
                    )}
                    {expandedEval === item.number && (
                      <div className="replay-eval-detail">
                        <p><strong>Assessment:</strong> {item.evaluation?.assessment || "—"}</p>
                        <p><strong>Feedback:</strong> {item.evaluation?.feedback || "—"}</p>
                        {item.evaluation?.strengths?.length > 0 && <p><strong>Strengths:</strong> {item.evaluation.strengths.join("; ")}</p>}
                        {item.evaluation?.improvements?.length > 0 && <p><strong>Improvements:</strong> {item.evaluation.improvements.join("; ")}</p>}
                        {item.evaluation?.scores && (
                          <div className="replay-eval-scores">
                            {Object.entries(item.evaluation.scores).map(([group, dims]) => (
                              <div key={group}>
                                <strong>{group}:</strong>{" "}
                                {Object.entries(dims || {}).map(([k, v]) => `${k} ${v}%`).join(" · ")}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}

            {tab === "performance" && (
              <div className="replay-perf">
                <h3>AI Performance Analysis</h3>
                {!performanceBars.length ? (
                  <p className="replay-empty-note">No scores were saved for this interview.</p>
                ) : (
                  <div className="replay-bars">
                    {performanceBars.map((bar) => (
                      <div className="replay-bar-row" key={bar.label}>
                        <span>{bar.label}</span>
                        <div className="replay-bar-track"><div className="replay-bar-fill" style={{ width: `${Math.min(100, bar.value ?? 0)}%` }} /></div>
                        <strong>{bar.value}{bar.suffix}</strong>
                      </div>
                    ))}
                  </div>
                )}
                {dimensionGroups.map(([group, dims]) => (
                  <div className="replay-dims" key={group}>
                    <h4>{group === "quality" ? "Answer Quality" : group === "workmap" ? "Workmap" : "Communication Indicators"}</h4>
                    {Object.entries(dims).map(([name, score]) => (
                      <div className="replay-bar-row" key={name}>
                        <span>{name}</span>
                        <div className="replay-bar-track"><div className="replay-bar-fill" style={{ width: `${Math.min(100, score)}%` }} /></div>
                        <strong>{score}%</strong>
                      </div>
                    ))}
                  </div>
                ))}
                <div className="replay-perf-cols">
                  <div className="assessment-block">
                    <strong>What Went Well</strong>
                    {allStrengths.length ? <ul>{allStrengths.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p className="replay-empty-note">No strengths recorded.</p>}
                  </div>
                  <div className="assessment-block">
                    <strong>What Needs Improvement</strong>
                    {allImprovements.length || weakDims.length ? (
                      <ul>
                        {allImprovements.slice(0, 3).map((s, i) => <li key={`i${i}`}>{s}</li>)}
                        {weakDims.map((d, i) => <li key={`d${i}`}>Practice {d.name} ({d.score}%)</li>)}
                      </ul>
                    ) : <p className="replay-empty-note">No improvement areas recorded.</p>}
                  </div>
                </div>
                <div className="assessment-block">
                  <strong>AI Recommendations</strong>
                  {weakDims.length ? (
                    <ul>{weakDims.map((d, i) => <li key={i}>Focus practice on <strong>{d.name}</strong> — scored {d.score}% this session.</li>)}</ul>
                  ) : <p className="replay-empty-note">Not enough scored data for recommendations.</p>}
                </div>
              </div>
            )}

            {tab === "bookmarks" && (
              <div className="replay-bookmarks">
                <div className="replay-bookmark-form">
                  <input
                    type="text"
                    placeholder={`Bookmark at ${formatClock(currentTime)}`}
                    value={bookmarkDraft.label}
                    onChange={(e) => setBookmarkDraft((d) => ({ ...d, label: e.target.value }))}
                    aria-label="Bookmark label"
                  />
                  <input
                    type="text"
                    placeholder="Add a note (optional)"
                    value={bookmarkDraft.note}
                    onChange={(e) => setBookmarkDraft((d) => ({ ...d, note: e.target.value }))}
                    aria-label="Bookmark note"
                  />
                  <button type="button" className="primary-button" onClick={editingBookmark ? () => updateBookmark(editingBookmark) : addBookmark}>
                    {editingBookmark ? "Save" : "+ Add Bookmark"}
                  </button>
                  {editingBookmark && <button type="button" className="secondary-button" onClick={() => { setEditingBookmark(null); setBookmarkDraft({ label: "", note: "" }); }}>Cancel</button>}
                </div>
                {!entryBookmarks.length ? (
                  <p className="replay-empty-note">No bookmarks yet — press play, then add one at any moment.</p>
                ) : (
                  <ul className="replay-bookmark-list">
                    {[...entryBookmarks].sort((a, b) => a.at - b.at).map((bm) => (
                      <li key={bm.id}>
                        <button type="button" className="replay-bm-jump" onClick={() => { seek(bm.at); setPlaying(true); setTab("transcript"); }}>
                          <strong>{formatClock(bm.at)}</strong> — {bm.label}
                        </button>
                        {bm.note && <p>{bm.note}</p>}
                        <span className="replay-bm-actions">
                          <button type="button" onClick={() => { setEditingBookmark(bm.id); setBookmarkDraft({ label: bm.label, note: bm.note }); }}>Edit</button>
                          <button type="button" onClick={() => deleteBookmark(bm.id)}>Delete</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="replay-detail-actions">
        <button type="button" className="primary-button" onClick={() => downloadReport(selected)}>⬇ Download Interview Report</button>
        <button type="button" className="secondary-button" onClick={() => setSelected(null)}>← Back to all interviews</button>
      </div>
    </div>
  );
}
