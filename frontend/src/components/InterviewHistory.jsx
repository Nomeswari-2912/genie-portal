import React, { useState, useEffect } from "react";
import dbApi from "../dbApi.js";

export const INTERVIEW_HISTORY_KEY = "genie-interview-history";
const HISTORY_LIMIT = 20;
const USER_ID = "default-user"; // TODO: Replace with actual user ID from auth

export async function loadInterviewHistory() {
  let databaseEntries = [];
  try {
    const result = await dbApi.getAllInterviewHistory(USER_ID);
    if (result.success && Array.isArray(result.items)) {
      databaseEntries = result.items.map((item) => ({
        ...item,
        id: item.interviewId || item.id,
      }));
    }
  } catch (error) {
    console.error("Could not load interview history from the database.", error);
  }

  let localEntries = [];
  try {
    const saved = JSON.parse(localStorage.getItem(INTERVIEW_HISTORY_KEY) || "null");
    localEntries = Array.isArray(saved) ? saved.filter((entry) => entry && typeof entry === "object") : [];
  } catch (error) {
    console.error("Could not load local interview history.", error);
  }

  const entries = new Map();
  for (const entry of [...localEntries, ...databaseEntries]) {
    const id = entry.id || entry.interviewId;
    if (id) entries.set(id, { ...entries.get(id), ...entry, id });
  }
  return [...entries.values()].sort((left, right) =>
    new Date(right.date || right.createdAt || 0).getTime() - new Date(left.date || left.createdAt || 0).getTime()
  );
}

export async function saveInterviewHistoryEntry(entry) {
  if (!entry?.id) throw new Error("Interview history entries require an id.");
  let entries = [];
  try {
    const saved = JSON.parse(localStorage.getItem(INTERVIEW_HISTORY_KEY) || "null");
    if (Array.isArray(saved)) entries = saved.filter((item) => item && typeof item === "object");
  } catch (error) {
    console.error("Could not read local interview history before saving.", error);
  }
  const next = [entry, ...entries.filter((item) => (item.id || item.interviewId) !== entry.id)].slice(0, HISTORY_LIMIT);
  try {
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("Could not save interview history locally.", error);
  }

  const result = await dbApi.saveInterviewHistory(entry.id, entry);
  if (!result.success) console.error("Interview history is saved locally, but database persistence failed:", result.error);
  return result.success === true;
}

export async function saveInterviewHistory(entries) {
  try {
    // Save to DynamoDB
    for (const entry of entries.slice(0, HISTORY_LIMIT)) {
      await dbApi.saveInterviewHistory(entry.id, entry);
    }
    // Also save to localStorage as backup
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
  } catch (error) {
    console.error("Error saving interview history:", error);
    // Fallback to localStorage only
    localStorage.setItem(INTERVIEW_HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
  }
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60);
  return minutes ? `${minutes}m ${remaining}s` : `${remaining}s`;
}

function formatDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) +
    " · " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function InterviewHistory() {
  const [entries, setEntries] = useState([]);
  const [reportEntry, setReportEntry] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInterviewHistory().then(setEntries).finally(() => setLoading(false));
  }, []);

  const removeEntry = async (id) => {
    const next = entries.filter((entry) => entry.id !== id);
    setEntries(next);
    await saveInterviewHistory(next);
    await dbApi.deleteInterviewHistory(USER_ID, id);
  };

  return (
    <div className="history-page">
      <header className="history-heading">
        <div>
          <span className="section-kicker">INTERVIEW HISTORY</span>
          <h1>Your past <span className="serif-accent">interviews.</span></h1>
          <p>Review scores, performance trends, and detailed reports from previous sessions.</p>
        </div>
        <span className="history-count">{entries.length} session{entries.length === 1 ? "" : "s"}</span>
      </header>

      {loading ? (
        <div className="history-empty panel">
          <span className="history-empty-icon">◷</span>
          <h2>Loading...</h2>
          <p>Loading your interview history...</p>
        </div>
      ) : !entries.length ? (
        <div className="history-empty panel">
          <span className="history-empty-icon">◷</span>
          <h2>No interviews yet</h2>
          <p>Complete a mock interview and your session summary will appear here.</p>
        </div>
      ) : (
        <div className="history-list">
          {entries.map((entry) => (
            <article className="history-card panel" key={entry.id}>
              <div className="history-card-main">
                <div className="history-card-title">
                  <strong>{entry.role || "Mock Interview"}</strong>
                  <span className={`history-performance ${entry.performance === "Improved" ? "improved" : "needs-work"}`}>
                    {entry.performance || "—"}
                  </span>
                </div>
                <div className="history-card-meta">
                  <span>{entry.company ? `🏢 ${entry.company} · ` : ""}{entry.type || "Interview"}{entry.mode ? ` · ${entry.mode === "text" ? "Text" : entry.mode === "video" ? "Video" : "Voice"}` : ""}{entry.hintsUsed ? ` · ${entry.hintsUsed} hint${entry.hintsUsed === 1 ? "" : "s"}` : ""}</span>
                  <span>{formatDate(entry.date)}</span>
                </div>
              </div>
              <div className="history-card-stats">
                <div><span>Duration</span><strong>{formatDuration(entry.durationSeconds)}</strong></div>
                <div><span>Questions</span><strong>{entry.questions ?? "—"}</strong></div>
                <div><span>Overall</span><strong>{entry.overall ?? "—"}{entry.overall !== null && entry.overall !== undefined ? "/100" : ""}</strong></div>
              </div>
              <div className="history-card-actions">
                <button type="button" className="primary-button" onClick={() => setReportEntry(entry)}>View detailed report</button>
                <button type="button" className="history-delete" onClick={() => removeEntry(entry.id)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {reportEntry && (
        <div className="history-report-overlay" role="dialog" aria-modal="true" aria-label="Interview report">
          <div className="history-report-card">
            <div className="history-report-heading">
              <div>
                <span className="section-kicker">DETAILED REPORT</span>
                <h2>{reportEntry.role} · {formatDate(reportEntry.date)}</h2>
              </div>
              <button type="button" onClick={() => setReportEntry(null)} aria-label="Close report">✕</button>
            </div>
            <div className="history-report-summary">
              <div><span>Overall</span><strong>{reportEntry.overall ?? "—"}/100</strong></div>
              <div><span>Video</span><strong>{reportEntry.videoScore ?? "—"}%</strong></div>
              <div><span>Workmap</span><strong>{reportEntry.workmapScore ?? "—"}%</strong></div>
              <div><span>Technical</span><strong>{reportEntry.technicalScore ?? "—"}%</strong></div>
              <div><span>Communication</span><strong>{reportEntry.communicationScore ?? "—"}%</strong></div>
            </div>
            <pre className="history-report-text">{reportEntry.report || "No detailed report was saved for this session."}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
