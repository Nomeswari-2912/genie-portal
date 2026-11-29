// Shared helpers for the structured resume profile returned by
// /api/extract-resume — used by all three interview types
// (Resume-Based, Company-Based, Adaptive).
import dbApi from "./dbApi.js";

const USER_ID = "default-user"; // TODO: Replace with actual user ID from auth

const str = (value, max = 300) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : "");

// Human-readable summary for the "Additional Information" field.
// Returns "" when the profile has nothing worth summarizing.
export function buildProfileSummary(profile) {
  if (!profile || typeof profile !== "object") return "";
  const lines = [];
  if (str(profile.education, 500)) lines.push(`Education: ${str(profile.education, 500)}`);
  if (Array.isArray(profile.skills) && profile.skills.length) {
    lines.push(`Skills: ${profile.skills.filter((s) => typeof s === "string").slice(0, 15).join(", ")}`);
  }
  if (Array.isArray(profile.projects) && profile.projects.length) {
    const projects = profile.projects.slice(0, 5).map((p) => {
      const tech = Array.isArray(p?.technologies) && p.technologies.length ? ` [${p.technologies.join(", ")}]` : "";
      const desc = str(p?.description, 140);
      return `- ${str(p?.title, 100) || "Project"}${tech}${desc ? `: ${desc}` : ""}`;
    });
    lines.push(`Projects:\n${projects.join("\n")}`);
  }
  const experience = [...(profile.experience || []), ...(profile.internships || [])]
    .map((item) => [str(item?.role, 80), str(item?.company, 80), str(item?.duration, 40)].filter(Boolean).join(" — "))
    .filter(Boolean)
    .slice(0, 5);
  if (experience.length) lines.push(`Experience:\n${experience.map((e) => `- ${e}`).join("\n")}`);
  if (str(profile.certifications, 300)) lines.push(`Certifications: ${str(profile.certifications, 300)}`);
  return lines.join("\n\n").slice(0, 3000);
}

// Persist the extracted profile into genie-resume-details so LiveInterview
// generates questions from real skills/projects/experience — for any
// interview type that accepted a resume upload.
export function saveResumeProfile(profile, { resumeText = "", fileName = "", topics = [] } = {}) {
  if (!profile || typeof profile !== "object") return;
  const projectsText = Array.isArray(profile.projects) && profile.projects.length
    ? profile.projects.map((p) => `${str(p?.title, 120)}${Array.isArray(p?.technologies) && p.technologies.length ? ` (${p.technologies.join(", ")})` : ""}${str(p?.description, 200) ? ` — ${str(p?.description, 200)}` : ""}`).join("; ")
    : "";
  try {
    localStorage.setItem("genie-resume-details", JSON.stringify({
      role: str(profile.title, 120),
      summary: [str(profile.summary, 1200), projectsText].filter(Boolean).join("\n").slice(0, 1500),
      skills: Array.isArray(profile.skills) && profile.skills.length ? profile.skills : topics,
      projects: Array.isArray(profile.projects) ? profile.projects : [],
      experience: (profile.experience || []).map((e) => [str(e?.role, 80), str(e?.company, 80), str(e?.duration, 40)].filter(Boolean).join(" at ")).filter(Boolean).join("; "),
      internships: (profile.internships || []).map((i) => [str(i?.role, 80), str(i?.company, 80), str(i?.duration, 40)].filter(Boolean).join(" at ")).filter(Boolean).join("; "),
      education: str(profile.education, 800),
      certifications: str(profile.certifications, 500),
      rawText: String(resumeText || "").slice(0, 4000),
    }));
  } catch {
    // Storage may be unavailable; in-memory resume text still applies.
  }
}
