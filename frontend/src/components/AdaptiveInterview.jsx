import React, { useRef, useState } from "react";
import { interviewRoleOptions } from "./LiveInterview.jsx";
import { apiFetch } from "../api.js";
import { saveResumeProfile } from "../resumeProfile.js";

const roles = interviewRoleOptions;
const domains = [
  "Programming Fundamentals",
  "Data Structures & Algorithms",
  "Web Development",
  "Database & SQL",
  "Cloud & DevOps",
  "AI / Machine Learning",
  "Cybersecurity",
  "General Aptitude",
];
const difficulties = ["Beginner", "Intermediate", "Advanced", "Adaptive"];
const durations = [15, 30, 45, 60];
const questionCounts = [5, 10, 15, 20];
const languages = [
  { code: "en", name: "English" },
  { code: "te", name: "Telugu" },
  { code: "hi", name: "Hindi" },
  { code: "ta", name: "Tamil" },
  { code: "kn", name: "Kannada" },
  { code: "ml", name: "Malayalam" },
];
const modes = ["Video", "Audio", "Text"];

const domainTypeMap = {
  "General Aptitude": "Aptitude",
  "Web Development": "Technical",
  "Database & SQL": "Technical",
  "Cloud & DevOps": "Technical",
  "AI / Machine Learning": "Technical",
  "Cybersecurity": "Technical",
  "Programming Fundamentals": "Technical",
  "Data Structures & Algorithms": "Coding",
};
const difficultyMap = { Beginner: "Easy", Intermediate: "Medium", Advanced: "Hard", Adaptive: "Medium" };

