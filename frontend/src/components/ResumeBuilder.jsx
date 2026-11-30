import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api.js";
import dbApi from "../dbApi.js";
import ResumeForm from "./resume-builder/ResumeForm.jsx";
import ResumePreview from "./resume-builder/ResumePreview.jsx";
import AtsOptimizer from "./resume-builder/AtsOptimizer.jsx";
import { downloadResumePdf } from "./resume-builder/printResume.js";
import {
  RESUME_SECTIONS,
  SKILL_CATEGORIES,
  createEmptyResume,
  createResumeMeta,
  normalizeResumeData,
  normalizeResumeMeta,
  uid,
} from "./resume-builder/resumeData.js";
import "./resume-builder/ResumeBuilder.css";

const USER_ID = "default-user";
const STORAGE_KEY = "genie-resume-builder-resumes";

function readLocalResumes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeResumeMeta).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeLocalResumes(resumes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(resumes));
  } catch (error) {
    console.error("Could not save resumes locally.", error);
  }
}

async function callAssist(payload) {
  const response = await apiFetch("/api/resume/assist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body?.error || "The AI request failed. Please try again.");
  }
  return body;
}

export default function ResumeBuilder() {
  const [resumes, setResumes] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [section, setSection] = useState("template");
  const [aiBusy, setAiBusy] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [atsOpen, setAtsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  const [banner, setBanner] = useState(null); // {type, text}

  const current = useMemo(
    () => resumes.find((r) => r.resumeId === currentId) || null,
    [resumes, currentId]
  );
  const data = current?.data || createEmptyResume();
  const template = current?.template || "modern";

  // Load saved resumes on mount — DynamoDB first, localStorage fallback.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await dbApi.getAllResumes(USER_ID);
        if (cancelled) return;
        const items = result?.success && Array.isArray(result.items) ? result.items : [];
        const loaded = items.map(normalizeResumeMeta).filter(Boolean);
        if (loaded.length) {
          setResumes(loaded);
          setCurrentId(loaded[0].resumeId);
          return;
        }
      } catch (error) {
        console.error("Could not load resumes from database.", error);
      }
      if (cancelled) return;
      const local = readLocalResumes();
      if (local.length) {
        setResumes(local);
        setCurrentId(local[0].resumeId);
        return;
      }
      // First visit — seed a sample resume.
      const seed = createResumeMeta(createEmptyResume(), "My Resume");
      seed.data.contact.fullName = "nomeswari.vaka";
      setResumes([seed]);
      setCurrentId(seed.resumeId);
      writeLocalResumes([seed]);
    })();
    return () => { cancelled = true; };
  }, []);

  const patchData = useCallback((patch) => {
    setResumes((list) =>
      list.map((r) =>
        r.resumeId === currentId
          ? { ...r, data: { ...r.data, ...patch }, updatedAt: new Date().toISOString() }
          : r
      )
    );
    setSaveState("idle");
  }, [currentId]);

  const patchMeta = useCallback((patch) => {
    setResumes((list) =>
      list.map((r) => (r.resumeId === currentId ? { ...r, ...patch, updatedAt: new Date().toISOString() } : r))
    );
    setSaveState("idle");
  }, [currentId]);

  const saveResume = useCallback(async () => {
    if (!current) return;
    setSaveState("saving");
    const payload = { title: current.title, template: current.template, data: current.data };
    try {
      const result = await dbApi.saveResume(USER_ID, current.resumeId, payload);
      const all = resumes.map((r) =>
        r.resumeId === current.resumeId ? { ...r, ...payload, updatedAt: new Date().toISOString() } : r
      );
      writeLocalResumes(all);
      if (result?.success === false) {
        setSaveState("error");
        setBanner({ type: "error", text: "Saved locally — database unavailable." });
      } else {
        setSaveState("saved");
        setBanner({ type: "success", text: "Resume saved." });
      }
    } catch (error) {
      setSaveState("error");
      setBanner({ type: "error", text: "Could not reach the server — resume kept locally." });
    }
  }, [current, resumes]);

  const newResume = useCallback(() => {
    const meta = createResumeMeta(createEmptyResume(), `Resume ${resumes.length + 1}`);
    setResumes((list) => [meta, ...list]);
    setCurrentId(meta.resumeId);
    setSection("template");
    setBanner(null);
  }, [resumes.length]);

  const deleteResume = useCallback(async (resumeId) => {
    setResumes((list) => {
      const next = list.filter((r) => r.resumeId !== resumeId);
      writeLocalResumes(next);
      return next;
    });
    if (currentId === resumeId) {
      const remaining = resumes.filter((r) => r.resumeId !== resumeId);
      setCurrentId(remaining[0]?.resumeId || null);
    }
    try {
      await dbApi.deleteResume(USER_ID, resumeId);
    } catch {
      // localStorage already updated; DB delete is best-effort
    }
  }, [currentId, resumes]);

  const runAi = useCallback(async (key, fn) => {
    setAiBusy(key);
    try {
      return await fn();
    } finally {
      setAiBusy(null);
    }
  }, []);

  const handleGenerateSummary = useCallback((role) =>
    runAi("summary", async () => {
      const body = await callAssist({ action: "summary", resume: data, targetRole: role });
      const text = typeof body.result === "string" ? body.result.trim() : "";
      if (!text) throw new Error("The AI did not return a summary. Please try again.");
      return text;
    }), [runAi, data]);

  const handleSuggestSkills = useCallback((role) =>
    runAi("skills", async () => {
      const body = await callAssist({ action: "skills", resume: data, targetRole: role });
      const categories = body.result?.categories;
      if (!Array.isArray(categories)) throw new Error("The AI did not return skill suggestions. Please try again.");
      return categories;
    }), [runAi, data]);

  const handleImproveExperience = useCallback(() =>
    runAi("experience", async () => {
      const body = await callAssist({ action: "improve-experience", resume: data });
      const entries = body.result?.entries;
      if (!Array.isArray(entries)) throw new Error("The AI did not return improvements. Please try again.");
      return entries;
    }), [runAi, data]);

  const handleAtsAnalyze = useCallback((jd) =>
    runAi("ats", async () => {
      const body = await callAssist({ action: "ats-analysis", resume: data, jobDescription: jd });
      return body;
    }), [runAi, data]);

  const handleApplySkillSuggestions = useCallback((suggestions) => {
    const existing = new Set(data.skills.map((s) => s.name.trim().toLowerCase()));
    const additions = [];
    for (const name of suggestions || []) {
      const clean = String(name).trim();
      if (clean && !existing.has(clean.toLowerCase())) {
        existing.add(clean.toLowerCase());
        additions.push({ id: uid(), category: "Technical Skills", name: clean });
      }
    }
    if (additions.length) patchData({ skills: [...data.skills, ...additions] });
    return additions.length;
  }, [data.skills, patchData]);

  const handleUploadResume = useCallback(async (file) => {
    setUploading(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("resume", file);
      const response = await apiFetch("/api/extract-resume", { method: "POST", body: formData });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.error || "The resume could not be analyzed.");
      const profile = body.profile;
      if (!profile || typeof profile !== "object") {
        throw new Error("The resume was read, but no structured details were extracted. Fill the form manually.");
      }

      const patch = { contact: { ...data.contact } };
      for (const key of ["fullName", "email", "phone", "location", "linkedin", "github", "portfolio"]) {
        const apiKey = key === "fullName" ? "name" : key;
        if (typeof profile[apiKey] === "string" && profile[apiKey].trim()) {
          patch.contact[key] = profile[apiKey].trim();
        }
      }
      // Profile uses "title"; contact has both title and fullName.
      if (typeof profile.title === "string" && profile.title.trim() && !patch.contact.title) {
        patch.contact.title = profile.title.trim();
      }
      if (typeof profile.summary === "string" && profile.summary.trim()) {
        patch.summary = profile.summary.trim();
      }
      if (Array.isArray(profile.skills) && profile.skills.length) {
        patch.skills = profile.skills
          .filter((s) => typeof s === "string" && s.trim())
          .map((s) => ({ id: uid(), category: "Technical Skills", name: s.trim() }));
      }
      if (Array.isArray(profile.experience) && profile.experience.length) {
        patch.experience = profile.experience.map((e) => ({
          id: uid(),
          company: e?.company || "",
          role: e?.role || "",
          duration: e?.duration || "",
          responsibilities: e?.description || "",
          achievements: "",
        }));
      }
      // Education & certifications arrive as raw strings — structure them with AI.
      const rawEducation = typeof profile.education === "string" ? profile.education.trim() : "";
      const rawCerts = typeof profile.certifications === "string" ? profile.certifications.trim() : "";
      if (rawEducation || rawCerts) {
        try {
          const structured = await callAssist({
            action: "structure-sections",
            resume: {
              education: rawEducation ? [{ college: rawEducation }] : [],
              certifications: rawCerts ? [{ name: rawCerts }] : [],
            },
          });
          const parsed = structured.result || {};
          if (Array.isArray(parsed.education) && parsed.education.length) {
            patch.education = parsed.education.map((e) => ({
              id: uid(),
              college: e?.college || "",
              degree: e?.degree || "",
              department: e?.department || "",
              year: e?.year || "",
              cgpa: e?.cgpa || "",
            }));
          }
          if (Array.isArray(parsed.certifications) && parsed.certifications.length) {
            patch.certifications = parsed.certifications.map((c) => ({
              id: uid(),
              name: c?.name || "",
              issuer: c?.issuer || "",
              date: c?.date || "",
              url: c?.url || "",
            }));
          }
        } catch (error) {
          console.warn("Could not structure uploaded education/certifications.", error);
          if (rawEducation && !patch.education?.length) {
            patch.education = [{ id: uid(), college: rawEducation, degree: "", department: "", year: "", cgpa: "" }];
          }
        }
      }
      patchData(patch);
      setSection("contact");
      setBanner({ type: "success", text: `Imported details from ${body.fileName || "your resume"}. Review and edit below.` });
    } catch (error) {
      setBanner({ type: "error", text: error?.message || "The resume upload failed. Please try again." });
    } finally {
      setUploading(false);
    }
  }, [data.contact, patchData]);

  const handleDownload = useCallback(() => {
    try {
      const safeName = (data.contact?.fullName || "resume").replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "resume";
      downloadResumePdf(data, template, `${safeName}-resume.pdf`);
    } catch (error) {
      setBanner({ type: "error", text: error?.message || "Could not open the print window." });
    }
  }, [data, template]);

  const handleAiError = useCallback((error) => {
    setBanner({ type: "error", text: error?.message || "The AI request failed. Please try again." });
  }, []);

  // Wrap AI handlers so failures surface as banners instead of unhandled rejections.
  const safeGenerateSummary = useCallback(async (role) => {
    try {
      return await handleGenerateSummary(role);
    } catch (error) {
      handleAiError(error);
      return null;
    }
  }, [handleGenerateSummary, handleAiError]);

  const safeSuggestSkills = useCallback(async (role) => {
    try {
      return await handleSuggestSkills(role);
    } catch (error) {
      handleAiError(error);
      return [];
    }
  }, [handleSuggestSkills, handleAiError]);

  const safeImproveExperience = useCallback(async () => {
    try {
      return await handleImproveExperience();
    } catch (error) {
      handleAiError(error);
      return null;
    }
  }, [handleImproveExperience, handleAiError]);

  if (!current) {
    return <div className="rb-loading">Loading resume builder…</div>;
  }

  return (
    <div className="resume-builder">
      <header className="rb-header">
        <div>
          <span className="section-kicker">RESUME BUILDER</span>
          <h1>Build Your Resume</h1>
          <p>Choose a template and fill in your details.</p>
        </div>
        <div className="rb-header-actions">
          <select
            className="rb-input rb-select rb-resume-picker"
            value={currentId}
            onChange={(e) => setCurrentId(e.target.value)}
            aria-label="Select resume"
          >
            {resumes.map((r) => <option key={r.resumeId} value={r.resumeId}>{r.title}</option>)}
          </select>
          <input
            className="rb-input rb-title-input"
            value={current.title}
            onChange={(e) => patchMeta({ title: e.target.value })}
            aria-label="Resume title"
          />
          <button type="button" className="rb-secondary" onClick={newResume}>+ New</button>
          <button type="button" className="rb-secondary" onClick={() => deleteResume(currentId)} disabled={resumes.length <= 1}>Delete</button>
          <button type="button" className="rb-primary" onClick={saveResume} disabled={saveState === "saving"}>
            {saveState === "saving" ? "Saving…" : "Save Resume"}
          </button>
        </div>
      </header>

      {banner && (
        <div className={`rb-banner rb-banner--${banner.type}`} role="status">
          {banner.text}
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss">×</button>
        </div>
      )}
      {saveState === "saved" && !banner && <div className="rb-save-note">All changes saved.</div>}

      <div className="rb-layout">
        <nav className="rb-nav" aria-label="Resume sections">
          {RESUME_SECTIONS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`rb-nav-item ${section === item.id ? "is-active" : ""}`}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="rb-form-panel">
          <ResumeForm
            section={section}
            data={data}
            template={template}
            onPatch={patchData}
            onSelectTemplate={(id) => patchMeta({ template: id })}
            onGenerateSummary={safeGenerateSummary}
            onSuggestSkills={safeSuggestSkills}
            onImproveExperience={safeImproveExperience}
            onOpenAts={() => setAtsOpen(true)}
            onUploadResume={handleUploadResume}
            aiBusy={aiBusy}
            uploading={uploading}
          />
        </div>

        <ResumePreview
          data={data}
          template={template}
          fullscreen={fullscreen}
          onToggleFullscreen={() => setFullscreen((f) => !f)}
          onDownload={handleDownload}
        />
      </div>

      <AtsOptimizer
        open={atsOpen}
        onClose={() => setAtsOpen(false)}
        onAnalyze={async (jd) => {
          try {
            return await handleAtsAnalyze(jd);
          } catch (error) {
            handleAiError(error);
            throw error;
          }
        }}
        onApplySkills={handleApplySkillSuggestions}
        busy={aiBusy === "ats"}
      />
    </div>
  );
}
