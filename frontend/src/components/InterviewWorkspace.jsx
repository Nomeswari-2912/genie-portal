import React, { useState } from "react";
import ResumeBuilder from "./ResumeBuilder.jsx";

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

export default function InterviewWorkspace({ onOpenModule }) {
  const [showResumeAnalyzer, setShowResumeAnalyzer] = useState(false);

  const handleModuleClick = (id) => {
    onOpenModule?.(id);
  };

  const handleResumeAnalyzerClick = () => {
    setShowResumeAnalyzer(!showResumeAnalyzer);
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

          <section className="live-coding-section">
            <div className="live-coding-header">
              <div>
                <span className="section-kicker">LIVE CODING ROUND</span>
                <h2>Practice Coding</h2>
                <p>Solve coding problems with AI-powered evaluation and test cases</p>
              </div>
              <button type="button" className="primary-button" onClick={() => handleModuleClick("coding")}>
                Start Live Coding →
              </button>
            </div>
          </section>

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