export default function AdaptiveInterview({ onBack, onStart }) {
  const [role, setRole] = useState(roles[0]);
  const [domain, setDomain] = useState(domains[0]);
  const [difficulty, setDifficulty] = useState("Adaptive");
  const [duration, setDuration] = useState(30);
  const [questions, setQuestions] = useState(10);
  const [language, setLanguage] = useState("en");
  const [mode, setMode] = useState("Video");
  const [resumeName, setResumeName] = useState("");
  const [resumeError, setResumeError] = useState("");
  const [resumeBusy, setResumeBusy] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const fileRef = useRef(null);

  const RESUME_CONTEXT_KEYS = [
    "genie-interview-resume",
    "genie-interview-resume-name",
    "genie-resume-details",
    "genie-resume-skills",
    "genie-resume-links",
  ];

  const clearResumeContext = () => {
    RESUME_CONTEXT_KEYS.forEach((key) => {
      try { localStorage.removeItem(key); } catch { /* ignore */ }
    });
  };

  const handleResume = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const ok = /\.(pdf|docx|txt)$/i.test(file.name) || ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "application/octet-stream"].includes(file.type);
    if (!ok) {
      setResumeError("Please upload a PDF, DOCX, or TXT file");
      setResumeName("");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResumeError("File must be under 5 MB");
      setResumeName("");
      return;
    }
    setResumeBusy(true);
    setResumeError("");
    try {
      const formData = new FormData();
      formData.append("resume", file);
      const response = await apiFetch("/api/extract-resume", { method: "POST", body: formData });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.resume !== "string" || !result.resume.trim()) {
        throw new Error(result?.error || "Could not read that resume. Try a PDF, DOCX, or TXT file.");
      }
      const payload = { text: result.resume.trim().slice(0, 6000), name: result.fileName || file.name };
      try {
        localStorage.setItem("genie-interview-resume", JSON.stringify(payload));
        localStorage.setItem("genie-interview-resume-name", JSON.stringify(payload.name));
      } catch { /* ignore */ }
      // Persist the structured profile so adaptive questions use real
      // skills/projects/experience.
      saveResumeProfile(result?.profile, {
        resumeText: payload.text,
        fileName: payload.name,
        topics: Array.isArray(result?.topics) ? result.topics : [],
      });
      setResumeName(payload.name);
    } catch (error) {
      setResumeError(error.message || "Could not upload the resume.");
      setResumeName("");
    } finally {
      setResumeBusy(false);
    }
  };

  const start = () => {
    if (!resumeName) clearResumeContext();
    localStorage.setItem("genie-interview-setup", JSON.stringify({
      kind: "adaptive",
      domain,
      type: domainTypeMap[domain] || "Technical",
      company: "",
      experience: "",
      difficulty: difficultyMap[difficulty],
      duration,
      questions,
      language,
      explanationLanguage: "",
      mode: mode === "Text" ? "text" : mode === "Video" ? "video" : "voice",
    }));
    if (resumeName) localStorage.setItem("genie-interview-resume-name", JSON.stringify(resumeName));
    try { localStorage.setItem("genie-interview-autostart", "1"); } catch { /* ignore */ }
    onStart?.({ role, kind: "adaptive" });
  };

  const field = (label, children) => (
    <label className="ai-field">
      <span>{label}</span>
      {children}
    </label>
  );

  return (
    <div className="adaptive-page">
      <nav className="ai-nav">
        <button type="button" onClick={onBack}>← Back to Workspace</button>
      </nav>

      <header className="ai-header">
        <div className="ai-brand">
          <img src="/genie-mascot.png" alt="Genie" className="ai-mascot" />
          <div>
            <strong>Genie Portal</strong>
            <small>Technical AI Mock Interview</small>
          </div>
        </div>
        <div className="ai-header-right">
          <div className="ai-profile-wrap">
            <button type="button" className="ai-profile" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>Vaka Nomeswari ▾</button>
            {profileOpen && (
              <div className="ai-profile-menu">
                <span className="ai-profile-name">Vaka Nomeswari</span>
                <button type="button" onClick={() => { setProfileOpen(false); onBack?.(); }}>← Back to Dashboard</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="ai-body ai-body-single">
        <section className="ai-config panel">
          <h2>Technical Interview with Genie</h2>
          <p className="ai-config-sub">Genie AI starts at a moderate difficulty and adjusts every question based on how well you answer.</p>
          <div className="ai-grid">
            {field("Job Role", (
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                {roles.map((r) => <option key={r}>{r}</option>)}
              </select>
            ))}
            {field("Technical Domain", (
              <select value={domain} onChange={(e) => setDomain(e.target.value)}>
                {domains.map((d) => <option key={d}>{d}</option>)}
              </select>
            ))}
            {field("Initial Difficulty", (
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                {difficulties.map((d) => <option key={d}>{d}</option>)}
              </select>
            ))}
            {field("Interview Duration", (
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {durations.map((d) => <option key={d} value={d}>{d} min</option>)}
              </select>
            ))}
            {field("Number of Questions", (
              <select value={questions} onChange={(e) => setQuestions(Number(e.target.value))}>
                {questionCounts.map((q) => <option key={q} value={q}>{q}</option>)}
              </select>
            ))}
            {field("Language", (
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            ))}
            {field("Interview Mode", (
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                {modes.map((m) => <option key={m}>{m}</option>)}
              </select>
            ))}
          </div>

          <div className="ai-resume">
            <span className="ai-resume-label">Resume (PDF / DOCX / TXT — optional)</span>
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="sr-only" onChange={handleResume} />
            <button type="button" className="ai-upload" onClick={() => fileRef.current?.click()} disabled={resumeBusy}>
              {resumeBusy ? "Analyzing…" : resumeName ? `✓ ${resumeName}` : "Upload Resume"}
            </button>
            {resumeError && <p className="ai-resume-error">{resumeError}</p>}
          </div>

          <div className="ai-intel">
            <h3>Technical Intelligence</h3>
            <ul>
              <li>Difficulty starts at <strong>{difficulty}</strong> and adjusts per answer quality</li>
              <li>Strong answers → harder follow-ups; weak answers → simpler probes</li>
              <li>Technical accuracy, relevance, clarity &amp; problem-solving evaluated each turn</li>
              <li>No repeated questions · full context retained · results saved to History</li>
            </ul>
          </div>

          <button type="button" className="ai-start" onClick={start}>▶ Start Technical Interview</button>
        </section>
      </div>
    </div>
  );
}
