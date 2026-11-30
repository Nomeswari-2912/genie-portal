import React, { useRef, useState } from "react";
import { SKILL_CATEGORIES, TEMPLATES } from "./resumeData.js";

function Field({ label, hint, children }) {
  return (
    <label className="rb-field">
      <span className="rb-field-label">{label}</span>
      {children}
      {hint && <span className="rb-field-hint">{hint}</span>}
    </label>
  );
}

function TextInput(props) {
  return <input type="text" className="rb-input" {...props} />;
}

function TextArea(props) {
  return <textarea className="rb-input rb-textarea" rows={props.rows || 4} {...props} />;
}

function SectionCard({ title, description, children, actions }) {
  return (
    <section className="rb-form-card">
      <header className="rb-form-card-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </header>
      <div className="rb-form-card-body">{children}</div>
    </section>
  );
}

function TemplateSection({ template, onSelectTemplate, onOpenAts, onUploadResume, uploading }) {
  const fileRef = useRef(null);
  return (
    <>
      <SectionCard title="Choose a template" description="Pick a design — the preview updates instantly.">
        <div className="rb-template-grid">
          {TEMPLATES.map((tpl) => (
            <button
              type="button"
              key={tpl.id}
              className={`rb-template-card ${template === tpl.id ? "is-selected" : ""}`}
              onClick={() => onSelectTemplate(tpl.id)}
            >
              <span className={`rb-template-thumb rb-thumb-${tpl.id}`} aria-hidden="true">
                <span className="rb-thumb-name">Aa</span>
                <span className="rb-thumb-lines"><i /><i /><i /></span>
              </span>
              <span className="rb-template-name">{tpl.label}</span>
              <span className="rb-template-desc">{tpl.description}</span>
              {template === tpl.id && <span className="rb-template-check">✓</span>}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Beat the ATS"
        description="AI-tailor your resume to match any job description instantly."
      >
        <button type="button" className="rb-primary" onClick={onOpenAts}>
          ✦ Optimize with AI
        </button>
      </SectionCard>

      <SectionCard
        title="Already have a resume?"
        description="Skip manual typing. Upload your PDF/DOCX and tailor it to your target job with AI."
      >
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="rb-file-input"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUploadResume(file);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          className="rb-secondary"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? "Analyzing resume…" : "⬆ Try AI Tailor"}
        </button>
        <p className="rb-field-hint">PDF, DOCX or TXT up to 5 MB. Extracted details fill the form for you to review.</p>
      </SectionCard>
    </>
  );
}

function ContactSection({ contact, onPatch }) {
  const set = (key) => (event) => onPatch({ contact: { ...contact, [key]: event.target.value } });
  return (
    <SectionCard title="Contact Information" description="How recruiters reach you. The name appears at the top of your resume.">
      <div className="rb-field-grid">
        <Field label="Full Name"><TextInput value={contact.fullName} onChange={set("fullName")} placeholder="nomeswari.vaka" /></Field>
        <Field label="Professional Title" hint="Optional — e.g. Aspiring Software Developer"><TextInput value={contact.title} onChange={set("title")} placeholder="Job title or headline" /></Field>
        <Field label="Email Address"><TextInput type="email" value={contact.email} onChange={set("email")} placeholder="you@example.com" /></Field>
        <Field label="Phone Number"><TextInput value={contact.phone} onChange={set("phone")} placeholder="+91 …" /></Field>
        <Field label="Location"><TextInput value={contact.location} onChange={set("location")} placeholder="City, Country" /></Field>
        <Field label="LinkedIn Profile"><TextInput value={contact.linkedin} onChange={set("linkedin")} placeholder="https://linkedin.com/in/…" /></Field>
        <Field label="GitHub Profile"><TextInput value={contact.github} onChange={set("github")} placeholder="https://github.com/…" /></Field>
        <Field label="Portfolio Website"><TextInput value={contact.portfolio} onChange={set("portfolio")} placeholder="https://…" /></Field>
      </div>
    </SectionCard>
  );
}

function SummarySection({ summary, targetRole, onPatch, onGenerateSummary, aiBusy }) {
  const [role, setRole] = useState(targetRole || "");
  const busy = aiBusy === "summary";
  return (
    <SectionCard
      title="Professional Summary"
      description="A short pitch that frames your experience for recruiters."
      actions={
        <button
          type="button"
          className="rb-secondary"
          disabled={busy}
          onClick={async () => {
            const result = await onGenerateSummary(role.trim());
            if (result) onPatch({ summary: result });
          }}
        >
          {busy ? "Generating…" : "✦ AI Generate"}
        </button>
      }
    >
      <Field label="Target Role" hint="Optional — helps the AI tailor the summary (e.g. Frontend Developer)">
        <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Full Stack Developer" />
      </Field>
      <Field label="Summary">
        <TextArea
          value={summary}
          rows={6}
          onChange={(e) => onPatch({ summary: e.target.value })}
          placeholder="Write or generate a professional summary…"
        />
      </Field>
    </SectionCard>
  );
}

function SkillsSection({ skills, onPatch, onSuggestSkills, aiBusy }) {
  const [role, setRole] = useState("");
  const busy = aiBusy === "skills";
  const updateSkill = (id, key, value) =>
    onPatch({ skills: skills.map((s) => (s.id === id ? { ...s, [key]: value } : s)) });
  const removeSkill = (id) => onPatch({ skills: skills.filter((s) => s.id !== id) });
  const addSkill = () => onPatch({ skills: [...skills, { id: crypto.randomUUID?.() || `${Date.now()}-${skills.length}`, category: "Technical Skills", name: "" }] });

  const applySuggestions = (categories) => {
    const additions = [];
    for (const cat of categories || []) {
      const category = SKILL_CATEGORIES.includes(cat?.name) ? cat.name : "Technical Skills";
      for (const item of cat?.items || []) {
        const name = String(item).trim();
        if (name && !skills.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) {
          additions.push({ id: crypto.randomUUID?.() || `${Date.now()}-${additions.length}`, category, name });
        }
      }
    }
    if (additions.length) onPatch({ skills: [...skills, ...additions] });
    return additions.length;
  };

  return (
    <SectionCard
      title="Skills"
      description="Group skills by category so recruiters and ATS systems can parse them."
      actions={
        <div className="rb-card-actions">
          <button
            type="button"
            className="rb-secondary"
            disabled={busy}
            onClick={async () => {
              const categories = await onSuggestSkills(role.trim());
              applySuggestions(categories);
            }}
          >
            {busy ? "Suggesting…" : "✦ Suggest for role"}
          </button>
          <button type="button" className="rb-primary-small" onClick={addSkill}>+ Add Skill</button>
        </div>
      }
    >
      <Field label="Target Role" hint="Used only for AI suggestions">
        <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Data Analyst" />
      </Field>
      {skills.length === 0 && <p className="rb-empty">No skills yet — add your first skill or let AI suggest some.</p>}
      <div className="rb-repeat-list">
        {skills.map((skill) => (
          <div className="rb-repeat-row" key={skill.id}>
            <select
              className="rb-input rb-select"
              value={skill.category}
              onChange={(e) => updateSkill(skill.id, "category", e.target.value)}
              aria-label="Skill category"
            >
              {SKILL_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
            <TextInput
              value={skill.name}
              onChange={(e) => updateSkill(skill.id, "name", e.target.value)}
              placeholder="Skill name"
            />
            <button type="button" className="rb-remove" onClick={() => removeSkill(skill.id)} aria-label="Remove skill">×</button>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function ExperienceSection({ experience, onPatch, onImproveExperience, aiBusy }) {
  const busy = aiBusy === "experience";
  const update = (id, key, value) =>
    onPatch({ experience: experience.map((e) => (e.id === id ? { ...e, [key]: value } : e)) });
  const remove = (id) => onPatch({ experience: experience.filter((e) => e.id !== id) });
  const add = () => onPatch({ experience: [...experience, { id: crypto.randomUUID?.() || `${Date.now()}-${experience.length}`, company: "", role: "", duration: "", responsibilities: "", achievements: "" }] });

  const improveAll = async () => {
    const improved = await onImproveExperience();
    if (Array.isArray(improved) && improved.length) {
      onPatch({
        experience: experience.map((entry, index) => ({
          ...entry,
          responsibilities: improved[index]?.responsibilities ?? entry.responsibilities,
          achievements: improved[index]?.achievements ?? entry.achievements,
        })),
      });
    }
  };

  return (
    <SectionCard
      title="Experience"
      description="Roles, internships and projects. AI improves wording without inventing facts."
      actions={
        <div className="rb-card-actions">
          <button type="button" className="rb-secondary" disabled={busy || experience.length === 0} onClick={improveAll}>
            {busy ? "Improving…" : "✦ Improve all with AI"}
          </button>
          <button type="button" className="rb-primary-small" onClick={add}>+ Add Experience</button>
        </div>
      }
    >
      {experience.length === 0 && <p className="rb-empty">No experience added yet.</p>}
      <div className="rb-repeat-list">
        {experience.map((entry, index) => (
          <div className="rb-entry-card" key={entry.id}>
            <div className="rb-entry-head">
              <strong>Experience {index + 1}</strong>
              <button type="button" className="rb-remove" onClick={() => remove(entry.id)} aria-label="Remove experience">×</button>
            </div>
            <div className="rb-field-grid">
              <Field label="Job Role"><TextInput value={entry.role} onChange={(e) => update(entry.id, "role", e.target.value)} placeholder="e.g. Frontend Developer" /></Field>
              <Field label="Company Name"><TextInput value={entry.company} onChange={(e) => update(entry.id, "company", e.target.value)} placeholder="Company or project" /></Field>
              <Field label="Duration"><TextInput value={entry.duration} onChange={(e) => update(entry.id, "duration", e.target.value)} placeholder="e.g. Jun 2023 – Present" /></Field>
            </div>
            <Field label="Responsibilities" hint="One per line — start with action verbs">
              <TextArea rows={3} value={entry.responsibilities} onChange={(e) => update(entry.id, "responsibilities", e.target.value)} placeholder={"Built responsive UI components\nCollaborated with designers"} />
            </Field>
            <Field label="Achievements" hint="Optional — measurable wins only">
              <TextArea rows={2} value={entry.achievements} onChange={(e) => update(entry.id, "achievements", e.target.value)} placeholder={"Improved load time by 30%"} />
            </Field>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function EducationSection({ education, onPatch }) {
  const update = (id, key, value) =>
    onPatch({ education: education.map((e) => (e.id === id ? { ...e, [key]: value } : e)) });
  const remove = (id) => onPatch({ education: education.filter((e) => e.id !== id) });
  const add = () => onPatch({ education: [...education, { id: crypto.randomUUID?.() || `${Date.now()}-${education.length}`, college: "", degree: "", department: "", year: "", cgpa: "" }] });

  return (
    <SectionCard
      title="Education"
      description="Degrees, diplomas and relevant coursework."
      actions={<button type="button" className="rb-primary-small" onClick={add}>+ Add Education</button>}
    >
      {education.length === 0 && <p className="rb-empty">No education added yet.</p>}
      <div className="rb-repeat-list">
        {education.map((entry, index) => (
          <div className="rb-entry-card" key={entry.id}>
            <div className="rb-entry-head">
              <strong>Education {index + 1}</strong>
              <button type="button" className="rb-remove" onClick={() => remove(entry.id)} aria-label="Remove education">×</button>
            </div>
            <div className="rb-field-grid">
              <Field label="College / University"><TextInput value={entry.college} onChange={(e) => update(entry.id, "college", e.target.value)} placeholder="Institution name" /></Field>
              <Field label="Degree"><TextInput value={entry.degree} onChange={(e) => update(entry.id, "degree", e.target.value)} placeholder="e.g. B.Tech" /></Field>
              <Field label="Department"><TextInput value={entry.department} onChange={(e) => update(entry.id, "department", e.target.value)} placeholder="e.g. Computer Science" /></Field>
              <Field label="Graduation Year"><TextInput value={entry.year} onChange={(e) => update(entry.id, "year", e.target.value)} placeholder="2026" /></Field>
              <Field label="CGPA / Percentage"><TextInput value={entry.cgpa} onChange={(e) => update(entry.id, "cgpa", e.target.value)} placeholder="e.g. 8.7" /></Field>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function CertificationsSection({ certifications, onPatch }) {
  const update = (id, key, value) =>
    onPatch({ certifications: certifications.map((c) => (c.id === id ? { ...c, [key]: value } : c)) });
  const remove = (id) => onPatch({ certifications: certifications.filter((c) => c.id !== id) });
  const add = () => onPatch({ certifications: [...certifications, { id: crypto.randomUUID?.() || `${Date.now()}-${certifications.length}`, name: "", issuer: "", date: "", url: "" }] });

  return (
    <SectionCard
      title="Certifications"
      description="Professional certifications and credentials."
      actions={<button type="button" className="rb-primary-small" onClick={add}>+ Add Certification</button>}
    >
      {certifications.length === 0 && <p className="rb-empty">No certifications added yet.</p>}
      <div className="rb-repeat-list">
        {certifications.map((cert, index) => (
          <div className="rb-entry-card" key={cert.id}>
            <div className="rb-entry-head">
              <strong>Certification {index + 1}</strong>
              <button type="button" className="rb-remove" onClick={() => remove(cert.id)} aria-label="Remove certification">×</button>
            </div>
            <div className="rb-field-grid">
              <Field label="Certification Name"><TextInput value={cert.name} onChange={(e) => update(cert.id, "name", e.target.value)} placeholder="e.g. AWS Certified Cloud Practitioner" /></Field>
              <Field label="Issuing Organization"><TextInput value={cert.issuer} onChange={(e) => update(cert.id, "issuer", e.target.value)} placeholder="e.g. AWS" /></Field>
              <Field label="Issue Date"><TextInput value={cert.date} onChange={(e) => update(cert.id, "date", e.target.value)} placeholder="e.g. Jan 2025" /></Field>
              <Field label="Credential URL"><TextInput value={cert.url} onChange={(e) => update(cert.id, "url", e.target.value)} placeholder="https://…" /></Field>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export default function ResumeForm(props) {
  const { section, data, template, onPatch, onSelectTemplate, onGenerateSummary, onSuggestSkills, onImproveExperience, onOpenAts, onUploadResume, aiBusy, uploading } = props;

  switch (section) {
    case "template":
      return <TemplateSection template={template} onSelectTemplate={onSelectTemplate} onOpenAts={onOpenAts} onUploadResume={onUploadResume} uploading={uploading} />;
    case "contact":
      return <ContactSection contact={data.contact} onPatch={onPatch} />;
    case "summary":
      return <SummarySection summary={data.summary} targetRole={data.targetRole} onPatch={onPatch} onGenerateSummary={onGenerateSummary} aiBusy={aiBusy} />;
    case "skills":
      return <SkillsSection skills={data.skills} onPatch={onPatch} onSuggestSkills={onSuggestSkills} aiBusy={aiBusy} />;
    case "experience":
      return <ExperienceSection experience={data.experience} onPatch={onPatch} onImproveExperience={onImproveExperience} aiBusy={aiBusy} />;
    case "education":
      return <EducationSection education={data.education} onPatch={onPatch} />;
    case "certifications":
      return <CertificationsSection certifications={data.certifications} onPatch={onPatch} />;
    default:
      return null;
  }
}
