import { groupSkillsByCategory } from "./resumeData.js";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const TEMPLATE_PRINT_STYLES = {
  modern: `
    body { font-family: "Helvetica Neue", Arial, sans-serif; color: #1f2937; }
    .name { font-size: 26px; font-weight: 800; color: #111827; letter-spacing: -0.5px; }
    .title { font-size: 14px; color: #4f46e5; font-weight: 600; margin-top: 2px; }
    .contact { font-size: 10.5px; color: #4b5563; margin-top: 6px; line-height: 1.5; }
    .section { margin-top: 18px; }
    .section h2 { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; color: #4f46e5; border-bottom: 1.5px solid #e0e7ff; padding-bottom: 4px; margin: 0 0 8px; }
  `,
  classic: `
    body { font-family: Georgia, "Times New Roman", serif; color: #1c1917; }
    .header { text-align: center; }
    .name { font-size: 26px; font-weight: 700; color: #1c1917; }
    .title { font-size: 13px; color: #57534e; font-style: italic; margin-top: 2px; }
    .contact { font-size: 10.5px; color: #44403c; margin-top: 6px; line-height: 1.5; }
    .section { margin-top: 18px; }
    .section h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #1c1917; border-bottom: 1px solid #d6d3d1; padding-bottom: 4px; margin: 0 0 8px; text-align: center; }
  `,
  refined: `
    body { font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; color: #334155; }
    .name { font-size: 24px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px; }
    .title { font-size: 13px; color: #64748b; font-weight: 500; margin-top: 2px; text-transform: uppercase; letter-spacing: 1px; }
    .contact { font-size: 10.5px; color: #64748b; margin-top: 6px; line-height: 1.5; }
    .section { margin-top: 20px; }
    .section h2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #94a3b8; margin: 0 0 8px; }
  `,
};

const BASE_PRINT_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; background: #fff; }
  .page { max-width: 7.5in; margin: 0 auto; padding: 0.55in 0.65in; }
  p { margin: 0; }
  ul { margin: 4px 0 0; padding-left: 18px; }
  li { font-size: 11px; line-height: 1.45; margin-bottom: 3px; }
  .entry { margin-bottom: 10px; }
  .entry-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .entry-head strong { font-size: 12px; color: #111827; }
  .entry-meta { font-size: 10.5px; color: #6b7280; white-space: nowrap; }
  .summary { font-size: 11px; line-height: 1.55; color: #374151; margin-top: 6px; }
  .skill-line { font-size: 11px; line-height: 1.55; color: #374151; margin-bottom: 3px; }
  .skill-line strong { color: #111827; }
  .section-body { font-size: 11px; line-height: 1.5; color: #374151; }
  @page { size: A4; margin: 0; }
  @media print {
    .page { padding: 0.55in 0.65in; }
    .section { page-break-inside: avoid; }
    .entry { page-break-inside: avoid; }
  }
`;

function bulletList(text) {
  const lines = String(text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return "";
  return `<ul>${lines.map((line) => `<li>${escapeHtml(line.replace(/^[-•*]\s*/, ""))}</li>`).join("")}</ul>`;
}

export function buildResumePrintHtml(data, template = "modern") {
  const c = data?.contact || {};
  const contactBits = [c.email, c.phone, c.location].filter(Boolean).map(escapeHtml);
  const links = [c.linkedin && `LinkedIn: ${escapeHtml(c.linkedin)}`, c.github && `GitHub: ${escapeHtml(c.github)}`, c.portfolio && `Portfolio: ${escapeHtml(c.portfolio)}`].filter(Boolean);
  const contactHtml = [...contactBits, ...links].length
    ? `<div class="contact">${[...contactBits, ...links].join("<br>")}</div>`
    : "";

  const skillGroups = groupSkillsByCategory(data?.skills);
  const skillsHtml = Object.keys(skillGroups).length
    ? `<section class="section"><h2>Skills</h2><div class="section-body">${Object.entries(skillGroups)
        .map(([category, items]) => `<p class="skill-line"><strong>${escapeHtml(category)}:</strong> ${items.map(escapeHtml).join(", ")}</p>`)
        .join("")}</div></section>`
    : "";

  const experienceHtml = (data?.experience || [])
    .filter((e) => e.company || e.role || e.responsibilities || e.achievements)
    .map((e) => `
      <div class="entry">
        <div class="entry-head">
          <strong>${escapeHtml([e.role, e.company].filter(Boolean).join(" at ") || "Position")}</strong>
          ${e.duration ? `<span class="entry-meta">${escapeHtml(e.duration)}</span>` : ""}
        </div>
        ${bulletList(e.responsibilities)}
        ${bulletList(e.achievements)}
      </div>`)
    .join("");

  const experienceSection = experienceHtml
    ? `<section class="section"><h2>Experience</h2><div class="section-body">${experienceHtml}</div></section>`
    : "";

  const educationHtml = (data?.education || [])
    .filter((e) => e.college || e.degree || e.department)
    .map((e) => {
      const eduLine = [e.degree, e.department, e.college].filter(Boolean).join(", ");
      const meta = [e.year, e.cgpa && `CGPA: ${e.cgpa}`].filter(Boolean).join("  •  ");
      return `
      <div class="entry">
        <div class="entry-head">
          <strong>${escapeHtml(eduLine || "Education")}</strong>
          ${meta ? `<span class="entry-meta">${escapeHtml(meta)}</span>` : ""}
        </div>
      </div>`;
    })
    .join("");

  const educationSection = educationHtml
    ? `<section class="section"><h2>Education</h2><div class="section-body">${educationHtml}</div></section>`
    : "";

  const certsHtml = (data?.certifications || [])
    .filter((cert) => cert.name)
    .map((cert) => {
      const meta = [cert.issuer, cert.date, cert.url].filter(Boolean).join("  •  ");
      return `
      <div class="entry">
        <div class="entry-head">
          <strong>${escapeHtml(cert.name)}</strong>
          ${meta ? `<span class="entry-meta">${escapeHtml(meta)}</span>` : ""}
        </div>
      </div>`;
    })
    .join("");

  const certsSection = certsHtml
    ? `<section class="section"><h2>Certifications</h2><div class="section-body">${certsHtml}</div></section>`
    : "";

  const summarySection = data?.summary?.trim()
    ? `<section class="section"><h2>Professional Summary</h2><p class="summary">${escapeHtml(data.summary.trim())}</p></section>`
    : "";

  const headerClass = template === "classic" ? "header" : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(c.fullName || "Resume")}</title>
<style>${BASE_PRINT_CSS}${TEMPLATE_PRINT_STYLES[template] || TEMPLATE_PRINT_STYLES.modern}</style>
</head>
<body>
<div class="page">
  <div class="${headerClass}">
    <div class="name">${escapeHtml(c.fullName || "Your Name")}</div>
    ${c.title ? `<div class="title">${escapeHtml(c.title)}</div>` : ""}
    ${contactHtml}
  </div>
  ${summarySection}
  ${skillsHtml}
  ${experienceSection}
  ${educationSection}
  ${certsSection}
</div>
<script>
  window.onload = function () { window.focus(); window.print(); };
</script>
</body>
</html>`;
}

export function downloadResumePdf(data, template, fileName = "resume.pdf") {
  const html = buildResumePrintHtml(data, template);
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    throw new Error("The browser blocked the print window. Allow pop-ups for this site and try again.");
  }
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.document.title = fileName.replace(/\.pdf$/i, "");
}
