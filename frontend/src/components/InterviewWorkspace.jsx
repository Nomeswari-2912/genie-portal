import React, { useState } from "react";
import ResumeAnalyzer from "./ResumeAnalyzer.jsx";

const interviewLevels = [
  {
    id: "L1",
    name: "Beginner",
    difficulty: "Easy",
    tone: "beginner",
    description: "Fundamentals and introductory technical or non-technical questions that build core knowledge and confidence. Ideal for freshers and beginners.",
    icon: (
      <>
        <path d="M24 39V23m0 8C15 31 10 26 10 17c9 0 14 5 14 14Zm0-7c0-8 5-13 14-13 0 8-5 13-14 13Z" />
        <path d="M17 39h14" />
      </>
    ),
  },
  {
    id: "L2",
    name: "Intermediate",
    difficulty: "Medium",
    tone: "intermediate",
    description: "Moderate, practical and scenario-based questions that test subject knowledge and applying concepts to real situations. Ideal for learners with intermediate knowledge.",
    icon: (
      <>
        <path d="m8 16 16-8 16 8-16 8-16-8Z" />
        <path d="m8 24 16 8 16-8M8 32l16 8 16-8" />
      </>
    ),
  },
  {
    id: "L3",
    name: "Advanced",
    difficulty: "Hard",
    tone: "advanced",
    description: "In-depth technical and conceptual questions, complex problem-solving, and industry-level scenarios focused on analysis, expertise, and decisions.",
    icon: (
      <>
        <path d="M16 8h16v7c0 8-4 13-8 13s-8-5-8-13V8Z" />
        <path d="M16 12H9v3c0 5 3 8 8 8m15-11h7v3c0 5-3 8-8 8M24 28v8m-8 4h16m-12-4h8" />
        <path d="m24 12 1.7 3.4 3.8.6-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.6L24 12Z" />
      </>
    ),
  },
];

function InterviewLevelCard({ level, selected, onSelect }) {
  return (
    <button
      type="button"
      className={`advanced-level-card panel ${level.tone}${selected ? " selected" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="advanced-level-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{level.icon}</svg>
      </span>
      <span className="advanced-level-title">{level.name}</span>
      <span className="advanced-level-code">Level {level.id.slice(1)} · {level.id}</span>
      <span className="advanced-level-description">{level.description}</span>
      <span className="advanced-level-select-hint">{selected ? "Selected" : "Select this level"}</span>
    </button>
  );
}

function AdvancedLevelSection({ onStart }) {
  const [selectedId, setSelectedId] = useState("L1");
  const selectedLevel = interviewLevels.find((level) => level.id === selectedId) || interviewLevels[0];

  return (
    <section className="advanced-level-section panel" aria-labelledby="advanced-level-title">
      <header className="advanced-level-heading">
        <div>
          <span className="section-kicker">ADVANCED LEVEL INTERVIEW</span>
          <h2 id="advanced-level-title">Choose your interview level</h2>
          <p>Practice with questions calibrated to your selected difficulty. Genie will assess answers and provide scores, strengths, and improvement suggestions.</p>
        </div>
      </header>
      <div className="advanced-level-grid" role="group" aria-label="Select interview difficulty">
        {interviewLevels.map((level) => (
          <InterviewLevelCard
            key={level.id}
            level={level}
            selected={selectedLevel.id === level.id}
            onSelect={() => setSelectedId(level.id)}
          />
        ))}
      </div>
      <div className="advanced-level-actions">
        <p aria-live="polite"><strong>Selected level:</strong> Level {selectedLevel.id.slice(1)} — {selectedLevel.name} ({selectedLevel.id})</p>
        <button type="button" className="primary-button" onClick={() => onStart(selectedLevel)}>
          Start Interview — {selectedLevel.id} →
        </button>
      </div>
    </section>
  );
}

const companyFeatures = [
  "Company-specific interview preparation",
  "Technical and HR interview questions",
  "Company-oriented recruitment patterns",
  "Job-role-based interview preparation",
  "Real-world interview scenarios",
  "AI-generated performance analysis and feedback",
];

function CompanyInterviewSection({ onStart }) {
  return (
    <section className="company-interview-section panel" aria-labelledby="company-interview-title">
      <div className="company-interview-content">
        <span className="section-kicker">COMPANY-SPECIFIC PRACTICE</span>
        <h2 id="company-interview-title">Company-Based Interview</h2>
        <p>Prepare for real-world company recruitment processes with AI-powered company-specific mock interviews. Select your preferred company and practice interview questions tailored to its recruitment patterns, job roles, technical requirements, and interview expectations.</p>
        <p>Get experience with company-oriented technical questions, HR questions, aptitude-based questions, and scenario-based interview rounds. Improve your confidence, communication skills, and problem-solving abilities through personalized AI feedback.</p>
      </div>
      <div className="company-interview-features">
        <h3>Key Features</h3>
        <ul>
          {companyFeatures.map((feature) => <li key={feature}>{feature}</li>)}
        </ul>
      </div>
      <button type="button" className="primary-button" onClick={onStart}>
        Start Company Interview →
      </button>
    </section>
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
            ← Back to Interview Workspace
          </button>
          <ResumeAnalyzer />
        </div>
      ) : (
        <>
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

          <AdvancedLevelSection onStart={(level) => onOpenModule?.("advanced", level)} />

          <CompanyInterviewSection onStart={() => handleModuleClick("company")} />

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
        </>
      )}
    </div>
  );
}
