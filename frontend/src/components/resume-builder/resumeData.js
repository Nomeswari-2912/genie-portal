// Shared data model and helpers for the Resume Builder.

export const SKILL_CATEGORIES = [
  "Programming Languages",
  "Technical Skills",
  "Frameworks",
  "Tools and Technologies",
  "Soft Skills",
];

export const RESUME_SECTIONS = [
  { id: "template", label: "Template" },
  { id: "contact", label: "Contact" },
  { id: "summary", label: "Summary" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "certifications", label: "Certifications" },
];

export const TEMPLATES = [
  { id: "modern", label: "Modern", description: "Bold header, clean sans-serif layout" },
  { id: "classic", label: "Classic", description: "Serif type, traditional centered header" },
  { id: "refined", label: "Refined", description: "Minimal spacing, muted professional tone" },
];

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function createEmptyResume(title = "My Resume") {
  return {
    contact: {
      fullName: "nomeswari.vaka",
      title: "",
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
    },
    summary: "",
    skills: [],
    experience: [],
    education: [],
    certifications: [],
  };
}

export function createResumeMeta(data = createEmptyResume(), title = "My Resume") {
  return {
    resumeId: uid(),
    title,
    template: "modern",
    data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// Normalize data loaded from storage/DB into the current shape.
export function normalizeResumeData(raw) {
  const empty = createEmptyResume();
  if (!raw || typeof raw !== "object") return empty;
  const list = (value, factory) =>
    Array.isArray(value) ? value.map((item) => ({ id: uid(), ...factory(item) })) : [];
  return {
    contact: { ...empty.contact, ...(raw.contact && typeof raw.contact === "object" ? raw.contact : {}) },
    summary: typeof raw.summary === "string" ? raw.summary : "",
    skills: list(raw.skills, (s) => ({
      category: SKILL_CATEGORIES.includes(s?.category) ? s.category : "Technical Skills",
      name: typeof s?.name === "string" ? s.name : typeof s === "string" ? s : "",
    })),
    experience: list(raw.experience, (e) => ({
      company: typeof e?.company === "string" ? e.company : "",
      role: typeof e?.role === "string" ? e.role : "",
      duration: typeof e?.duration === "string" ? e.duration : "",
      responsibilities: typeof e?.responsibilities === "string" ? e.responsibilities : "",
      achievements: typeof e?.achievements === "string" ? e.achievements : "",
    })),
    education: list(raw.education, (e) => ({
      college: typeof e?.college === "string" ? e.college : "",
      degree: typeof e?.degree === "string" ? e.degree : "",
      department: typeof e?.department === "string" ? e.department : "",
      year: typeof e?.year === "string" ? e.year : "",
      cgpa: typeof e?.cgpa === "string" ? e.cgpa : "",
    })),
    certifications: list(raw.certifications, (c) => ({
      name: typeof c?.name === "string" ? c.name : "",
      issuer: typeof c?.issuer === "string" ? c.issuer : "",
      date: typeof c?.date === "string" ? c.date : "",
      url: typeof c?.url === "string" ? c.url : "",
    })),
  };
}

export function normalizeResumeMeta(raw) {
  if (!raw || typeof raw !== "object") return null;
  const resumeId = typeof raw.resumeId === "string" && raw.resumeId ? raw.resumeId : uid();
  return {
    resumeId,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "My Resume",
    template: TEMPLATES.some((t) => t.id === raw.template) ? raw.template : "modern",
    data: normalizeResumeData(raw.data),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function groupSkillsByCategory(skills) {
  const groups = {};
  for (const skill of skills || []) {
    const name = (skill?.name || "").trim();
    if (!name) continue;
    const category = skill?.category || "Technical Skills";
    if (!groups[category]) groups[category] = [];
    if (!groups[category].includes(name)) groups[category].push(name);
  }
  return groups;
}

// Flatten skills into plain text lines for ATS/keyword checks.
export function resumeToPlainText(data) {
  const lines = [];
  const c = data?.contact || {};
  if (c.fullName) lines.push(c.fullName);
  if (c.title) lines.push(c.title);
  const contactBits = [c.email, c.phone, c.location, c.linkedin, c.github, c.portfolio].filter(Boolean);
  if (contactBits.length) lines.push(contactBits.join(" | "));
  if (data?.summary?.trim()) lines.push(data.summary.trim());
  const skillNames = (data?.skills || []).map((s) => s?.name).filter(Boolean);
  if (skillNames.length) lines.push(`Skills: ${skillNames.join(", ")}`);
  for (const e of data?.experience || []) {
    const head = [e.role, e.company].filter(Boolean).join(" at ");
    if (!head) continue;
    lines.push(`${head}${e.duration ? ` (${e.duration})` : ""}`);
    if (e.responsibilities?.trim()) lines.push(e.responsibilities.trim());
    if (e.achievements?.trim()) lines.push(e.achievements.trim());
  }
  for (const e of data?.education || []) {
    const edu = [e.degree, e.department, e.college].filter(Boolean).join(", ");
    if (!edu) continue;
    lines.push(`Education: ${edu}${e.year ? `, ${e.year}` : ""}${e.cgpa ? ` — CGPA ${e.cgpa}` : ""}`);
  }
  for (const cert of data?.certifications || []) {
    if (!cert?.name) continue;
    lines.push(`Certification: ${cert.name}${cert.issuer ? ` — ${cert.issuer}` : ""}${cert.date ? ` (${cert.date})` : ""}`);
  }
  return lines.join("\n");
}
