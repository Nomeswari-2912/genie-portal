import React, { useEffect, useState } from "react";
import GenieBot from "./components/GenieBot.jsx";
import ResumeBuilder from "./components/ResumeBuilder.jsx";
import ResumeAnalyzer from "./components/ResumeAnalyzer.jsx";
import MockInterview from "./components/MockInterview.jsx";
import UsageReport from "./components/UsageReport.jsx";
import AIGuardrails, { SafetyWorkspace, safetyModules } from "./components/AIGuardrails.jsx";
import SmartInterviewTools from "./components/SmartInterviewTools.jsx";
import AssessmentPortal from "./components/AssessmentPortal.jsx";
import { trackPortalActivity } from "./activityTracker.js";

const tools = [
  { id: "genie", label: "Genie Bot", icon: "✦", note: "Your career copilot" },
  { id: "interview", label: "AI Mock Interview", icon: "◉", note: "Practice with confidence" },
  { id: "assessments", label: "Assessments", icon: "✧", note: "Skills & certification" },
  { id: "resume", label: "Resume Builder", icon: "", note: "Build & tailor resumes" },
  { id: "resume-analyzer", label: "Resume Analyzer", icon: "▤", note: "Check your ATS score" },
  { id: "smarttools", label: "Smart Interview Tools", icon: "", note: "Enhance your practice" },
  { id: "usage", label: "Usage Report", icon: "▦", note: "Portal analytics" },
  { id: "guardrails", label: "AI Safety & Guardrails", icon: "⛨", note: "Monitor Genie safety" },
];

function SmartToolsWrapper({ onNavigate }) {
  const handleOpenTool = (id) => {
    if (id === "practice") {
      sessionStorage.setItem("genieBotInitialMode", "practice");
      onNavigate("genie");
      return;
    }
    localStorage.setItem("smartToolToOpen", id);
    onNavigate("interview");
  };

  return (
    <div className="smart-tools-page">
      <header className="page-header">
        <span className="section-kicker">SMART INTERVIEW TOOLS</span>
        <h1>Smart Interview Tools</h1>
        <p>Access advanced AI-powered tools to enhance your interview practice</p>
      </header>
      <SmartInterviewTools onOpenTool={handleOpenTool} />
    </div>
  );
}

const components = {
  genie: GenieBot,
  interview: MockInterview,
  assessments: AssessmentPortal,
  resume: ResumeBuilder,
  "resume-analyzer": ResumeAnalyzer,
  smarttools: SmartToolsWrapper,
  usage: UsageReport,
  guardrails: AIGuardrails,
};

const toolIds = ["workspace", ...tools.map((tool) => tool.id)];

