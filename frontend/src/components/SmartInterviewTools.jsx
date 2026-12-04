import React, { useState } from "react";
import QuestionBankManager from "./QuestionBankManager.jsx";

const smartTools = [
  {
    id: "speech",
    label: "Speech Analysis",
    note: "Analyze spoken responses, filler words, and clarity",
    tone: "pink",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-speech" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f9a8d4" />
            <stop offset="100%" stopColor="#db2777" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#fbcfe8" opacity="0.4" />
        <rect x="10" y="18" width="6" height="14" rx="3" fill="#f472b6" />
        <rect x="16" y="14" width="6" height="18" rx="3" fill="#ec4899" />
        <rect x="22" y="10" width="6" height="22" rx="3" fill="#db2777" />
        <rect x="28" y="14" width="6" height="18" rx="3" fill="#ec4899" />
        <rect x="34" y="18" width="6" height="14" rx="3" fill="#f472b6" />
        <ellipse cx="24" cy="24" rx="12" ry="4" fill="none" stroke="#f9a8d4" strokeWidth="2" opacity="0.6" />
        <ellipse cx="24" cy="24" rx="8" ry="3" fill="none" stroke="#fbcfe8" strokeWidth="1.5" opacity="0.7" />
      </svg>
    ),
  },
  {
    id: "hints",
    label: "Genie Hints",
    note: "Get intelligent hints when you get stuck",
    tone: "yellow",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-hints" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#fef3c7" opacity="0.4" />
        <path d="M24 8 L28 16 L36 18 L30 24 L32 32 L24 28 L16 32 L18 24 L12 18 L20 16 Z" fill="url(#g-hints)" />
        <circle cx="24" cy="20" r="4" fill="#fff" opacity="0.9" />
        <path d="M24 8 L24 12 M28 16 L26 18 M36 18 L32 20 M30 24 L26 22 M32 32 L28 30 M24 28 L24 24 M16 32 L20 30 M18 24 L22 22 M12 18 L16 20 M20 16 L22 18" stroke="#fff" strokeWidth="1.5" opacity="0.8" />
      </svg>
    ),
  },
  {
    id: "suggestions",
    label: "Answer Suggestions",
    note: "Improve your answers with AI suggestions",
    tone: "green",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-suggestions" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="100%" stopColor="#16a34a" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#bbf7d0" opacity="0.4" />
        <rect x="8" y="14" width="20" height="14" rx="4" fill="url(#g-suggestions)" />
        <rect x="20" y="24" width="20" height="14" rx="4" fill="#22c55e" />
        <path d="M12 20 L16 24 L20 18" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M24 30 L28 34 L32 28" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: "replay",
    label: "Interview Replay",
    note: "Review transcripts and detailed reports",
    tone: "indigo",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-replay" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="15" ry="3" fill="#c7d2fe" opacity="0.4" />
        <rect x="6" y="12" width="36" height="24" rx="5" fill="url(#g-replay)" />
        <rect x="6" y="8" width="36" height="7" rx="3.5" fill="#312e81" />
        {[10, 17, 24, 31, 38].map((x, i) => (
          <rect key={x} x={x} y="8" width="3" height="7" fill={i % 2 ? "#f8fafc" : "#a5b4fc"} transform={`rotate(${i % 2 ? 18 : -18} ${x + 1.5} 11.5)`} />
        ))}
        <circle cx="24" cy="24" r="8" fill="#fff" opacity="0.95" />
        <path d="M22 19.5 L29 24 L22 28.5 Z" fill="#4f46e5" />
      </svg>
    ),
  },
  {
    id: "language",
    label: "Multi-Language Support",
    note: "English, Hindi, Telugu, and more",
    tone: "cyan",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-lang" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#bae6fd" opacity="0.4" />
        <circle cx="24" cy="24" r="16" fill="url(#g-lang)" />
        <ellipse cx="24" cy="24" rx="16" ry="7" fill="none" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
        <ellipse cx="24" cy="24" rx="7" ry="16" fill="none" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
        <line x1="8" y1="24" x2="40" y2="24" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
        <text x="24" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">A</text>
      </svg>
    ),
  },
  {
    id: "plan",
    label: "Progress Dashboard",
    note: "Skill-based practice recommendations",
    tone: "violet",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="g-plan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c084fc" />
            <stop offset="100%" stopColor="#6d28d9" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#d8b4fe" opacity="0.4" />
        <circle cx="24" cy="24" r="13" fill="url(#g-plan)" />
        <circle cx="24" cy="24" r="13" fill="none" stroke="#ede9fe" strokeWidth="1" opacity="0.5" />
        {[[24, 14], [33, 20], [30, 31], [18, 31], [15, 20], [18, 18], [30, 18]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill="#fff" opacity="0.95" />
        ))}
        <path d="M24 14 L33 20 M33 20 L30 31 M30 31 L24 24 M24 24 L15 20 M15 20 L18 18 M18 18 L24 24 M30 18 L24 24" stroke="#fff" strokeWidth="1.6" opacity="0.85" fill="none" />
      </svg>
    ),
  },
  {
    id: "question-bank",
    label: "Interview Question Bank",
    note: "Manage approved practice questions for Genie Bot",
    tone: "violet",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="7" y="8" width="34" height="32" rx="8" fill="#ede9fe" />
        <path d="M16 17h16M16 23h16M16 29h10" stroke="#6d28d9" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="34" cy="33" r="7" fill="#7c3aed" />
        <path d="M34 29v8M30 33h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "practice",
    label: "Interview Practice",
    note: "Practice curated questions in English, Hindi, or Telugu",
    tone: "cyan",
    icon: (
      <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="24" cy="24" r="18" fill="#cffafe" />
        <path d="M15 25v-2a9 9 0 0 1 18 0v2" fill="none" stroke="#0891b2" strokeWidth="3" strokeLinecap="round" />
        <rect x="12" y="23" width="7" height="12" rx="3.5" fill="#06b6d4" />
        <rect x="29" y="23" width="7" height="12" rx="3.5" fill="#06b6d4" />
        <path d="M33 34c-1 4-5 5-9 5" fill="none" stroke="#0891b2" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

function SmartToolCard({ tool, onClick, active }) {
  return (
    <button
      type="button"
      className={`smart-tool-card ${tool.tone} ${active ? "active" : ""}`}
      onClick={onClick}
      aria-label={tool.label}
    >
      <div className="smart-tool-icon" aria-hidden="true">
        {tool.icon}
      </div>
      <div className="smart-tool-content">
        <strong>{tool.label}</strong>
        <p>{tool.note}</p>
      </div>
    </button>
  );
}

export default function SmartInterviewTools({ onOpenTool, activeTool }) {
  const [questionBankOpen, setQuestionBankOpen] = useState(false);
  const handleToolClick = (id) => {
    if (id === "question-bank") {
      setQuestionBankOpen(true);
      return;
    }
    onOpenTool?.(id);
  };

  if (questionBankOpen) {
    return <QuestionBankManager onBack={() => setQuestionBankOpen(false)} />;
  }

  return (
    <section className="smart-interview-tools">
      <div className="smart-tools-header">
        <div>
          <span className="section-kicker">SMART INTERVIEW TOOLS</span>
          <h2>Enhance Your Interview Practice</h2>
          <p>Access advanced AI-powered tools to improve your interview performance</p>
        </div>
      </div>
      <div className="smart-tools-grid">
        {smartTools.map((tool) => (
          <SmartToolCard
            key={tool.id}
            tool={tool}
            active={activeTool === tool.id}
            onClick={() => handleToolClick(tool.id)}
          />
        ))}
      </div>
    </section>
  );
}
