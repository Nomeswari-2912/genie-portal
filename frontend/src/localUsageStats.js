// Builds Usage Report stats from browser localStorage when DynamoDB is offline.
// Mirrors the shape returned by GET /api/usage/stats so the UI renders identically.

const DAY_MS = 86400000;

function parseJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : fallback;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function stampOf(item, fields) {
  for (const field of fields) {
    const time = new Date(item?.[field] || 0).getTime();
    if (Number.isFinite(time) && time > 0) return item[field];
  }
  return null;
}

function collectLocalItems() {
  const interviews = parseJson("genie-interview-history", []);
  const resumes = parseJson("genie-resume-builder-resumes", []);

  const banks = [];
  const progress = [];
  const attendance = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key.startsWith("genie-interview-questions-")) {
      const value = parseJson(key, null);
      if (value) banks.push({ key, value, at: stampOf(value, ["createdAt", "updatedAt"]) || key });
    } else if (key.startsWith("genie-practice-")) {
      const value = parseJson(key, null);
      if (value) progress.push({ key, value, at: stampOf(value, ["updatedAt", "timestamp"]) || key });
    } else if (key.startsWith("genie-attendance-")) {
      const value = parseJson(key, null);
      if (value) attendance.push({ key, value, at: stampOf(value, ["updatedAt", "date"]) || key.slice("genie-attendance-".length) });
    }
  }
  return {
    interviews: Array.isArray(interviews) ? interviews : [],
    resumes: Array.isArray(resumes) ? resumes : [],
    banks,
    progress,
    attendance,
    settings: parseJson("genie-interview-settings", null) ? [parseJson("genie-interview-settings", {})] : [],
  };
}

export function buildLocalUsageStats(days = 30) {
  const since = days > 0 ? Date.now() - days * DAY_MS : 0;
  const inRange = (iso) => {
    if (!since) return true;
    const t = new Date(iso || 0).getTime();
    return Number.isFinite(t) && t >= since;
  };

  const items = collectLocalItems();

  const userPlans = new Map([["default-user", "free"]]);
  const users = { total: userPlans.size, free: 1, paid: 0 };

  const voiceVideoUsers = new Set(
    items.interviews.some((i) => ["voice", "video"].includes(String(i?.mode || "").toLowerCase()))
      ? ["default-user"] : []
  );

  const metrics = {
    interviews: items.interviews.filter((i) => inRange(stampOf(i, ["createdAt", "date", "updatedAt"]))).length,
    resumes: items.resumes.filter((r) => inRange(stampOf(r, ["updatedAt", "createdAt"]))).length,
    questionBanks: items.banks.filter((b) => inRange(b.at)).length,
    practiceModules: items.progress.filter((p) => inRange(p.at)).length,
    attendanceRecords: items.attendance.filter((a) => inRange(a.at)).length,
  };

  const scored = items.interviews.filter((i) => Number.isFinite(Number(i?.overall)));
  const ratings = {
    count: scored.length,
    average: scored.length
      ? Math.round((scored.reduce((sum, i) => sum + Number(i.overall), 0) / scored.length) * 10) / 10
      : null,
    distribution: [0, 0, 0, 0, 0],
  };
  for (const i of scored) {
    ratings.distribution[Math.min(4, Math.floor(Number(i.overall) / 20))] += 1;
  }

  const feedback = items.interviews
    .filter((i) => typeof i?.report === "string" && i.report.trim())
    .sort((a, b) => new Date(stampOf(b, ["createdAt", "date"]) || 0) - new Date(stampOf(a, ["createdAt", "date"]) || 0))
    .slice(0, 8)
    .map((i) => ({
      id: i.id || i.interviewId,
      role: i.role || "Mock Interview",
      score: Number.isFinite(Number(i.overall)) ? Number(i.overall) : null,
      date: stampOf(i, ["createdAt", "date"]),
      snippet: i.report.trim().slice(0, 220),
    }));

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const timeline = [];
  for (let d = 13; d >= 0; d--) {
    const dayStart = todayStart.getTime() - d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    const inDay = (iso) => {
      const t = new Date(iso || 0).getTime();
      return Number.isFinite(t) && t >= dayStart && t < dayEnd;
    };
    timeline.push({
      date: new Date(dayStart).toISOString().slice(0, 10),
      interviews: items.interviews.filter((i) => inDay(stampOf(i, ["createdAt", "date", "updatedAt"]))).length,
      resumes: items.resumes.filter((r) => inDay(stampOf(r, ["updatedAt", "createdAt"]))).length,
      practice: items.progress.filter((p) => inDay(p.at)).length,
      attendance: items.attendance.filter((a) => inDay(a.at)).length,
    });
  }

  const activity = [];
  for (const i of items.interviews) {
    const at = stampOf(i, ["createdAt", "date"]);
    if (!at) continue;
    activity.push({
      type: "interview",
      label: `Interview ${i.status === "terminated" || i.terminationReason ? "terminated" : "completed"} — ${i.role || "Mock Interview"}`,
      userId: "default-user",
      at,
      score: Number.isFinite(Number(i.overall)) ? Number(i.overall) : null,
    });
  }
  for (const r of items.resumes) {
    const at = stampOf(r, ["updatedAt", "createdAt"]);
    if (!at) continue;
    activity.push({ type: "resume", label: `Resume saved — ${r.title || "Untitled"}`, userId: "default-user", at });
  }
  for (const b of items.banks) {
    if (!b.at) continue;
    activity.push({ type: "questions", label: "Question bank generated", userId: "default-user", at: b.at });
  }
  for (const p of items.progress) {
    if (!p.at) continue;
    const moduleId = typeof p.value === "string" ? p.key.replace("genie-practice-", "") : p.key.replace("genie-practice-", "");
    activity.push({ type: "practice", label: `Practice updated — ${moduleId}`, userId: "default-user", at: p.at });
  }
  for (const a of items.attendance) {
    if (!a.at) continue;
    activity.push({ type: "attendance", label: `Attendance marked — ${String(a.at).slice(0, 10)}`, userId: "default-user", at: a.at });
  }
  activity.sort((a, b) => new Date(b.at) - new Date(a.at));

  return {
    generatedAt: new Date().toISOString(),
    days: days || "all",
    dbOnline: false,
    users,
    voiceVideoUsers: voiceVideoUsers.size,
    metrics,
    ratings,
    feedback,
    timeline,
    activity: activity.slice(0, 20),
    localOnly: true,
  };
}
