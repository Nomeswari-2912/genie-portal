import React from "react";
import { groupSkillsByCategory } from "./resumeData.js";

function BulletLines({ text }) {
  if (!text || !text.trim()) return null;
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  return (
    <ul className="rb-bullets">
      {lines.map((line, index) => (
        <li key={index}>{line.replace(/^[-•*]\s*/, "")}</li>
      ))}
    </ul>
  );
}

function ResumePaper({ data, template }) {
  const c = data.contact || {};
  const contactBits = [c.email, c.phone, c.location].filter(Boolean);
  const links = [c.linkedin && `LinkedIn: ${c.linkedin}`, c.github && `GitHub: ${c.github}`, c.portfolio && `Portfolio: ${c.portfolio}`].filter(Boolean);
  const skillGroups = groupSkillsByCategory(data.skills);
  const skillCategories = Object.keys(skillGroups);

  return (
    <article className={`rb-paper rb-paper--${template}`} aria-label="Resume preview">
      <header className="rb-paper-header">
        <h2 className="rb-paper-name">{c.fullName || "Your Name"}</h2>
        {c.title && <p className="rb-paper-title">{c.title}</p>}
        {(contactBits.length > 0 || links.length > 0) && (
          <div className="rb-paper-contact">
            {contactBits.length > 0 && <p>{contactBits.join("  •  ")}</p>}
            {links.length > 0 && <p>{links.join("  •  ")}</p>}
          </div>
        )}
      </header>

      {data.summary?.trim() && (
        <section className="rb-paper-section">
          <h3>Professional Summary</h3>
          <p className="rb-paper-summary">{data.summary.trim()}</p>
        </section>
      )}

      {skillCategories.length > 0 && (
        <section className="rb-paper-section">
          <h3>Skills</h3>
          <div className="rb-paper-skills">
            {skillCategories.map((category) => (
              <p key={category} className="rb-paper-skill-line">
                <strong>{category}:</strong> {skillGroups[category].join(", ")}
              </p>
            ))}
          </div>
        </section>
      )}

      {(data.experience || []).some((e) => e.company || e.role || e.responsibilities || e.achievements) && (
        <section className="rb-paper-section">
          <h3>Experience</h3>
          {(data.experience || []).map((entry) => {
            const hasContent = entry.company || entry.role || entry.responsibilities || entry.achievements;
            if (!hasContent) return null;
            return (
              <div className="rb-paper-entry" key={entry.id}>
                <div className="rb-paper-entry-head">
                  <strong>{[entry.role, entry.company].filter(Boolean).join(" at ") || "Position"}</strong>
                  {entry.duration && <span className="rb-paper-entry-meta">{entry.duration}</span>}
                </div>
                <BulletLines text={entry.responsibilities} />
                <BulletLines text={entry.achievements} />
              </div>
            );
          })}
        </section>
      )}

      {(data.education || []).some((e) => e.college || e.degree || e.department) && (
        <section className="rb-paper-section">
          <h3>Education</h3>
          {(data.education || []).map((entry) => {
            const hasContent = entry.college || entry.degree || entry.department;
            if (!hasContent) return null;
            const eduLine = [entry.degree, entry.department, entry.college].filter(Boolean).join(", ");
            const meta = [entry.year, entry.cgpa && `CGPA: ${entry.cgpa}`].filter(Boolean).join("  •  ");
            return (
              <div className="rb-paper-entry" key={entry.id}>
                <div className="rb-paper-entry-head">
                  <strong>{eduLine || "Education"}</strong>
                  {meta && <span className="rb-paper-entry-meta">{meta}</span>}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {(data.certifications || []).some((cert) => cert.name) && (
        <section className="rb-paper-section">
          <h3>Certifications</h3>
          {(data.certifications || []).map((cert) => {
            if (!cert.name) return null;
            const meta = [cert.issuer, cert.date, cert.url].filter(Boolean).join("  •  ");
            return (
              <div className="rb-paper-entry" key={cert.id}>
                <div className="rb-paper-entry-head">
                  <strong>{cert.name}</strong>
                  {meta && <span className="rb-paper-entry-meta">{meta}</span>}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </article>
  );
}

export default function ResumePreview({ data, template, fullscreen, onToggleFullscreen, onDownload }) {
  return (
    <aside className={`rb-preview ${fullscreen ? "rb-preview--fullscreen" : ""}`}>
      <div className="rb-preview-toolbar">
        <div>
          <span className="rb-preview-label">LIVE PREVIEW</span>
          <span className="rb-preview-template">{template}</span>
        </div>
        <div className="rb-preview-actions">
          <button type="button" className="rb-icon-button" onClick={onToggleFullscreen} title={fullscreen ? "Exit fullscreen" : "Fullscreen preview"}>
            {fullscreen ? "⤡" : "⤢"}
          </button>
          <button type="button" className="rb-primary-small" onClick={onDownload}>Download PDF</button>
        </div>
      </div>
      <div className="rb-preview-scroll">
        <ResumePaper data={data} template={template} />
      </div>
    </aside>
  );
}

export { ResumePaper };
