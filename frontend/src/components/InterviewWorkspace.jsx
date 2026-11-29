import React, { useState } from "react";
import ResumeBuilder from "./ResumeBuilder.jsx";
import SmartInterviewTools from "./SmartInterviewTools.jsx";

const icon = (body) => (
  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">{body}</svg>
);

const defs = (id, c1, c2) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} />
    </linearGradient>
    <radialGradient id={`${id}-gloss`} cx="0.35" cy="0.25" r="0.9">
      <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
    </radialGradient>
  </defs>
);

const gloss = (id, cx = 24, cy = 24, rx = 20, ry = 20) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-gloss)`} />
);

const interviewTypes = [
  {
    id: "resume",
    title: "Basic Interview",
    description: "Get personalized interview questions based on your uploaded resume, technical skills, projects, internships and experience.",
    benefits: ["Questions from your actual resume", "Skills & projects analyzed by AI", "No company selection needed"],
    icon: icon(<>
      {defs("g-resume", "#67e8f9", "#2563eb")}
      <ellipse cx="24" cy="42" rx="14" ry="3" fill="#bae6fd" opacity="0.4" />
      <rect x="8" y="10" width="32" height="28" rx="4" fill="url(#g-resume)" />
      <rect x="8" y="10" width="32" height="6" rx="3" fill="#1e3a8a" />
      <rect x="12" y="20" width="16" height="2" rx="1" fill="#e0f2fe" />
      <rect x="12" y="25" width="24" height="2" rx="1" fill="#e0f2fe" />
      <rect x="12" y="30" width="20" height="2" rx="1" fill="#e0f2fe" />
      <circle cx="34" cy="30" r="8" fill="#fbbf24" />
      <circle cx="34" cy="30" r="8" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
      <path d="M34 24 L36 28 L40 28 L37 31 L38 35 L34 33 L30 35 L31 31 L28 28 L32 28 Z" fill="#fff" />
      {gloss("g-resume", 20, 18, 10, 6)}
    </>),
    tone: "blue",
  },
  {
    id: "company",
    title: "Company-Based Interview",
    description: "Prepare for interviews at your dream companies with company-specific technical, HR and behavioral questions.",
    benefits: ["Amazon, Google, Microsoft & more", "Round-wise question sets", "Resume optional"],
    icon: icon(<>
      {defs("g-company", "#fdba74", "#ea580c")}
      <ellipse cx="24" cy="42" rx="16" ry="3" fill="#fed7aa" opacity="0.4" />
      <rect x="6" y="14" width="12" height="16" rx="2" fill="url(#g-company)" />
      <rect x="6" y="14" width="12" height="4" rx="2" fill="#9a3412" />
      <rect x="18" y="8" width="12" height="22" rx="2" fill="url(#g-company)" />
      <rect x="18" y="8" width="12" height="4" rx="2" fill="#9a3412" />
      <rect x="30" y="18" width="12" height="12" rx="2" fill="url(#g-company)" />
      <rect x="30" y="18" width="12" height="4" rx="2" fill="#9a3412" />
      <rect x="22" y="34" width="14" height="4" rx="2" fill="#c2410c" />
      <path d="M22 34 L23 36 L35 36 L36 34 Z" fill="#7c2d12" />
      {gloss("g-company", 20, 18, 10, 6)}
    </>),
    tone: "orange",
  },
  {
    id: "adaptive",
    title: "Technical Interview",
    description: "Experience an intelligent interview where Genie AI adjusts question difficulty based on your previous answers.",
    benefits: ["Difficulty adapts per answer", "Weak areas get easier probes", "Strong answers get harder follow-ups"],
    icon: icon(<>
      {defs("g-adaptive", "#fca5a5", "#dc2626")}
      <ellipse cx="24" cy="42" rx="14" ry="3" fill="#fecaca" opacity="0.4" />
      <rect x="8" y="16" width="6" height="20" rx="3" fill="url(#g-adaptive)" />
      <rect x="16" y="12" width="6" height="24" rx="3" fill="url(#g-adaptive)" />
      <rect x="24" y="8" width="6" height="28" rx="3" fill="url(#g-adaptive)" />
      <rect x="32" y="20" width="6" height="16" rx="3" fill="url(#g-adaptive)" />
      <path d="M8 36 L38 36" stroke="#991b1b" strokeWidth="2" strokeLinecap="round" />
      <path d="M27 6 L30 2 L33 6 L29 5 Z" fill="#fef08a" />
      <circle cx="29" cy="4" r="1.5" fill="#fef3c7" />
      {gloss("g-adaptive", 20, 18, 10, 6)}
    </>),
    tone: "red",
  },
];

export const interviewModules = [
  {
    id: "coding", label: "Live Coding Round", note: "Code problems with test cases", tone: "teal",
    icon: icon(<>
      {defs("g-coding", "#67e8f9", "#2563eb")}
      <ellipse cx="24" cy="42" rx="16" ry="3" fill="#bae6fd" opacity="0.4" />
      <rect x="8" y="10" width="32" height="22" rx="4" fill="url(#g-coding)" />
      <rect x="8" y="10" width="32" height="5" rx="2.5" fill="#1e3a8a" />
      <rect x="12" y="32" width="24" height="4" rx="2" fill="#93c5fd" />
      <text x="24" y="27" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" fontFamily="monospace">&lt;/&gt;</text>
      <circle cx="38" cy="14" r="6" fill="#a5f3fc" opacity="0.9" />
      <circle cx="38" cy="14" r="9" fill="none" stroke="#67e8f9" strokeWidth="1.5" opacity="0.5" />
      {gloss("g-coding", 19, 16, 9, 4)}
    </>),
  },
  {
    id: "speech", label: "Speech Analysis", note: "Filler words, pauses, WPM tracking", tone: "pink",
    icon: icon(<>
      {defs("g-speech", "#f0abfc", "#9333ea")}
      <ellipse cx="24" cy="43" rx="13" ry="3" fill="#f5d0fe" opacity="0.4" />
      <rect x="20" y="6" width="8" height="5" rx="2.5" fill="#7e22ce" />
      <rect x="16" y="11" width="16" height="24" rx="8" fill="url(#g-speech)" />
      <rect x="19" y="14" width="4" height="18" rx="2" fill="#fdf4ff" opacity="0.85" />
      {[6, 14, 22, 30, 38].map((x, i) => (
        <rect key={x} x={x} y={i % 2 ? 40 - i * 1.5 : 40 + i * 1.5} width="2.5" height={6 + i * 2} rx="1.25" fill={i % 2 ? "#c084fc" : "#e879f9"} opacity={0.55 + i * 0.08} />
      ))}
      {gloss("g-speech", 21, 18, 5, 8)}
    </>),
  },
  {
    id: "hints", label: "Genie Hints", note: "3-level hints without giving answers", tone: "yellow",
    icon: icon(<>
      {defs("g-hints", "#fde68a", "#d946ef")}
      <ellipse cx="24" cy="42" rx="12" ry="3" fill="#fde68a" opacity="0.4" />
      <path d="M10 38 L30 18" stroke="url(#g-hints)" strokeWidth="5" strokeLinecap="round" />
      <path d="M30 18 L36 12 L34 20 Z" fill="#fbbf24" />
      <path d="M36 8 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" fill="#fde047" />
      <circle cx="14" cy="14" r="2.5" fill="#f0abfc" />
      <circle cx="38" cy="30" r="2" fill="#a5f3fc" />
      <circle cx="34" cy="36" r="1.6" fill="#fde047" />
      {gloss("g-hints", 24, 26, 10, 6)}
    </>),
  },
  {
    id: "suggestions", label: "Answer Suggestions", note: "Improved answers and practice mode", tone: "green",
    icon: icon(<>
      {defs("g-sugg", "#6ee7b7", "#7c3aed")}
      <ellipse cx="24" cy="42" rx="15" ry="3" fill="#a7f3d0" opacity="0.4" />
      <path d="M10 12 h24 a6 6 0 0 1 6 6 v8 a6 6 0 0 1 -6 6 h-12 l-7 6 v-6 h-5 a6 6 0 0 1 -6 -6 v-8 a6 6 0 0 1 6 -6 z" fill="url(#g-sugg)" />
      <path d="M16 36 h18 a5 5 0 0 1 5 5 v5 l-5 -4 h-13 a5 5 0 0 1 -5 -5 v-1 a5 5 0 0 1 5 -5 z" fill="#c4b5fd" />
      <circle cx="20" cy="22" r="2" fill="#fff" /><circle cx="28" cy="22" r="2" fill="#fff" /><circle cx="36" cy="22" r="2" fill="#fff" />
      <circle cx="26" cy="40" r="1.8" fill="#fff" /><circle cx="33" cy="40" r="1.8" fill="#fff" />
      {gloss("g-sugg", 21, 20, 10, 6)}
    </>),
  },
  {
    id: "replay", label: "Interview Replay", note: "View transcripts and detailed reports", tone: "indigo",
    icon: icon(<>
      {defs("g-replay", "#a5b4fc", "#4f46e5")}
      <ellipse cx="24" cy="42" rx="15" ry="3" fill="#c7d2fe" opacity="0.4" />
      <rect x="6" y="12" width="36" height="24" rx="5" fill="url(#g-replay)" />
      <rect x="6" y="8" width="36" height="7" rx="3.5" fill="#312e81" />
      {[10, 17, 24, 31, 38].map((x, i) => (
        <rect key={x} x={x} y="8" width="3" height="7" fill={i % 2 ? "#f8fafc" : "#a5b4fc"} transform={`rotate(${i % 2 ? 18 : -18} ${x + 1.5} 11.5)`} />
      ))}
      <circle cx="24" cy="24" r="8" fill="#fff" opacity="0.95" />
      <path d="M22 19.5 L29 24 L22 28.5 Z" fill="#4f46e5" />
      {gloss("g-replay", 20, 18, 9, 5)}
    </>),
  },
  {
    id: "language", label: "Multi-language Support", note: "English, Hindi, Telugu, and more", tone: "cyan",
    icon: icon(<>
      {defs("g-lang", "#7dd3fc", "#2563eb")}
      <ellipse cx="24" cy="42" rx="14" ry="3" fill="#bae6fd" opacity="0.4" />
      <circle cx="24" cy="24" r="16" fill="url(#g-lang)" />
      <ellipse cx="24" cy="24" rx="16" ry="7" fill="none" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
      <ellipse cx="24" cy="24" rx="7" ry="16" fill="none" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
      <line x1="8" y1="24" x2="40" y2="24" stroke="#dbeafe" strokeWidth="1.5" opacity="0.7" />
      <text x="24" y="29" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">A</text>
      {gloss("g-lang", 19, 17, 8, 5)}
    </>),
  },
  {
    id: "plan", label: "Personalized Practice Plan", note: "Skill-based practice recommendations", tone: "violet",
    icon: icon(<>
      {defs("g-plan", "#c084fc", "#6d28d9")}
      <ellipse cx="24" cy="42" rx="14" ry="3" fill="#d8b4fe" opacity="0.4" />
      <circle cx="24" cy="24" r="13" fill="url(#g-plan)" />
      <circle cx="24" cy="24" r="13" fill="none" stroke="#ede9fe" strokeWidth="1" opacity="0.5" />
      {[[24, 14], [33, 20], [30, 31], [18, 31], [15, 20], [18, 18], [30, 18]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#fff" opacity="0.95" />
      ))}
      <path d="M24 14 L33 20 M33 20 L30 31 M30 31 L24 24 M24 24 L15 20 M15 20 L18 18 M18 18 L24 24 M30 18 L24 24" stroke="#fff" strokeWidth="1.6" opacity="0.85" fill="none" />
      {gloss("g-plan", 20, 17, 8, 5)}
    </>),
  },
];

function InterviewTypeCard({ option, onStart }) {
  return (
    <article className={`interview-type-card panel ${option.tone}`}>
      <div className={`interview-type-icon ${option.tone}`} aria-hidden="true">
        {option.icon}
      </div>
      <h3>{option.title}</h3>
      <p className="interview-type-desc">{option.description}</p>
      <ul className="interview-type-benefits">
        {option.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
      </ul>
      <button type="button" className="primary-button interview-type-start" onClick={() => onStart(option.id)}>
        Start Interview →
      </button>
    </article>
  );
}

function ModuleCard({ module, active, onClick }) {
  return (
    <button
      className={`interview-module-card ${module.tone} ${active ? "active" : ""}`}
      onClick={onClick}
      aria-pressed={active}
    >
      <span className={`interview-module-icon ${module.tone}`} aria-hidden="true">{module.icon}</span>
      <div className="interview-module-title">
        <strong>{module.label}</strong>
        <p>{module.note}</p>
      </div>
    </button>
  );
}

export default function InterviewWorkspace({ onOpenModule }) {
  const [activeModule, setActiveModule] = useState("");
  const [showResumeAnalyzer, setShowResumeAnalyzer] = useState(false);

  const handleModuleClick = (id) => {
    setActiveModule(id);
    onOpenModule?.(id);
  };

  const handleResumeAnalyzerClick = () => {
    setShowResumeAnalyzer(!showResumeAnalyzer);
  };

  const handleSmartToolClick = (id) => {
    setActiveModule(id);
    onOpenModule?.(id);
  };

  return (
    <div className="interview-workspace">
      <header className="interview-workspace-header">
        <div>
          <span className="section-kicker">AI MOCK INTERVIEW</span>
          <h1>AI Mock Interview</h1>
          <p>Choose your interview type and practise with Genie AI to improve your interview skills.</p>
        </div>
        <div className="workspace-status">
          <span className="status-dot" aria-hidden="true" />
          <strong>Active</strong>
        </div>
      </header>

      {showResumeAnalyzer ? (
        <div className="resume-analyzer-section">
          <button type="button" className="secondary-button" onClick={() => setShowResumeAnalyzer(false)}>
            ← Back to Interview Types
          </button>
          <ResumeBuilder />
        </div>
      ) : (
        <>
          <section className="interview-types-grid" aria-label="Interview types">
            {interviewTypes.map((option) => (
              <InterviewTypeCard key={option.id} option={option} onStart={handleModuleClick} />
            ))}
          </section>

          <section className="interview-tools-section">
            <h2 className="interview-tools-heading">More practice tools</h2>
            <div className="interview-modules-grid">
              {interviewModules.map((module) => (
                <ModuleCard
                  key={module.id}
                  module={module}
                  active={activeModule === module.id}
                  onClick={() => handleModuleClick(module.id)}
                />
              ))}
            </div>
          </section>

          <SmartInterviewTools onOpenTool={handleSmartToolClick} activeTool={activeModule} />

          <section className="resume-analyzer-section">
            <div className="resume-analyzer-header">
              <div>
                <span className="section-kicker">RESUME ANALYZER</span>
                <h2>Analyze Your Resume</h2>
                <p>Upload your resume to get AI-powered analysis, ATS scoring, and personalized interview preparation.</p>
              </div>
              <button type="button" className="primary-button" onClick={handleResumeAnalyzerClick}>
                Open Resume Analyzer →
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
