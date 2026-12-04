import React, { useRef, useState } from "react";
import LiveInterview, { interviewRoleOptions } from "./LiveInterview.jsx";
import { loadInterviewHistory, saveInterviewHistory } from "./InterviewHistory.jsx";
import { buildProfileSummary } from "../resumeProfile.js";
import { apiFetch } from "../api.js";

const typeOptions = ["Technical", "HR", "Behavioral", "Coding", "Mixed", "Aptitude"];
const experienceOptions = ["Fresher", "Junior", "Mid-level", "Senior"];
const difficultyOptions = ["Easy", "Medium", "Hard", "Adaptive"];
const durationOptions = [15, 30, 45, 60];
const questionOptions = [5, 10, 15, 20];
const languageOptions = [
  { code: "en", name: "English" },
  { code: "te", name: "Telugu" },
  { code: "hi", name: "Hindi" },
  { code: "ta", name: "Tamil" },
  { code: "kn", name: "Kannada" },
  { code: "ml", name: "Malayalam" },
];
const explanationOptions = [
  { code: "", name: "Same as Interview" },
  { code: "en", name: "English" },
  { code: "te", name: "Telugu" },
  { code: "hi", name: "Hindi" },
];
const modeOptions = [
  { value: "video", label: "Video" },
  { value: "voice", label: "Audio" },
  { value: "text", label: "Text" },
];

const sidebarItems = [
  { id: "dashboard", label: "Dashboard", note: "Overview", target: "workspace" },
  { id: "prepare", label: "Prepare", note: "Upload resume and details", active: true },
  { id: "mock", label: "Mock Interview", note: "Choose an interview type", target: "workspace" },
  { id: "qa", label: "Q&A", note: "View questions and answers", target: "qa" },
  { id: "feedback", label: "Feedback", note: "Rate your interview", target: "feedback" },
];

