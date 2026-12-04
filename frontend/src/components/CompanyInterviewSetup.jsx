import React, { useState } from "react";
import { interviewRoleOptions } from "./LiveInterview.jsx";
import { apiFetch } from "../api.js";
import { saveResumeProfile } from "../resumeProfile.js";

const companies = [
  { name: "Deloitte", domain: "deloitte.com" },
  { name: "Accenture", domain: "accenture.com" },
  { name: "TCS", domain: "tcs.com" },
  { name: "Infosys", domain: "infosys.com" },
  { name: "Wipro", domain: "wipro.com" },
  { name: "HCLTech", domain: "hcltech.com" },
  { name: "Tech Mahindra", domain: "techmahindra.com" },
  { name: "Cognizant", domain: "cognizant.com" },
  { name: "Capgemini", domain: "capgemini.com" },
  { name: "IBM", domain: "ibm.com" },
  { name: "Oracle", domain: "oracle.com" },
  { name: "Google", domain: "google.com" },
  { name: "Microsoft", domain: "microsoft.com" },
  { name: "Amazon", domain: "amazon.com" },
  { name: "Goldman Sachs", domain: "goldmansachs.com" },
];
const experienceOptions = ["Fresher", "Junior", "Mid-level", "Senior"];
const roundOptions = ["Aptitude", "Technical", "HR", "Managerial", "Coding"];
const difficultyOptions = ["Adaptive", "Easy", "Medium", "Hard"];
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

const companyInitial = (name) => name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "CO";

