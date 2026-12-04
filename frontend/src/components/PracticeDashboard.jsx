import React, { useEffect, useMemo, useState } from "react";
import { getAllPracticeProgress } from "../dbHelpers.js";
import { buildSkillScoreRecords } from "../../../shared/usageModel.js";

const NAV_ITEMS = [
  { id: "home", label: "Home", icon: "🏠" },
  { id: "questions", label: "Question Bank", icon: "📚" },
  { id: "interview", label: "Mock Interview", icon: "🎤" },
  { id: "roadmap", label: "Roadmap", icon: "🗺️" },
  { id: "resume", label: "Resume Build", icon: "📄" },
  { id: "quiz", label: "Quiz", icon: "✅" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

function ProgressCircle({ percent, color = "#3b82f6" }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const value = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const offset = circumference - (value / 100) * circumference;
  return (
    <div className="tw-circle">
      <svg viewBox="0 0 80 80" width="80" height="80">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="#e0f2fe" strokeWidth="9" />
        <circle
          cx="40" cy="40" r={radius} fill="none"
          stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <span className="tw-circle-label">{Number.isFinite(percent) ? `${Math.round(percent)}%` : "—"}</span>
    </div>
  );
}

export default function PracticeDashboard({ onNavigate }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const navTarget = {
    home: "workspace",
    questions: "practice",
    interview: "workspace",
    roadmap: "plan",
    resume: "workspace",
    quiz: "practice",
    settings: "workspace",
  };
  useEffect(() => {
    let active = true;
    getAllPracticeProgress()
      .then((items) => {
        if (active) setRecords(items.filter((item) => item?.kind === "interview-question-practice"));
      })
      .catch((error) => {
        console.error("Could not load interview practice progress.", error);
        if (active) setLoadError("Practice progress is unavailable right now.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const skills = useMemo(() => buildSkillScoreRecords(records), [records]);
  const categoryScores = useMemo(() => {
    const technical = new Set(["dsa", "arrays", "hash-map", "complexity", "python", "javascript", "event-loop", "async", "sql", "joins", "databases", "react", "rendering", "ui", "node", "express", "error-handling", "fastapi", "validation", "mongodb", "data-modeling", "ml/ai basics", "model-evaluation", "data"]);
    const problemSolving = new Set(["problem-solving", "debugging", "complexity", "decision-making", "prioritization", "judgment", "testing", "quality"]);
    const weightedAverage = (matches) => {
      const selected = skills.filter((skill) => matches(skill.skill.toLowerCase()));
      const attempts = selected.reduce((total, item) => total + item.attempts, 0);
      return attempts
        ? Math.round(selected.reduce((total, item) => total + item.averageScore * item.attempts, 0) / attempts)
        : null;
    };
    return [
      { title: "Technical Skills", description: "Algorithms, programming, and technical concepts.", color: "#3b82f6", score: weightedAverage((skill) => technical.has(skill)) },
      { title: "Behavioral Skills", description: "Teamwork, reflection, and communication.", color: "#8b5cf6", score: weightedAverage((skill) => !technical.has(skill) && !problemSolving.has(skill)) },
      { title: "Problem Solving", description: "Reasoning, debugging, and decision-making.", color: "#06b6d4", score: weightedAverage((skill) => problemSolving.has(skill)) },
    ];
  }, [skills]);
  const totalAttempts = records.length;
  const lastPractice = [...records].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))[0];
  const lastPracticeDate = lastPractice?.updatedAt
    ? new Date(lastPractice.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : "No attempts recorded";
  const averageScore = totalAttempts
    ? Math.round(records.reduce((sum, record) => sum + Number(record.score || 0), 0) / totalAttempts)
    : null;

  return (
    <div className="tw-dashboard">
      {/* Left sidebar */}
      <aside className="tw-sidebar">
        <div className="tw-logo">
          <span className="tw-logo-icon">✦</span>
          <div>
            <strong>Genie Portal</strong>
            <small>Interview Practice</small>
          </div>
        </div>
        <nav className="tw-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tw-nav-item"
              onClick={() => onNavigate?.(navTarget[item.id] || "workspace")}
            >
              <span className="tw-nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="tw-profile">
          <span className="tw-avatar">G</span>
          <div className="tw-profile-info">
            <strong>Interview learner</strong>
            <small>Practice profile</small>
          </div>
          <button type="button" className="tw-dots" aria-label="Profile menu">⋯</button>
        </div>
      </aside>

      {/* Main content */}
      <main className="tw-main">
        <h1 className="tw-title"><span className="tw-title-icon">📊</span> My Progress Dashboard</h1>
        {loadError && <p className="question-bank-error" role="alert">{loadError}</p>}

        <div className="tw-skill-cards">
          {categoryScores.map((item) => (
            <div className="tw-card" key={item.title}>
              <ProgressCircle percent={item.score} color={item.color} />
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
          ))}
        </div>

        <div className="tw-card tw-breakdown">
          <h3>Detailed Progress Breakdown</h3>
          <table className="tw-table">
            <thead>
              <tr><th>Skill</th><th>Average score</th><th>Attempts</th><th>Best score</th></tr>
            </thead>
            <tbody>
              {skills.map((item) => (
                <tr key={item.skill}>
                  <td>{item.skill}</td>
                  <td><div className="tw-mini-bar"><span style={{ width: `${item.averageScore}%` }} /></div> {item.averageScore}%</td>
                  <td>{item.attempts}</td><td>{item.bestScore}%</td>
                </tr>
              ))}
              {!loading && !skills.length && <tr><td colSpan="4">No interview practice scores yet. Complete a question in Genie Bot to start tracking progress.</td></tr>}
            </tbody>
          </table>
        </div>
      </main>

      {/* Right sidebar */}
      <aside className="tw-right">
        <div className="tw-card">
          <h3>Latest practice</h3>
          <div className="tw-sched-item">
            <div className="tw-sched-top">
              <strong>Question bank practice</strong>
              <span className="tw-badge">{loading ? "Loading" : `${totalAttempts} attempts`}</span>
            </div>
            <div className="tw-sched-meta">
              <span>Average score: {averageScore === null ? "—" : `${averageScore}%`}</span>
              <span>{lastPracticeDate}</span>
            </div>
          </div>
        </div>

        <div className="tw-card">
          <h3>Progress Tracking</h3>
          <p className="tw-updated">{lastPracticeDate}</p>
          {skills.slice(0, 5).map((item) => (
            <div className="tw-track-item" key={item.skill}>
              <div className="tw-track-top"><strong>{item.skill}</strong><span>{item.averageScore}%</span></div>
              <div className="tw-mini-bar"><span style={{ width: `${item.averageScore}%` }} /></div>
              <small>{item.attempts} attempt{item.attempts === 1 ? "" : "s"} · best {item.bestScore}%</small>
            </div>
          ))}
          {!loading && !skills.length && <p className="tw-updated">Skill tracking starts after your first evaluated answer.</p>}
        </div>
      </aside>
    </div>
  );
}