// Catches render errors inside the embedded interview so a crash shows a
// readable message instead of a blank white page.
class InterviewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Interview render failed:", error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="prep-interview-error panel" role="alert">
          <strong>The interview could not be displayed.</strong>
          <p>{this.state.error?.message || "An unexpected error occurred."}</p>
          <div className="prep-interview-done-actions">
            <button type="button" className="secondary-button" onClick={() => window.location.reload()}>Reload app</button>
            <button type="button" className="secondary-button" onClick={() => this.setState({ error: null })}>Try again</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function InterviewPreparation({
  onSubmit,
  onNavigate,
  onStartInterview,
  initialDifficulty = "Adaptive",
  initialLevel = null,
}) {
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeError, setResumeError] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [role, setRole] = useState(interviewRoleOptions[0]);
  const [experience, setExperience] = useState("Fresher");
  const [interviewType, setInterviewType] = useState("Technical");
  const [difficulty, setDifficulty] = useState(initialDifficulty);
  const [duration, setDuration] = useState(30);
  const [questions, setQuestions] = useState(10);
  const [language, setLanguage] = useState("en");
  const [explanationLanguage, setExplanationLanguage] = useState("");
  const [mode, setMode] = useState("voice");
  const [voiceOn, setVoiceOn] = useState(() => {
    try { return localStorage.getItem("genie-voice-enabled") !== "0"; } catch { return true; }
  });
  const [handsFree, setHandsFree] = useState(() => {
    try { return localStorage.getItem("genie-hands-free") !== "0"; } catch { return true; }
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [interviewActive, setInterviewActive] = useState(false);
  const [interviewEnded, setInterviewEnded] = useState(false);
  const [sessionNonce, setSessionNonce] = useState(0);
  const [analysis, setAnalysis] = useState(null);
  const [prepared, setPrepared] = useState(false);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const analyzeSeq = useRef(0);

  const handleResumeUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const ok = /\.(pdf|docx|txt)$/i.test(file.name) ||
      ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "application/octet-stream"].includes(file.type);
    if (!ok) {
      setResumeError("Please upload a PDF, DOCX, or TXT file");
      setResumeFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResumeError("Resume file must be under 5 MB");
      setResumeFile(null);
      return;
    }
    setResumeError("");
    setResumeFile(file);
    setPrepared(false);
    setAnalysis(null);
    void runAnalysis(file);
  };

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    try { localStorage.setItem("genie-voice-enabled", next ? "1" : "0"); } catch { /* ignore */ }
  };

  const toggleHandsFree = () => {
    const next = !handsFree;
    setHandsFree(next);
    try { localStorage.setItem("genie-hands-free", next ? "1" : "0"); } catch { /* ignore */ }
  };

  const interviewConfig = {
    kind: "resume",
    role,
    type: interviewType,
    experience,
    difficulty: difficulty === "Adaptive" ? "Medium" : difficulty,
    level: initialLevel?.id || "",
    company: "",
    duration,
    questions,
    language,
    explanationLanguage,
    mode,
  };

  // Upload + analyze the resume and autofill the form. Runs automatically
  // on file select and can be retried from the submit button.
  const runAnalysis = async (file) => {
    const seq = ++analyzeSeq.current;
    setAnalyzing(true);
    setPrepared(false);
    setAnalysis(null);
    setResumeError("");
    try {
      const formData = new FormData();
      formData.append("resume", file);
      formData.append("linkedin", linkedin.trim());
      formData.append("github", github.trim());
      formData.append("portfolio", portfolio.trim());
      formData.append("additionalInfo", additionalInfo.trim());
      formData.append("jobDescription", jobDescription.trim());

      const result = await onSubmit(formData);
      if (seq !== analyzeSeq.current) return; // a newer upload superseded this one

      // Autofill from the extracted resume profile — only empty fields are
      // filled, and only http(s) URLs are accepted (never invented ones).
      const profile = result?.profile;
      if (profile && typeof profile === "object") {
        const fillLink = (setter, value) => {
          if (typeof value === "string" && /^https?:\/\//i.test(value.trim())) {
            setter((current) => (current.trim() ? current : value.trim()));
          }
        };
        fillLink(setLinkedin, profile.linkedin);
        fillLink(setGithub, profile.github);
        fillLink(setPortfolio, profile.portfolio);
        // Auto-fill Additional Information with a formatted profile summary —
        // only when the user hasn't typed anything themselves.
        const summary = buildProfileSummary(profile);
        if (summary) {
          setAdditionalInfo((current) => {
            if (current.trim()) return current;
            try {
              const links = JSON.parse(localStorage.getItem("genie-resume-links") || "null");
              if (links && typeof links === "object") {
                localStorage.setItem("genie-resume-links", JSON.stringify({ ...links, additionalInfo: summary }));
              }
            } catch { /* ignore */ }
            return summary;
          });
        }
        if (typeof profile.suggestedRole === "string" && interviewRoleOptions.includes(profile.suggestedRole)) {
          setRole(profile.suggestedRole);
        }
        // Suggest interview settings from the resume — only applied while the
        // field still holds its default, so manual choices are never overwritten.
        if (["Fresher", "Junior", "Mid-level", "Senior"].includes(profile.suggestedExperience)) {
          setExperience((current) => (current === "Fresher" ? profile.suggestedExperience : current));
        }
        if (typeOptions.includes(profile.suggestedType)) {
          setInterviewType((current) => (current === "Technical" ? profile.suggestedType : current));
        }
        if (["Easy", "Medium", "Hard"].includes(profile.suggestedDifficulty)) {
          setDifficulty((current) => (current === "Adaptive" ? profile.suggestedDifficulty : current));
        }
        if (typeof profile.jobDescription === "string" && profile.jobDescription.trim()) {
          setJobDescription((current) => (current.trim() ? current : profile.jobDescription.trim()));
        }
        setAnalysis({ fileName: result.fileName, profile, resume: result.resume });
      } else {
        // Structured profile unavailable (older backend or extraction miss) —
        // still confirm the upload succeeded and show detected topics.
        setAnalysis(result?.topics?.length
          ? { fileName: result.fileName, profile: {}, topics: result.topics, resume: result.resume }
          : { fileName: result?.fileName || file.name, profile: {}, resume: result?.resume });
      }
      setPrepared(true);
    } catch (error) {
      if (seq === analyzeSeq.current) {
        setResumeError(error?.message || "Resume analysis failed. Please try again.");
      }
    } finally {
      if (seq === analyzeSeq.current) setAnalyzing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!resumeFile) {
      setResumeError("Required - Please upload your resume in PDF format");
      return;
    }
    if (analyzing) return;

    // Resume not analyzed yet (e.g. auto-analysis failed) — analyze first.
    if (!prepared) {
      await runAnalysis(resumeFile);
      return;
    }

    // Prepared — pre-generate the basic interview question bank, then launch the
    // interview in place on the same page (no route navigation).
    setGeneratingQuestions(true);
    try {
      localStorage.setItem("genie-interview-setup", JSON.stringify(interviewConfig));
      // Generate the fixed list of main questions now so the live interview
      // asks exactly these, one at a time, with AI follow-ups in between.
      // If generation fails the interview still runs with dynamic questions.
      try {
        const bankResponse = await apiFetch("/api/interview-questions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            role,
            resume: String(analysis?.resume || buildProfileSummary(analysis?.profile) || "").slice(0, 8000),
            config: interviewConfig,
          }),
        });
        const bankResult = await bankResponse.json().catch(() => null);
        if (bankResponse.ok && Array.isArray(bankResult?.questions) && bankResult.questions.length) {
          localStorage.setItem("genie-interview-questions", JSON.stringify({
            sessionId: `${Date.now()}`,
            questions: bankResult.questions.slice(0, interviewConfig.questions),
            index: 0,
          }));
        } else {
          console.warn("Question bank generation returned no questions; interview will ask dynamically.", bankResult?.error);
        }
      } catch (bankError) {
        console.warn("Question bank generation failed; interview will ask questions dynamically.", bankError);
      }
      localStorage.setItem("genie-interview-autostart", "1");
    } catch {
      // Storage unavailable — LiveInterview falls back to defaults.
    } finally {
      setGeneratingQuestions(false);
    }
    setSessionNonce((n) => n + 1);
    setInterviewEnded(false);
    setInterviewActive(true);
  };

  // Mean of all numeric leaf scores inside evaluation.scores — used for the
  // overall figure stored on the history entry.
  const overallFromEvaluations = (evaluations) => {
    const values = [];
    const walk = (node) => {
      if (typeof node === "number" && Number.isFinite(node)) values.push(node);
      else if (node && typeof node === "object") Object.values(node).forEach(walk);
    };
    evaluations.forEach((turn) => walk(turn.evaluation?.scores));
    return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
  };

  const handleInterviewComplete = (turns, meta = {}) => {
    const evaluations = (turns || []).filter((turn) => turn.evaluation);
    const transcript = (turns || [])
      .filter((turn) => turn.text)
      .map((turn) => ({
        speaker: turn.speaker === "candidate" ? "candidate" : "interviewer",
        text: String(turn.text).slice(0, 2000),
        at: Number.isFinite(turn.at) ? turn.at : null,
        evaluation: turn.evaluation || null,
      }));
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toISOString(),
      role,
      company: "",
      hintsUsed: meta.hintsUsed ?? 0,
      kind: "resume",
      type: interviewConfig.type,
      mode: interviewConfig.mode,
      language: interviewConfig.language,
      durationSeconds: Number.isFinite(meta.elapsedSeconds) ? meta.elapsedSeconds : null,
      questions: evaluations.length,
      overall: overallFromEvaluations(evaluations),
      transcript,
    };
    saveInterviewHistory([entry, ...loadInterviewHistory()]);
    setInterviewEnded(true);
  };

  return (
    <div className="prep-page genieview-style">
      <aside className="prep-sidebar genieview-style">
        <div className="prep-brand">
          <span className="prep-brand-logo">◉</span>
          <strong>Genieview</strong>
        </div>
        <nav className="prep-sidebar-nav genieview-style">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`prep-nav-item genieview-style${item.active ? " active" : ""}`}
              onClick={() => !item.active && onNavigate?.(item.target || "workspace")}
            >
              <strong>{item.label}</strong>
              <span>{item.note}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="prep-main genieview-style">
        {interviewActive ? (
          <div className="prep-interview-pane">
            <div className="prep-interview-toolbar">
              <button type="button" className="secondary-button" onClick={() => setInterviewActive(false)}>
                ← Back to Interview Preparation
              </button>
              <span className="prep-interview-meta">
                {role} · {duration} min · {questions} questions · {mode === "text" ? "Text" : mode === "video" ? "Video" : "Audio"}
              </span>
            </div>
            {interviewEnded && (
              <div className="prep-interview-done panel" role="status">
                <strong>Interview completed.</strong>
                <p>Your questions, answers, and Genie feedback were saved to your history.</p>
                <div className="prep-interview-done-actions">
                  <button type="button" className="primary-button" onClick={() => onNavigate?.("qa")}>Review Q&amp;A</button>
                  <button type="button" className="secondary-button" onClick={() => onNavigate?.("feedback")}>Give Feedback</button>
                </div>
              </div>
            )}
            <InterviewErrorBoundary>
              <LiveInterview
                key={sessionNonce}
                role={role}
                onRoleChange={(value) => setRole(value)}
                onInterviewComplete={handleInterviewComplete}
                minimal
              />
            </InterviewErrorBoundary>
          </div>
        ) : analyzing ? (
          <div className="prep-launch-status panel" role="status" aria-live="polite">
            <div className="prep-launch-spinner" aria-hidden="true" />
            <strong>Analyzing your resume…</strong>
            <p className="att-note">Extracting skills, projects, education, experience and professional links.</p>
          </div>
        ) : (
        <>
            <header className="preparation-header genieview-style">
              <span className="section-kicker">INTERVIEW PREPARATION</span>
              <h1>Interview Preparation</h1>
              <p>Upload your resume and provide additional information to prepare for your interview.</p>
              {initialLevel && (
                <p className="preparation-level-badge" role="status">
                  Selected interview level: Level {initialLevel.id.slice(1)} — {initialLevel.name} ({initialLevel.id})
                </p>
              )}
            </header>

            {analysis && (
              <section className="resume-analysis" aria-label="Resume analysis result">
                <div className="resume-analysis-head">
                  <span className="resume-analysis-check" aria-hidden="true">✓</span>
                  <div>
                    <strong>Resume Successfully Analyzed</strong>
                    <small>{analysis.fileName}{analysis.profile.name ? ` · ${analysis.profile.name}` : ""}</small>
                  </div>
                </div>
                <div className="resume-analysis-grid">
                  {(analysis.profile.email || analysis.profile.phone || analysis.profile.location) && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Contact</span>
                      <p>{[analysis.profile.email, analysis.profile.phone, analysis.profile.location].filter(Boolean).join(" · ")}</p>
                    </div>
                  )}
                  {analysis.profile.suggestedRole && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Suggested job role</span>
                      <p><strong>{analysis.profile.suggestedRole}</strong> — editable below</p>
                    </div>
                  )}
                  {(analysis.profile.suggestedExperience || analysis.profile.suggestedType || analysis.profile.suggestedDifficulty) && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Suggested interview settings</span>
                      <p>{[analysis.profile.suggestedExperience, analysis.profile.suggestedType, analysis.profile.suggestedDifficulty].filter(Boolean).join(" · ")} — editable below</p>
                    </div>
                  )}
                  {analysis.profile.title && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Professional title</span>
                      <p>{analysis.profile.title}</p>
                    </div>
                  )}
                  {Array.isArray(analysis.profile.skills) && analysis.profile.skills.length > 0 && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Skills ({analysis.profile.skills.length})</span>
                      <div className="resume-analysis-chips">
                        {analysis.profile.skills.slice(0, 14).map((skill) => <span key={skill} className="resume-analysis-chip">{skill}</span>)}
                      </div>
                    </div>
                  )}
                  {Array.isArray(analysis.profile.projects) && analysis.profile.projects.length > 0 && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Projects ({analysis.profile.projects.length})</span>
                      <ul className="resume-analysis-projects">
                        {analysis.profile.projects.slice(0, 5).map((project, index) => (
                          <li key={`${project.title}-${index}`}>
                            <strong>{project.title}</strong>
                            {project.technologies?.length > 0 && <small>{project.technologies.join(", ")}</small>}
                            {project.description && <p>{project.description}</p>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(Array.isArray(analysis.profile.experience) && analysis.profile.experience.length > 0) || (Array.isArray(analysis.profile.internships) && analysis.profile.internships.length > 0) ? (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Experience &amp; internships</span>
                      <ul className="resume-analysis-projects">
                        {[...(analysis.profile.experience || []), ...(analysis.profile.internships || [])].slice(0, 5).map((item, index) => (
                          <li key={`${item.company}-${index}`}>
                            <strong>{[item.role, item.company].filter(Boolean).join(" — ") || "Role"}</strong>
                            {item.duration && <small>{item.duration}</small>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {analysis.profile.education && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Education</span>
                      <p>{analysis.profile.education}</p>
                    </div>
                  )}
                  {!Object.keys(analysis.profile).length && Array.isArray(analysis.topics) && analysis.topics.length > 0 && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Detected interview topics</span>
                      <div className="resume-analysis-chips">
                        {analysis.topics.slice(0, 10).map((topic) => <span key={topic} className="resume-analysis-chip">{topic}</span>)}
                      </div>
                    </div>
                  )}
                  {(analysis.profile.linkedin || analysis.profile.github || analysis.profile.portfolio) && (
                    <div className="resume-analysis-block">
                      <span className="resume-analysis-label">Professional links found</span>
                      <p className="resume-analysis-links">
                        {analysis.profile.linkedin && <a href={analysis.profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
                        {analysis.profile.github && <a href={analysis.profile.github} target="_blank" rel="noreferrer">GitHub</a>}
                        {analysis.profile.portfolio && <a href={analysis.profile.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}
                        <small> — autofilled into the links below; edit if needed</small>
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            <form className="preparation-form" onSubmit={handleSubmit}>
              <section className="preparation-section genieview-style">
                <label className="preparation-label genieview-style">Resume</label>
                <div className="preparation-upload">
                  <input
                    id="resume-upload"
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    onChange={handleResumeUpload}
                    className="sr-only"
                  />
                  <label htmlFor="resume-upload" className={`upload-button genieview-style${resumeFile ? " has-file" : ""}`}>
                    <span className="upload-icon">📄</span>
                    {resumeFile ? `✓ ${resumeFile.name}` : "Upload Resume (PDF, DOCX, TXT)"}
                  </label>
                  <p className="preparation-error genieview-style" role="alert">{resumeError || "* Required - Please upload your resume (PDF, DOCX, or TXT)"}</p>
                </div>
              </section>

              <section className="preparation-section genieview-style">
                <label className="preparation-label genieview-style">Interview Settings</label>
                <div className="prep-settings-grid">
                  <label className="prep-setting-field">
                    <span>Job Role</span>
                    <select value={role} onChange={(event) => setRole(event.target.value)}>
                      {interviewRoleOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="prep-setting-field">
                    <span>Experience Level</span>
                    <select value={experience} onChange={(event) => setExperience(event.target.value)}>
                      {experienceOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="prep-setting-field">
                    <span>Interview Type</span>
                    <select value={interviewType} onChange={(event) => setInterviewType(event.target.value)}>
                      {typeOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="prep-setting-field">
                    <span>Difficulty</span>
                    <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} disabled={Boolean(initialLevel)}>
                      {difficultyOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                    {initialLevel && <small className="prep-level-setting-note">Set by your selected interview level.</small>}
                  </label>
                  <label className="prep-setting-field">
                    <span>Duration</span>
                    <select value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
                      {durationOptions.map((item) => <option key={item} value={item}>{item} min</option>)}
                    </select>
                  </label>
                  <label className="prep-setting-field">
                    <span>Questions</span>
                    <select value={questions} onChange={(event) => setQuestions(Number(event.target.value))}>
                      {questionOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="prep-setting-field">
                    <span>Language</span>
                    <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                      {languageOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
                    </select>
                  </label>
                </div>
              </section>

              <details className="prep-optional">
                <summary>Optional details — links, job description &amp; extra settings</summary>
                <div className="prep-optional-body">
                  <div className="prep-settings-grid">
                    <label className="prep-setting-field">
                      <span>Explanations in</span>
                      <select value={explanationLanguage} onChange={(event) => setExplanationLanguage(event.target.value)}>
                        {explanationOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
                      </select>
                    </label>
                    <label className="prep-setting-field">
                      <span>Mode</span>
                      <select value={mode} onChange={(event) => setMode(event.target.value)}>
                        {modeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="prep-toggle-row">
                    <button type="button" className={`voice-output-toggle${voiceOn ? " enabled" : ""}`} onClick={toggleVoice} aria-pressed={voiceOn}>
                      {voiceOn ? "◖)) Voice on" : "Voice off"}
                    </button>
                    <button type="button" className={`voice-output-toggle${handsFree ? " enabled" : ""}`} onClick={toggleHandsFree} aria-pressed={handsFree} title="Automatically listen for your answers after each question">
                      {handsFree ? "◉ Hands-free on" : "Hands-free off"}
                    </button>
                  </div>

                  <section className="preparation-section genieview-style">
                    <label className="preparation-label genieview-style">Professional Links</label>
                    <div className="preparation-links">
                      <div className="preparation-input genieview-style">
                        <span className="input-icon">💼</span>
                        <input
                          type="url"
                          placeholder="LinkedIn URL (Optional)"
                          value={linkedin}
                          onChange={(event) => setLinkedin(event.target.value)}
                        />
                      </div>
                      <div className="preparation-input genieview-style">
                        <span className="input-icon">{`{ }`}</span>
                        <input
                          type="url"
                          placeholder="GitHub URL (Optional)"
                          value={github}
                          onChange={(event) => setGithub(event.target.value)}
                        />
                      </div>
                      <div className="preparation-input genieview-style">
                        <span className="input-icon">📂</span>
                        <input
                          type="url"
                          placeholder="Portfolio URL (Optional)"
                          value={portfolio}
                          onChange={(event) => setPortfolio(event.target.value)}
                        />
                      </div>
                    </div>
                  </section>

                  <section className="preparation-section genieview-style">
                    <label className="preparation-label genieview-style">Additional Information</label>
                    <div className="preparation-textarea-wrap">
                      <span className="textarea-icon">ℹ</span>
                      <textarea
                        className="preparation-textarea genieview-style"
                        placeholder="Tell us more about yourself, your projects, achievements,…"
                        value={additionalInfo}
                        onChange={(event) => setAdditionalInfo(event.target.value)}
                        rows="4"
                      />
                    </div>
                  </section>

                  <section className="preparation-section genieview-style">
                    <label className="preparation-label genieview-style">Job Description</label>
                    <div className="preparation-textarea-wrap">
                      <span className="textarea-icon">📄</span>
                      <textarea
                        className="preparation-textarea genieview-style"
                        placeholder="Paste the job description here"
                        value={jobDescription}
                        onChange={(event) => setJobDescription(event.target.value)}
                        rows="4"
                      />
                    </div>
                  </section>
                </div>
              </details>

              <div className="preparation-actions genieview-style">
                <button type="submit" className="primary-button" disabled={analyzing || generatingQuestions || !resumeFile}>
                  {analyzing ? "Analyzing resume…" : generatingQuestions ? "Preparing your questions…" : prepared ? "Start AI Interview →" : "Submit & Start Interview"}
                </button>
                {prepared && <p className="prep-prepared-hint">Review the extracted details above, adjust anything needed, then start your interview.</p>}
              </div>
            </form>
        </>
        )}
      </main>
    </div>
  );
}