function CompanyLogo({ name, domain }) {
  const [failed, setFailed] = useState(false);
  if (failed || !domain) {
    return <span className="company-logo-fallback" aria-hidden="true">{companyInitial(name)}</span>;
  }
  return (
    <img
      className="company-logo-img"
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=128`}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function CompanyInterviewSetup({ onStart, onBack }) {
  const [company, setCompany] = useState("");
  const [customCompany, setCustomCompany] = useState("");
  const [role, setRole] = useState("Software Developer");
  const [experience, setExperience] = useState("Fresher");
  const [round, setRound] = useState("Technical");
  const [difficulty, setDifficulty] = useState("Adaptive");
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
  const [resumeName, setResumeName] = useState("");
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const resumeInputRef = React.useRef(null);
  const [sampleQuestions, setSampleQuestions] = useState([]);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleError, setSampleError] = useState("");
  const [generated, setGenerated] = useState(false);
  const [generatedKey, setGeneratedKey] = useState("");

  const effectiveCompany = company || customCompany.trim();
  const currentConfigKey = JSON.stringify({
    company: effectiveCompany, role, experience, round, questions,
    difficulty: difficulty === "Adaptive" ? "" : difficulty, language,
  });

  const generateSamples = async () => {
    if (!effectiveCompany) {
      setSampleError("Select or enter a company first.");
      return;
    }
    setSampleBusy(true);
    setSampleError("");
    try {
      // Include the uploaded resume (if any) so questions blend company themes
      // with the candidate's actual skills and projects.
      let resumeText = "";
      try {
        const saved = JSON.parse(localStorage.getItem("genie-interview-resume") || "null");
        if (saved && typeof saved.text === "string") resumeText = saved.text.slice(0, 6000);
      } catch { /* no saved resume */ }
      const response = await apiFetch("/api/company-sample-questions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          company: effectiveCompany,
          role,
          experience,
          round,
          count: questions,
          difficulty: difficulty === "Adaptive" ? "" : difficulty,
          language,
          resume: resumeText,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Could not generate sample questions.");
      setSampleQuestions(Array.isArray(result?.questions) ? result.questions : []);
      setGenerated(true);
      setGeneratedKey(currentConfigKey);
    } catch (error) {
      setSampleQuestions([]);
      setGenerated(false);
      setSampleError(error.message || "Could not generate sample questions.");
    } finally {
      setSampleBusy(false);
    }
  };

  const handleResumeUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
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
      } catch {
        // Storage may be unavailable.
      }
      // Persist the structured profile so the interview uses real
      // skills/projects/experience for question generation.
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

  const removeResume = () => {
    ["genie-interview-resume", "genie-resume-details", "genie-resume-skills", "genie-resume-links"].forEach((key) => {
      try { localStorage.removeItem(key); } catch { /* ignore */ }
    });
    setResumeName("");
    setResumeError("");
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

  const handleStart = () => {
    if (!effectiveCompany) return;
    const config = {
      kind: "company",
      role,
      type: round,
      // Adaptive maps to the Medium baseline — Genie's adaptive engine adjusts difficulty per answer.
      difficulty: difficulty === "Adaptive" ? "Medium" : difficulty,
      experience,
      company: effectiveCompany,
      duration,
      questions,
      language,
      explanationLanguage,
      mode,
    };
    // No fresh resume uploaded for this interview — clear any resume context
    // left behind by a previous session so company questions stay independent.
    if (!resumeName) {
      ["genie-interview-resume", "genie-resume-details", "genie-resume-skills", "genie-resume-links"].forEach((key) => {
        try { localStorage.removeItem(key); } catch { /* ignore */ }
      });
    }
    try {
      localStorage.setItem("genie-interview-setup", JSON.stringify(config));
      // Use the questions generated in this section as the live interview's
      // main question bank — Genie asks them in order with follow-ups between.
      // If none were generated, the interview falls back to dynamic questions.
      if (sampleQuestions.length) {
        const unique = [...new Set(sampleQuestions.map((q) => String(q).trim()).filter(Boolean))];
        if (unique.length) {
          localStorage.setItem("genie-interview-questions", JSON.stringify({
            sessionId: `${Date.now()}`,
            company: effectiveCompany,
            questions: unique.slice(0, questions),
            index: 0,
          }));
        }
      }
      localStorage.setItem("genie-interview-autostart", "1");
    } catch {
      // Storage may be unavailable.
    }
    onStart?.(config);
  };

  const configRows = [
    { label: "Company", value: effectiveCompany || "—" },
    { label: "Job role", value: role },
    { label: "Experience", value: experience },
    { label: "Interview round", value: round },
    { label: "Difficulty", value: difficulty },
    { label: "Duration", value: `${duration} min` },
    { label: "Questions", value: questions },
    { label: "Language", value: languageOptions.find((l) => l.code === language)?.name || language },
    { label: "Mode", value: modeOptions.find((m) => m.value === mode)?.label || mode },
  ];

  return (
    <div className="company-setup">
      <header className="company-setup-header">
        {onBack && <button type="button" className="prep-back" onClick={onBack}>← Back to workspace</button>}
        <span className="section-kicker">COMPANY-SPECIFIC INTERVIEW</span>
        <h1>Company-Based Interview</h1>
        <p>Your practice session is personalized using the selected company, job role, interview round, and experience level.</p>
      </header>

      <section className="company-picker">
        <h2>Select company</h2>
        <div className="company-grid">
          {companies.map((item) => (
            <button
              key={item.name}
              type="button"
              className={`company-card${effectiveCompany === item.name ? " selected" : ""}`}
              onClick={() => { setCompany(item.name); setCustomCompany(""); }}
            >
              <CompanyLogo name={item.name} domain={item.domain} />
              <span className="company-name">{item.name}</span>
            </button>
          ))}
        </div>
        <div className="company-custom">
          <label htmlFor="custom-company">Or enter another company</label>
          <input
            id="custom-company"
            type="text"
            placeholder="Company name"
            value={customCompany}
            onChange={(event) => { setCustomCompany(event.target.value); setCompany(""); }}
          />
        </div>
      </section>

      <section className="company-settings">
        <h2>Next configuration</h2>
        <div className="company-settings-grid">
          <label>
            <span>Job role</span>
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              {interviewRoleOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Experience</span>
            <select value={experience} onChange={(event) => setExperience(event.target.value)}>
              {experienceOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Interview round</span>
            <select value={round} onChange={(event) => setRound(event.target.value)}>
              {roundOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Difficulty</span>
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              {difficultyOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Duration</span>
            <select value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
              {durationOptions.map((item) => <option key={item} value={item}>{item} min</option>)}
            </select>
          </label>
          <label>
            <span>Questions</span>
            <select value={questions} onChange={(event) => setQuestions(Number(event.target.value))}>
              {questionOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Language</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              {languageOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Explanations in</span>
            <select value={explanationLanguage} onChange={(event) => setExplanationLanguage(event.target.value)}>
              {explanationOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Mode</span>
            <select value={mode} onChange={(event) => setMode(event.target.value)}>
              {modeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
        </div>

        <div className="company-resume-row">
          <input
            ref={resumeInputRef}
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="sr-only"
            onChange={handleResumeUpload}
          />
          <button type="button" className="secondary-button" onClick={() => resumeInputRef.current?.click()} disabled={resumeBusy}>
            {resumeBusy ? "Analyzing…" : "⬆ Upload Resume (optional)"}
          </button>
          {resumeName ? (
            <span className="resume-upload-status">
              <strong>{resumeName}</strong> — Genie will ask about your resume
              <button type="button" onClick={removeResume}>Remove</button>
            </span>
          ) : (
            <span className="company-resume-hint">PDF, DOCX, or TXT — personalize questions with your resume</span>
          )}
          {resumeError && <p className="preparation-error" role="alert">{resumeError}</p>}
        </div>

        <div className="company-toggle-row">
          <button type="button" className={`voice-output-toggle${voiceOn ? " enabled" : ""}`} onClick={toggleVoice} aria-pressed={voiceOn}>
            {voiceOn ? "◖)) Voice on" : "Voice off"}
          </button>
          <button type="button" className={`voice-output-toggle${handsFree ? " enabled" : ""}`} onClick={toggleHandsFree} aria-pressed={handsFree} title="Automatically listen for your answers after each question">
            {handsFree ? "◉ Hands-free on" : "Hands-free off"}
          </button>
        </div>

        <dl className="company-config-summary">
          {configRows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="company-samples">
        <div className="company-samples-head">
          <h2>{generated ? "Generated interview questions" : "Sample questions"}</h2>
          <button type="button" className="secondary-button" onClick={generateSamples} disabled={sampleBusy || !effectiveCompany}>
            {sampleBusy ? "Generating…" : generated ? "↻ Regenerate" : "Generate sample questions"}
          </button>
        </div>
        {sampleError && <p className="preparation-error" role="alert">{sampleError}</p>}
        {generated && sampleQuestions.length > 0 && (
          <p className="company-sample-context">
            {effectiveCompany} · {role} · {experience} · {round} round · {difficulty} difficulty · {sampleQuestions.length} question{sampleQuestions.length === 1 ? "" : "s"}
            {resumeName ? " · resume-aware" : ""}
          </p>
        )}
        {sampleQuestions.length > 0 && (
          <ol className="company-sample-list">
            {sampleQuestions.map((question, index) => <li key={index}>{question}</li>)}
          </ol>
        )}
        {generated && generatedKey !== currentConfigKey && (
          <p className="company-sample-note">Settings changed — regenerate to match the updated configuration.</p>
        )}
        {generated && sampleQuestions.length > 0 && (
          <p className="company-sample-note">Company-oriented practice questions — inspired by typical {effectiveCompany} interviews, not verified actual questions.</p>
        )}
      </section>

      <div className="company-setup-actions">
        <button type="button" className="primary-button" onClick={handleStart} disabled={!effectiveCompany}>
          Start Company Interview →
        </button>
      </div>
    </div>
  );
}