function readRoute() {
  const [toolId, moduleId] = window.location.hash.replace(/^#\/?/, "").split("/");
  return {
    tool: toolIds.includes(toolId) ? toolId : "genie",
    module: safetyModules.some((module) => module.id === moduleId) ? moduleId : "monitoring",
  };
}

export default function App() {
  const [activeTool, setActiveTool] = useState(() => readRoute().tool);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [safetyModule, setSafetyModule] = useState(() => readRoute().module);
  const [interviewInitialView, setInterviewInitialView] = useState("workspace");
  const [interviewRemount, setInterviewRemount] = useState(0);
  const ActiveComponent = components[activeTool];
  const activeSafetyModule = safetyModules.find((module) => module.id === safetyModule);
  const active = tools.find((tool) => tool.id === activeTool);

  useEffect(() => {
    const hash = activeTool === "guardrails" ? `#/guardrails/${safetyModule}` : `#/${activeTool}`;
    if (window.location.hash !== hash) window.history[window.location.hash ? "pushState" : "replaceState"](null, "", hash);
  }, [activeTool, safetyModule]);

  useEffect(() => {
    const syncRoute = () => {
      const route = readRoute();
      setActiveTool(route.tool);
      setSafetyModule(route.module);
    };
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, []);

  // Record one portal session ping per browser session (Usage Report analytics).
  useEffect(() => {
    trackPortalActivity(activeTool);
  }, [activeTool]);

  const openTool = (toolId) => {
    setActiveTool(toolId);
    setInterviewInitialView("workspace");
    if (toolId === "interview") setInterviewRemount((current) => current + 1);
    setHelpOpen(false);
    setProfileOpen(false);
  };

  const openInterviewWorkspace = () => {
    setInterviewInitialView("workspace");
    setInterviewRemount((current) => current + 1);
    setHelpOpen(false);
    setProfileOpen(false);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="genie portal home" onClick={(event) => { event.preventDefault(); openTool("genie"); }}>
          <span className="brand-mark">g</span>
          <span>genie portal</span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="tool-nav" aria-label="Career tools">
          {tools.map((tool) => (
            <button
              className={`nav-item ${activeTool === tool.id ? "is-active" : ""}`}
              key={tool.id}
              onClick={() => openTool(tool.id)}
              aria-current={activeTool === tool.id ? "page" : undefined}
            >
              <span className={`nav-icon icon-${tool.id}`} aria-hidden="true">
                {tool.id === "genie" ? <img className="genie-nav-mascot" src="/genie-mascot.png" alt="" /> :
                  tool.id === "assessments" ? <img className="assessment-nav-icon" src="/assessment-magic-logo.png" alt="" /> :
                  tool.id === "interview" ? <img className="interview-nav-icon" src="/interview-nav-icon.jpe?v=1" alt="" /> :
                    tool.id === "resume" ? <img className="resume-nav-icon" src="/resume-builder-icon.png" alt="" /> :
                    tool.id === "smarttools" ? (
                      <svg className="smarttools-nav-icon" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                        <defs>
                          <linearGradient id="g-smarttools" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#818cf8" />
                            <stop offset="100%" stopColor="#6366f1" />
                          </linearGradient>
                        </defs>
                        <ellipse cx="24" cy="42" rx="14" ry="3" fill="#c7d2fe" opacity="0.4" />
                        <rect x="6" y="12" width="36" height="24" rx="4" fill="url(#g-smarttools)" />
                        <rect x="6" y="8" width="36" height="5" rx="2.5" fill="#4338ca" />
                        <circle cx="10" cy="10.5" r="1.5" fill="#f87171" />
                        <circle cx="14" cy="10.5" r="1.5" fill="#fbbf24" />
                        <circle cx="18" cy="10.5" r="1.5" fill="#34d399" />
                        <circle cx="30" cy="16" r="6" fill="#a5b4fc" opacity="0.9" />
                        <circle cx="30" cy="16" r="9" fill="none" stroke="#818cf8" strokeWidth="1.5" opacity="0.5" />
                        <path d="M22 24 L26 28 L30 22" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="15" cy="18" r="4" fill="#fcd34d" opacity="0.9" />
                        <path d="M13 16 L15 14 L17 16 M13 20 L15 22 L17 20" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                      </svg>
                    ) :
                      tool.id === "usage" ? <img className="attendance-nav-icon" src="/attendance-report-icon.png?v=5" alt="" /> :
                        tool.id === "guardrails" ? <img className="guardrails-nav-icon" src="/ai-guardrails-icon.png?v=1" alt="" /> : <span>{tool.icon}</span>}
              </span>
              <span>{tool.label}</span>
              {activeTool === tool.id && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <span className="upgrade-sparkle">✧</span>
            <strong>Big goals, meet Genie.</strong>
            <p>Your next opportunity is closer than you think.</p>
            <button onClick={() => openTool("interview")}>Explore your tools <span>↗</span></button>
          </div>
          <div className="profile">
            <div className="avatar">V</div>
            <div className="profile-copy"><strong>Vaka Nomeswari</strong><span>Free plan</span></div>
            <button
              className="profile-menu"
              aria-label="Profile options"
              aria-expanded={profileOpen}
              aria-controls="profile-details"
              onClick={() => { setProfileOpen((current) => !current); setHelpOpen(false); }}
            >···</button>
            {profileOpen && (
              <section className="profile-details-popover" id="profile-details" aria-label="Profile details">
                <strong>Vaka Nomeswari</strong>
                <span>Free plan · Career workspace</span>
                <button onClick={() => openTool("interview")}>Open AI Mock Interview <span>↗</span></button>
                <button className="popover-close" aria-label="Close profile details" onClick={() => setProfileOpen(false)}>Close</button>
              </section>
            )}
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            {activeTool === "workspace" ? <strong aria-current="page">Workspace</strong> : (
              <button type="button" className="crumb-link" onClick={() => (activeTool === "interview" ? openInterviewWorkspace() : openTool("workspace"))}>Workspace</button>
            )}
            {active && <><span className="crumb-slash">/</span><strong>{active.label}</strong></>}
            {activeTool === "guardrails" && activeSafetyModule && <><span className="crumb-slash">/</span><strong>{activeSafetyModule.label}</strong></>}
          </nav>
          <div className="topbar-right">
            <span className="help-link">Need a hand?</span>
            <button
              className="help-button"
              aria-label="Help"
              aria-expanded={helpOpen}
              aria-controls="help-details"
              onClick={() => { setHelpOpen((current) => !current); setProfileOpen(false); }}
            >?</button>
          </div>
          {helpOpen && (
            <section className="help-details-popover" id="help-details" aria-label="GenieBot help">
              <strong>Need a hand?</strong>
              <p>Choose a tool from the sidebar. In Genie Bot, upload a screenshot, add an optional message, and select <b>Get Answer</b>.</p>
              <button aria-label="Close help" onClick={() => setHelpOpen(false)}>Got it</button>
            </section>
          )}
        </header>
        <section className={`page-content ${activeTool === "resume" || activeTool === "resume-analyzer" ? "career-dashboard-content" : ""} ${activeTool === "assessments" ? "assessment-page-content" : ""}`} key={activeTool}>
          {activeTool === "workspace" ? (
            <SafetyWorkspace
              activeModule={safetyModule}
              onOpenModule={(moduleId) => { setSafetyModule(moduleId); openTool("guardrails"); }}
            />
          ) : activeTool === "guardrails" ? (
            <AIGuardrails activeModule={safetyModule} onOpenWorkspace={() => openTool("workspace")} />
          ) : activeTool === "smarttools" ? (
            <SmartToolsWrapper onNavigate={openTool} />
          ) : activeTool === "interview" ? (
            <MockInterview key={interviewRemount} initialView={interviewInitialView} />
          ) : (
            <ActiveComponent />
          )}
        </section>
        <footer className="app-footer"><span>Made for your next chapter</span><span className="footer-sparkle">✦</span></footer>
      </main>
    </div>
  );
}
