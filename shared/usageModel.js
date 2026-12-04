// Shared Usage Report model — used by BOTH the Express backend
// (/api/usage/stats, /api/usage/records) and the frontend localStorage
// fallback, so dashboard statistics and drill-down records always match.
//
// Input "items" shape (plain records, no DB wrappers):
//   {
//     interviews: [{ userId, role, overall, report, mode, status, createdAt|date, ... }],
//     resumes:    [{ userId, title, updatedAt|createdAt, ... }],
//     banks:      [{ userId, createdAt|updatedAt, ... }],
//     progress:   [{ userId, updatedAt, moduleId, ... }],
//     attendance: [{ userId, date, subject, status, period, updatedAt, ... }],
//     settings:   [{ userId, plan, subscriptionStatus, ... }],
//     activityLog:[{ userId, at, kind, sessionId, ... }],
//   }
//
// Portal identities, courses, and subscriptions are derived only from records
// the app actually stores. Engagement duration is reported only when a timed
// event exists; missing registration, enrollment, or billing records are not
// synthesized.

export const DAY_MS = 86400000;
export const DEFAULT_USER = "default-user";

const STAMP_FIELDS = {
  interviews: ["createdAt", "date", "updatedAt"],
  resumes: ["updatedAt", "createdAt"],
  banks: ["createdAt", "updatedAt"],
  progress: ["updatedAt"],
  attendance: ["updatedAt", "date"],
  settings: ["updatedAt", "createdAt"],
  activityLog: ["at", "timestamp", "createdAt"],
};

export function userOf(item) {
  return typeof item?.userId === "string" && item.userId.trim() ? item.userId.trim() : DEFAULT_USER;
}

export function stampOf(item, fields) {
  for (const field of fields) {
    const value = item?.[field];
    const time = new Date(value || 0).getTime();
    if (Number.isFinite(time) && time > 0) return value;
  }
  return null;
}

export function timeOf(iso) {
  const t = new Date(iso || 0).getTime();
  return Number.isFinite(t) && t > 0 ? t : null;
}

// range = { from: ms|null, to: ms|null }
export function makeRange({ days = 0, from = null, to = null } = {}) {
  const toMs = to ? timeOf(to) : Date.now();
  let fromMs = from ? timeOf(from) : null;
  if (days > 0) {
    const daysMs = Date.now() - days * DAY_MS;
    fromMs = fromMs === null ? daysMs : Math.max(fromMs, daysMs);
  }
  return { from: fromMs, to: toMs };
}

export function inRange(iso, range) {
  const t = timeOf(iso);
  if (t === null) return false;
  if (range?.from != null && t < range.from) return false;
  if (range?.to != null && t > range.to) return false;
  return true;
}

// ---------- users -----------------------------------------------------------

const PLAN_PAID = new Set(["paid", "pro", "premium", "enterprise"]);

function firstString(item, fields) {
  for (const field of fields) {
    const value = item?.[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function normalizePlan(value) {
  const plan = String(value || "").trim().toLowerCase();
  if (PLAN_PAID.has(plan) || /\b(paid|pro|premium|enterprise|subscription|monthly|annual|yearly)\b/.test(plan)) return "paid";
  if (/\b(free|basic)\b/.test(plan)) return "free";
  return "unknown";
}

function subscriptionStatusOf(item, plan) {
  const raw = String(item?.subscriptionStatus || item?.paymentStatus || item?.status || "").toLowerCase();
  if (/cancel/.test(raw)) return "cancelled";
  if (/expir/.test(raw)) return "expired";
  if (/fail|unpaid|past_due|overdue/.test(raw)) return "expired";
  if (/active|paid|trial/.test(raw)) return "active";
  if (plan === "paid") return "active";
  if (plan === "free") return "free";
  return "unknown";
}

function subscriptionDatesOf(item) {
  const startedAt = stampOf(item, ["subscriptionStart", "subscriptionStartedAt", "startDate", "planStart"]);
  const expiresAt = stampOf(item, ["subscriptionExpiry", "subscriptionExpiresAt", "expiryDate", "endDate", "planEnd"]);
  return { startedAt, expiresAt };
}

/** Aggregate every item into one record per distinct userId. */
export function buildUserRecords(items, range = null) {
  const users = new Map();
  const ensure = (userId) => {
    if (!users.has(userId)) {
      users.set(userId, {
        userId,
        name: null,
        email: null,
        plan: "unknown",
        registeredAt: null,
        lastActiveAt: null,
        counts: { interviews: 0, resumes: 0, questionBanks: 0, practice: 0, attendance: 0, sessions: 0 },
        subscription: null,
      });
    }
    return users.get(userId);
  };

  const touch = (userId, iso, countKey) => {
    const user = ensure(userId);
    const t = timeOf(iso);
    if (t !== null) {
      if (user.registeredAt === null || t < timeOf(user.registeredAt)) user.registeredAt = iso;
      if (user.lastActiveAt === null || t > timeOf(user.lastActiveAt)) user.lastActiveAt = iso;
    }
    if (countKey) user.counts[countKey] += 1;
  };

  const sources = [
    ["interviews", items.interviews || [], "interviews", ["createdAt", "date", "updatedAt"]],
    ["resumes", items.resumes || [], "resumes", ["updatedAt", "createdAt"]],
    ["banks", items.banks || [], "questionBanks", ["createdAt", "updatedAt"]],
    ["progress", items.progress || [], "practice", ["updatedAt"]],
    ["attendance", items.attendance || [], "attendance", ["updatedAt", "date"]],
    ["settings", items.settings || [], null, ["updatedAt", "createdAt"]],
    ["activityLog", (items.activityLog || []).filter((entry) => String(entry?.kind || "").toLowerCase() !== "engagement"), "sessions", STAMP_FIELDS.activityLog],
  ];

  for (const [key, list, countKey, fields] of sources) {
    for (const item of list) {
      if (range && !inRange(stampOf(item, fields), range)) continue;
      const userId = userOf(item);
      const user = ensure(userId);
      if (!user.name) user.name = firstString(item, ["name", "userName", "displayName", "fullName"]);
      if (!user.email) user.email = firstString(item, ["email", "mail", "userEmail"]);
      const plan = normalizePlan(item?.plan || item?.tier || item?.subscription);
      if (plan === "paid") user.plan = "paid";
      else if (user.plan !== "paid" && plan !== "unknown") user.plan = plan;
      touch(userId, stampOf(item, fields), countKey);

      // Subscription detail — keep the richest record seen per user.
      const hasSubInfo = item?.plan || item?.tier || item?.subscription ||
        item?.subscriptionStatus || item?.paymentStatus || item?.subscriptionStart || item?.subscriptionExpiry;
      if (hasSubInfo) {
        const { startedAt, expiresAt } = subscriptionDatesOf(item);
        const candidate = {
          plan: user.plan,
          paymentStatus: subscriptionStatusOf(item, user.plan),
          startedAt,
          expiresAt,
        };
        const score = (c) => (c.startedAt ? 1 : 0) + (c.expiresAt ? 1 : 0) + (c.paymentStatus !== "free" ? 1 : 0);
        if (!user.subscription || score(candidate) >= score(user.subscription)) {
          user.subscription = candidate;
        }
      }
    }
  }

  for (const item of items.activityLog || []) {
    if (String(item?.kind || "").toLowerCase() !== "engagement") continue;
    const userId = userOf(item);
    const user = ensure(userId);
    if (!user.name) user.name = firstString(item, ["name", "userName", "displayName", "fullName"]);
    if (!user.email) user.email = firstString(item, ["email", "mail", "userEmail"]);
    touch(userId, stampOf(item, STAMP_FIELDS.activityLog), null);
  }

  const now = Date.now();
  return [...users.values()]
    .map((user) => ({
      ...user,
      totalActivity: Object.values(user.counts).reduce((a, b) => a + b, 0),
      status: user.lastActiveAt && now - timeOf(user.lastActiveAt) <= 30 * DAY_MS ? "active" : "inactive",
    }))
    .sort((a, b) => (timeOf(b.lastActiveAt) || 0) - (timeOf(a.lastActiveAt) || 0));
}

export function buildSubscriptionRecords(items, range = null) {
  return buildUserRecords(items, range).map((user) => ({
    userId: user.userId,
    name: user.name,
    email: user.email,
    plan: user.subscription?.plan || user.plan,
    paymentStatus: user.subscription?.paymentStatus || (user.plan === "paid" ? "active" : user.plan === "free" ? "free" : "unknown"),
    startedAt: user.subscription?.startedAt || null,
    expiresAt: user.subscription?.expiresAt || null,
    status: user.status,
  }));
}

// ---------- class listeners (attendance records) ----------------------------

export function parsePeriodHours(period) {
  if (typeof period !== "string") return null;
  const match = period.match(/(\d{1,2})[:.](\d{2})\s*[–\-—]\s*(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  let end = Number(match[3]) * 60 + Number(match[4]);
  if (end <= start) end += 24 * 60; // overnight class
  const hours = (end - start) / 60;
  return hours > 0 && hours <= 24 ? Math.round(hours * 100) / 100 : null;
}

export function buildListenerRecords(items, range = null) {
  return (items.attendance || [])
    .filter((a) => !range || inRange(stampOf(a, STAMP_FIELDS.attendance), range))
    .map((a) => {
      const at = stampOf(a, STAMP_FIELDS.attendance);
      const status = String(a?.status || a?.attendanceStatus || "").toLowerCase() || null;
      return {
        id: a?.id || a?.attendanceId || `${userOf(a)}-${stampOf(a, ["date"]) || at}`,
        userId: userOf(a),
        name: firstString(a, ["name", "userName", "studentName"]),
        className: firstString(a, ["subject", "className", "course", "class"]) || "General",
        date: stampOf(a, ["date"]),
        status: ["present", "absent", "late", "leave", "holiday"].includes(status) ? status : status || "recorded",
        period: firstString(a, ["period", "timeSlot", "slot"]),
        hours: parsePeriodHours(a?.period),
        recordedAt: at,
      };
    })
    .sort((a, b) => (timeOf(b.recordedAt) || 0) - (timeOf(a.recordedAt) || 0));
}

export function buildClassEngagement(listenerRecords) {
  const classes = new Map();
  for (const rec of listenerRecords) {
    if (!classes.has(rec.className)) {
      classes.set(rec.className, {
        name: rec.className,
        sessions: 0,
        listeners: new Set(),
        hours: 0,
        hoursKnown: false,
        present: 0,
        late: 0,
        absent: 0,
        other: 0,
      });
    }
    const c = classes.get(rec.className);
    c.sessions += 1;
    c.listeners.add(rec.userId);
    if (rec.hours !== null) { c.hours += rec.hours; c.hoursKnown = true; }
    if (rec.status === "present") c.present += 1;
    else if (rec.status === "late") c.late += 1;
    else if (rec.status === "absent") c.absent += 1;
    else c.other += 1;
  }
  return [...classes.values()]
    .map((c) => ({ ...c, listeners: c.listeners.size, hours: Math.round(c.hours * 100) / 100 }))
    .sort((a, b) => b.sessions - a.sessions);
}

// ---------- reviews (interview reports -> star ratings) -----------------------

export function scoreToStars(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return null;
  return Math.max(1, Math.min(5, Math.round(n / 20)));
}

export function scoreToSentiment(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return "unrated";
  if (n >= 70) return "positive";
  if (n >= 40) return "neutral";
  return "negative";
}

export function buildReviewRecords(items, range = null) {
  return (items.interviews || [])
    .filter((i) => typeof i?.report === "string" && i.report.trim())
    .filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.interviews), range))
    .map((i) => {
      const at = stampOf(i, STAMP_FIELDS.interviews);
      const score = Number.isFinite(Number(i?.overall)) ? Number(i.overall) : null;
      return {
        id: i?.interviewId || i?.id || `${userOf(i)}-${at}`,
        userId: userOf(i),
        role: firstString(i, ["role", "position", "jobRole"]) || "Mock Interview",
        company: firstString(i, ["company", "companyName"]),
        mode: firstString(i, ["mode"]),
        status: firstString(i, ["status", "terminationReason"]),
        date: at,
        score,
        stars: scoreToStars(score),
        sentiment: scoreToSentiment(score),
        durationSeconds: Number.isFinite(Number(i?.durationSeconds)) ? Number(i.durationSeconds) : null,
        text: i.report.trim(),
      };
    })
    .sort((a, b) => (timeOf(b.date) || 0) - (timeOf(a.date) || 0));
}

// ---------- login / session analytics ------------------------------------------

/** One row per recorded portal session (activity-log ping). */
export function buildLoginRecords(items, range = null) {
  const seen = new Set();
  const records = (items.activityLog || [])
    .filter((entry) => String(entry?.kind || "").toLowerCase() !== "engagement")
    .map((entry) => {
      const at = stampOf(entry, STAMP_FIELDS.activityLog);
      const userId = userOf(entry);
      // Dedupe repeat pings for the same user+session+minute.
      const key = `${userId}|${entry?.sessionId || ""}|${at ? String(at).slice(0, 16) : ""}`;
      if (seen.has(key)) return null;
      seen.add(key);
      return {
        id: `${userId}-${at}-${entry?.sessionId || ""}`,
        userId,
        at,
        kind: firstString(entry, ["kind"]) || "session",
        sessionId: firstString(entry, ["sessionId"]),
        page: firstString(entry, ["page"]),
      };
    })
    .filter((r) => r && r.at)
    .sort((a, b) => (timeOf(b.at) || 0) - (timeOf(a.at) || 0));
  const firstLoginByStudent = new Map();
  for (const record of records) {
    const at = timeOf(record.at);
    const previous = firstLoginByStudent.get(record.userId);
    if (at !== null && (previous === undefined || at < previous)) firstLoginByStudent.set(record.userId, at);
  }
  return records
    .filter((record) => !range || inRange(record.at, range))
    .map((record) => {
      const firstLogin = firstLoginByStudent.get(record.userId);
      return {
        ...record,
        cohort: range?.from == null
          ? timeOf(record.at) === firstLogin ? "new" : "returning"
          : firstLogin >= range.from ? "new" : "returning",
      };
    });
}

function startOfDay(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function buildLoginAnalytics(items, range = null) {
  const sessions = buildLoginRecords(items, range);
  const uniqueStudents = new Set(sessions.map((s) => s.userId));
  const newStudents = new Set(sessions.filter((session) => session.cohort === "new").map((session) => session.userId));
  const returningStudents = new Set(sessions.filter((session) => session.cohort === "returning").map((session) => session.userId));

  const now = Date.now();
  const dayStart = startOfDay(now);
  const inLast = (ms) => sessions.filter((s) => (timeOf(s.at) || 0) >= now - ms).length;
  const uniqueInLast = (ms) => new Set(
    sessions.filter((s) => (timeOf(s.at) || 0) >= now - ms).map((s) => s.userId)
  ).size;

  // Daily series — covers the selected range (or last 14 days when all-time
  // and there is little data, matching the activity timeline).
  const rangeEndDay = startOfDay(range?.to ?? now);
  const spanDays = range?.from != null ? Math.ceil(((range.to ?? now) - range.from) / DAY_MS) + 1 : 14;
  const days = Math.min(Math.max(spanDays, 14), 366);
  const daily = [];
  for (let d = days - 1; d >= 0; d--) {
    const ds = rangeEndDay - d * DAY_MS;
    const de = ds + DAY_MS;
    const daySessions = sessions.filter((s) => {
      const t = timeOf(s.at);
      return t !== null && t >= ds && t < de;
    });
    daily.push({
      key: isoDayKey(ds),
      label: new Date(ds).toLocaleDateString([], { day: "numeric", month: "short" }),
      sessions: daySessions.length,
      students: new Set(daySessions.map((s) => s.userId)).size,
    });
  }

  // Peak periods: hourly histogram + most active days.
  const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, sessions: 0 }));
  for (const s of sessions) {
    const t = timeOf(s.at);
    if (t !== null) hourly[new Date(t).getHours()].sessions += 1;
  }
  const peakHour = hourly.reduce((best, h) => (h.sessions > best.sessions ? h : best), hourly[0]);
  const sortedDays = [...daily].sort((a, b) => b.sessions - a.sessions).filter((d) => d.sessions > 0);

  return {
    sessions: sessions.length,
    uniqueStudents: uniqueStudents.size,
    newStudents: newStudents.size,
    returningStudents: returningStudents.size,
    today: {
      sessions: sessions.filter((s) => (timeOf(s.at) || 0) >= dayStart).length,
      students: new Set(sessions.filter((s) => (timeOf(s.at) || 0) >= dayStart).map((s) => s.userId)).size,
    },
    last7Days: { sessions: inLast(7 * DAY_MS), students: uniqueInLast(7 * DAY_MS) },
    last30Days: { sessions: inLast(30 * DAY_MS), students: uniqueInLast(30 * DAY_MS) },
    daily,
    hourly,
    peakHour: peakHour.sessions > 0 ? peakHour : null,
    mostActiveDays: sortedDays.slice(0, 3),
    records: sessions,
  };
}

// ---------- course enrollment analytics -----------------------------------------

const ENROLLMENT_SOURCES = [
  ["progress", "moduleId", "Learning module", ["updatedAt"]],
  ["attendance", "subject", "Class", ["updatedAt", "date"]],
  ["interviews", "role", "Interview role", ["createdAt", "date", "updatedAt"]],
];

function cleanCourseName(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return "General";
  return value.replace(/^genie-practice-/i, "").replace(/[-_]+/g, " ").trim() || "General";
}

/**
 * Enrollment = a distinct (user, course) pair. A "course" is any learning
 * area the portal tracks: practice modules, class subjects, interview roles.
 * `enrolledAt` is the first observed engagement; `lastActiveAt` the latest.
 */
export function buildEnrollmentRecords(items, range = null) {
  const enrollments = new Map();
  const ensure = (userId, course, source) => {
    const key = `${userId}\u0000${course}`;
    if (!enrollments.has(key)) {
      enrollments.set(key, { userId, course, source, enrolledAt: null, lastActiveAt: null, sessions: 0 });
    }
    return enrollments.get(key);
  };

  for (const [key, field, source, fields] of ENROLLMENT_SOURCES) {
    for (const item of items[key] || []) {
      const at = stampOf(item, fields);
      if (!at || (range && !inRange(at, range))) continue;
      const userId = userOf(item);
      const course = cleanCourseName(item?.[field]);
      const rec = ensure(userId, course, source);
      const t = timeOf(at);
      if (t !== null) {
        if (rec.enrolledAt === null || t < timeOf(rec.enrolledAt)) rec.enrolledAt = at;
        if (rec.lastActiveAt === null || t > timeOf(rec.lastActiveAt)) rec.lastActiveAt = at;
      }
      rec.sessions += 1;
    }
  }

  return [...enrollments.values()]
    .map((rec, index) => ({ id: `enr-${index}`, ...rec }))
    .sort((a, b) => (timeOf(b.lastActiveAt) || 0) - (timeOf(a.lastActiveAt) || 0));
}

export function buildEnrollmentStats(items, range = null) {
  const records = buildEnrollmentRecords(items, range);
  const courses = new Map();
  for (const rec of records) {
    if (!courses.has(rec.course)) {
      courses.set(rec.course, { name: rec.course, source: rec.source, students: new Set(), enrollments: 0, sessions: 0 });
    }
    const c = courses.get(rec.course);
    c.students.add(rec.userId);
    c.enrollments += 1;
    c.sessions += rec.sessions;
  }
  const totalEnrollments = records.length;
  const list = [...courses.values()]
    .map((c) => ({ ...c, students: c.students.size }))
    .sort((a, b) => b.students - a.students || b.enrollments - a.enrollments);
  for (const course of list) {
    course.enrollmentPct = totalEnrollments ? Math.round((course.enrollments / totalEnrollments) * 1000) / 10 : 0;
  }
  return {
    totalCourses: list.length,
    totalEnrollments,
    uniqueStudents: new Set(records.map((r) => r.userId)).size,
    topCourse: list[0] || null,
    lowestCourse: list.length ? list[list.length - 1] : null,
    courses: list,
  };
}

function sectionName(page) {
  const route = String(page || "").replace(/^#\/?/, "").split(/[/?]/)[0];
  const names = {
    genie: "Genie Bot",
    interview: "AI Mock Interview",
    resume: "Resume Builder",
    smarttools: "Smart Interview Tools",
    usage: "Usage Report",
    guardrails: "AI Safety & Guardrails",
  };
  return names[route] || route || null;
}

export function buildEngagementStats(items, range = null) {
  const sections = new Map();
  const students = new Map();
  for (const event of items.activityLog || []) {
    if (String(event?.kind || "").toLowerCase() !== "engagement") continue;
    const at = stampOf(event, STAMP_FIELDS.activityLog);
    const seconds = Number(event?.durationSeconds);
    const section = sectionName(event?.page);
    if (!section || !Number.isFinite(seconds) || seconds <= 0 || (range && !inRange(at, range))) continue;
    const userId = userOf(event);
    const current = sections.get(section) || { name: section, seconds: 0, sessions: 0, students: new Set() };
    current.seconds += seconds;
    current.sessions += 1;
    current.students.add(userId);
    sections.set(section, current);
    students.set(userId, (students.get(userId) || 0) + seconds);
  }

  const sectionList = [...sections.values()]
    .map((section) => ({ ...section, students: section.students.size, hours: Math.round(section.seconds / 36) / 100 }))
    .sort((a, b) => b.seconds - a.seconds);
  const courseSeconds = new Map();
  for (const interview of items.interviews || []) {
    const at = stampOf(interview, STAMP_FIELDS.interviews);
    const seconds = Number(interview?.durationSeconds);
    const course = cleanCourseName(interview?.role);
    if (!Number.isFinite(seconds) || seconds <= 0 || (range && !inRange(at, range))) continue;
    const current = courseSeconds.get(course) || { name: course, seconds: 0, students: new Set() };
    current.seconds += seconds;
    current.students.add(userOf(interview));
    courseSeconds.set(course, current);
  }
  const courseList = [...courseSeconds.values()]
    .map((course) => ({ ...course, students: course.students.size, hours: Math.round(course.seconds / 36) / 100 }))
    .sort((a, b) => b.seconds - a.seconds);
  const studentDurations = [...students.entries()]
    .map(([userId, seconds]) => ({ userId, seconds, hours: Math.round(seconds / 36) / 100 }))
    .sort((a, b) => b.seconds - a.seconds);
  const totalSeconds = studentDurations.reduce((sum, student) => sum + student.seconds, 0);

  return {
    totalSeconds,
    totalHours: Math.round(totalSeconds / 36) / 100,
    averageSecondsPerStudent: students.size ? Math.round(totalSeconds / students.size) : null,
    averageHoursPerStudent: students.size ? Math.round((totalSeconds / students.size / 36)) / 100 : null,
    students: students.size,
    sections: sectionList,
    mostUsedSection: sectionList[0] || null,
    leastUsedSection: sectionList.length ? sectionList[sectionList.length - 1] : null,
    courses: courseList,
    mostUsedCourse: courseList[0] || null,
    leastUsedCourse: courseList.length ? courseList[courseList.length - 1] : null,
    studentDurations,
  };
}

export function buildEngagementRecords(items, range = null) {
  return (items.activityLog || [])
    .filter((event) => String(event?.kind || "").toLowerCase() === "engagement")
    .filter((event) => Number.isFinite(Number(event?.durationSeconds)) && Number(event.durationSeconds) > 0)
    .filter((event) => !range || inRange(stampOf(event, STAMP_FIELDS.activityLog), range))
    .map((event) => ({
      id: `${userOf(event)}-${event.at}-${event.sessionId || ""}`,
      userId: userOf(event),
      section: sectionName(event.page) || "Other",
      at: stampOf(event, STAMP_FIELDS.activityLog),
      durationSeconds: Math.floor(Number(event.durationSeconds)),
      durationMinutes: Math.round(Number(event.durationSeconds) / 6) / 10,
    }))
    .sort((a, b) => (timeOf(b.at) || 0) - (timeOf(a.at) || 0));
}

// ---------- registered vs free students ------------------------------------------

export function buildStudentComparison(userRecords) {
  const total = userRecords.length;
  const free = userRecords.filter((u) => u.plan === "free").length;
  const paid = userRecords.filter((u) => u.plan === "paid").length;
  const other = total - free - paid;
  const active = userRecords.filter((u) => u.status === "active").length;
  const inactive = total - active;
  const pct = (n) => (total ? Math.round((n / total) * 1000) / 10 : 0);
  return {
    total,
    registered: total,
    free,
    paid,
    unknown: other,
    otherPlans: other,
    active,
    inactive,
    freePct: pct(free),
    paidPct: pct(paid),
    activePct: pct(active),
    inactivePct: pct(inactive),
  };
}

// ---------- activity ---------------------------------------------------------

export function buildActivityRecords(items, range = null) {
  const activity = [];
  const push = (type, label, item, fields, extra = {}) => {
    const at = stampOf(item, fields);
    if (!at || (range && !inRange(at, range))) return;
    const rawScore = item?.overall ?? item?.score;
    activity.push({
      type,
      label,
      userId: userOf(item),
      at,
      score: rawScore !== null && rawScore !== undefined && rawScore !== "" && Number.isFinite(Number(rawScore))
        ? Number(rawScore)
        : null,
      detail: {
        id: item?.interviewId || item?.id || item?.attendanceId || null,
        role: item?.role || null,
        status: item?.status || item?.terminationReason || null,
        mode: item?.mode || null,
        subject: item?.subject || null,
        className: item?.subject || item?.className || null,
        date: item?.date || null,
        period: item?.period || null,
        title: item?.title || null,
        moduleId: item?.moduleId || null,
        durationSeconds: Number.isFinite(Number(item?.durationSeconds)) ? Number(item.durationSeconds) : null,
        report: typeof item?.report === "string" ? item.report.slice(0, 500) : null,
        ...extra,
      },
    });
  };

  for (const i of items.interviews || []) {
    push("interview",
      `Interview ${i?.status === "terminated" || i?.terminationReason ? "terminated" : "completed"} — ${i?.role || "Mock Interview"}`,
      i, STAMP_FIELDS.interviews);
  }
  for (const r of items.resumes || []) {
    push("resume", `Resume saved — ${r?.title || "Untitled"}`, r, STAMP_FIELDS.resumes);
  }
  for (const b of items.banks || []) {
    push("questions", "Question bank generated", b, STAMP_FIELDS.banks);
  }
  for (const p of items.progress || []) {
    const skill = Array.isArray(p?.skillTags) ? p.skillTags[0] : p?.skillTag;
    push(
      "practice",
      p?.kind === "interview-question-practice"
        ? `Interview practice — ${skill || p?.moduleId || "question"}`
        : `Practice updated — ${p?.moduleId || "module"}`,
      p,
      STAMP_FIELDS.progress,
      {
        skillTags: Array.isArray(p?.skillTags) ? p.skillTags : [],
        difficulty: p?.difficulty || null,
        questionCategory: p?.questionCategory || null,
      },
    );
  }
  for (const a of items.attendance || []) {
    push("attendance", `Attendance marked — ${a?.subject || "class"} on ${a?.date || ""}`, a, STAMP_FIELDS.attendance);
  }
  for (const s of items.settings || []) {
    if (s?.plan || s?.subscription) {
      push("subscription", `Subscription updated — ${s.plan || s.subscription} plan`, s, STAMP_FIELDS.settings);
    }
  }
  for (const e of items.activityLog || []) {
    const isEngagement = String(e?.kind || "").toLowerCase() === "engagement";
    push(
      isEngagement ? "engagement" : "login",
      isEngagement ? `Section time — ${sectionName(e?.page) || "Portal"}` : `Portal session — ${e?.kind || "login"}`,
      e,
      STAMP_FIELDS.activityLog,
      { sessionId: e?.sessionId || null, page: e?.page || null, durationSeconds: e?.durationSeconds || null }
    );
  }

  activity.sort((a, b) => (timeOf(b.at) || 0) - (timeOf(a.at) || 0));
  return activity;
}

export function buildSkillScoreRecords(progress = []) {
  const scores = new Map();
  for (const record of progress) {
    if (record?.kind !== "interview-question-practice") continue;
    const rawScore = record.score ?? record.overall;
    if (rawScore === null || rawScore === undefined || rawScore === "" || !Number.isFinite(Number(rawScore))) continue;
    const tags = [...new Set((Array.isArray(record.skillTags) ? record.skillTags : [record.skillTag])
      .filter((tag) => typeof tag === "string" && tag.trim())
      .map((tag) => tag.trim()))];
    for (const skill of tags) {
      const current = scores.get(skill) || {
        skill,
        attempts: 0,
        totalScore: 0,
        bestScore: null,
        lastScore: null,
        lastAt: null,
        students: new Set(),
      };
      const score = Math.max(0, Math.min(100, Number(rawScore)));
      current.attempts += 1;
      current.totalScore += score;
      current.bestScore = current.bestScore === null ? score : Math.max(current.bestScore, score);
      if (!current.lastAt || (timeOf(record.updatedAt) || 0) > (timeOf(current.lastAt) || 0)) {
        current.lastAt = record.updatedAt || null;
        current.lastScore = score;
      }
      current.students.add(userOf(record));
      scores.set(skill, current);
    }
  }
  return [...scores.values()]
    .map(({ totalScore, students, ...record }) => ({
      ...record,
      averageScore: Math.round((totalScore / record.attempts) * 10) / 10,
      students: students.size,
    }))
    .sort((left, right) => right.averageScore - left.averageScore || right.attempts - left.attempts);
}

// ---------- stats assembly ----------------------------------------------------

function isoDayKey(t) {
  // Local-timezone YYYY-MM-DD — must match how the frontend parses the key
  // back into a local date (new Date(`${key}T00:00:00`)).
  const d = new Date(t);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

export function buildRegistrationGrowth(userRecords, days = 14) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const growth = [];
  for (let d = days - 1; d >= 0; d--) {
    const dayStart = todayStart.getTime() - d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    growth.push({
      key: isoDayKey(dayStart),
      label: new Date(dayStart).toLocaleDateString([], { day: "numeric", month: "short" }),
      count: userRecords.filter((u) => {
        const t = timeOf(u.registeredAt);
        return t !== null && t >= dayStart && t < dayEnd;
      }).length,
    });
  }
  return growth;
}

function scopeUsageItems(items, range, filters = {}) {
  const allItems = {
    interviews: items.interviews || [],
    resumes: items.resumes || [],
    banks: items.banks || [],
    progress: items.progress || [],
    attendance: items.attendance || [],
    settings: items.settings || [],
    activityLog: items.activityLog || [],
  };
  const normalized = (value) => String(value ?? "").trim().toLowerCase();
  const allUsers = buildUserRecords(allItems);
  const query = normalized(filters.student);
  let selectedUsers = allUsers.filter((user) =>
    (!query || [user.userId, user.name, user.email].some((value) => normalized(value).includes(query))) &&
    (!filters.plan || user.plan === filters.plan) &&
    (!filters.status || user.status === filters.status)
  );
  const requestedCourse = typeof filters.course === "string" ? filters.course.trim() : "";
  if (requestedCourse) {
    const enrolledUserIds = new Set(
      buildEnrollmentRecords(allItems, range)
        .filter((record) => record.course === requestedCourse)
        .map((record) => record.userId)
    );
    selectedUsers = selectedUsers.filter((user) => enrolledUserIds.has(user.userId));
  }
  const userIds = new Set(selectedUsers.map((user) => user.userId));
  const scoped = Object.fromEntries(
    Object.entries(allItems).map(([key, records]) => [
      key,
      records.filter((record) => userIds.has(userOf(record))),
    ])
  );
  return { items: scoped, users: selectedUsers, allUsers, allItems, requestedCourse };
}

function filterCourseItems(items, course) {
  if (!course) return items;
  return {
    ...items,
    progress: items.progress.filter((item) => cleanCourseName(item?.moduleId) === course),
    attendance: items.attendance.filter((item) =>
      cleanCourseName(item?.subject || item?.className || item?.course) === course
    ),
    interviews: items.interviews.filter((item) =>
      cleanCourseName(item?.role || item?.position || item?.jobRole) === course
    ),
  };
}

export function buildUsageStats(items, range = null, filters = {}) {
  const scope = scopeUsageItems(items, range, filters);
  const allItems = scope.items;
  const allUserRecords = scope.users;

  const inR = (item, key) => !range || inRange(stampOf(item, STAMP_FIELDS[key]), range);

  // Users — all-time identity, but counts reflect the selected range.
  const rangedItems = {
    interviews: allItems.interviews.filter((i) => inR(i, "interviews")),
    resumes: allItems.resumes.filter((i) => inR(i, "resumes")),
    banks: allItems.banks.filter((i) => inR(i, "banks")),
    progress: allItems.progress.filter((i) => inR(i, "progress")),
    attendance: allItems.attendance.filter((i) => inR(i, "attendance")),
    settings: allItems.settings.filter((i) => inR(i, "settings")),
    activityLog: allItems.activityLog.filter((i) => inR(i, "activityLog")),
  };
  const users = {
    total: allUserRecords.length,
    free: allUserRecords.filter((u) => u.plan === "free").length,
    paid: allUserRecords.filter((u) => u.plan === "paid").length,
    unknown: allUserRecords.filter((u) => u.plan === "unknown").length,
  };

  const subscriptionStats = { free: 0, active: 0, expired: 0, cancelled: 0, unknown: 0 };
  for (const u of buildSubscriptionRecords(allItems, null)) {
    const s = u.paymentStatus === "free" ? "free" : u.paymentStatus;
    if (s in subscriptionStats) subscriptionStats[s] += 1;
    else subscriptionStats.unknown += 1;
  }

  const listeners = buildListenerRecords(allItems, range);
  const listenerUsers = new Set(listeners.map((l) => l.userId));
  const listenerHours = listeners.reduce((sum, l) => sum + (l.hours || 0), 0);
  const dayAgo = Date.now() - DAY_MS;
  const activeListeners = new Set(
    listeners.filter((l) => (timeOf(l.recordedAt) || 0) >= dayAgo).map((l) => l.userId)
  );

  const voiceUsers = new Set(
    allItems.interviews
      .filter((i) => ["voice", "video"].includes(String(i?.mode || "").toLowerCase()))
      .map(userOf)
  );

  const metrics = {
    interviews: rangedItems.interviews.length,
    resumes: rangedItems.resumes.length,
    questionBanks: rangedItems.banks.length,
    practiceModules: rangedItems.progress.length,
    attendanceRecords: rangedItems.attendance.length,
  };
  const skillScores = buildSkillScoreRecords(rangedItems.progress);

  const scored = rangedItems.interviews.filter((i) => Number.isFinite(Number(i?.overall)));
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

  const reviewRecords = buildReviewRecords(allItems, range);
  const feedback = reviewRecords.slice(0, 8).map((r) => ({
    id: r.id,
    role: r.role,
    score: r.score,
    stars: r.stars,
    sentiment: r.sentiment,
    date: r.date,
    snippet: r.text.slice(0, 220),
  }));

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const timeline = [];
  for (let d = 13; d >= 0; d--) {
    const dayStart = todayStart.getTime() - d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    const inDay = (iso) => {
      const t = timeOf(iso);
      return t !== null && t >= dayStart && t < dayEnd;
    };
    timeline.push({
      date: isoDayKey(dayStart),
      interviews: allItems.interviews.filter((i) => inDay(stampOf(i, STAMP_FIELDS.interviews))).length,
      resumes: allItems.resumes.filter((i) => inDay(stampOf(i, STAMP_FIELDS.resumes))).length,
      practice: allItems.progress.filter((i) => inDay(stampOf(i, STAMP_FIELDS.progress))).length,
      attendance: allItems.attendance.filter((i) => inDay(stampOf(i, STAMP_FIELDS.attendance))).length,
    });
  }

  const activity = buildActivityRecords(allItems, range);

  const classEngagement = buildClassEngagement(listeners);

  const loginAnalytics = buildLoginAnalytics(allItems, range);
  const enrollmentItems = filterCourseItems(allItems, scope.requestedCourse);
  const enrollmentStats = buildEnrollmentStats(enrollmentItems, range);
  const studentComparison = buildStudentComparison(allUserRecords);
  const engagement = buildEngagementStats(allItems, range);
  const allEnrollmentStats = buildEnrollmentStats(scope.allItems, range);

  return {
    users,
    subscriptionStats,
    voiceVideoUsers: voiceUsers.size,
    listeners: {
      totalListeners: listenerUsers.size,
      sessions: listeners.length,
      hours: Math.round(listenerHours * 100) / 100,
      activeNow: activeListeners.size,
    },
    logins: {
      sessions: loginAnalytics.sessions,
      uniqueStudents: loginAnalytics.uniqueStudents,
      newStudents: loginAnalytics.newStudents,
      returningStudents: loginAnalytics.returningStudents,
      today: loginAnalytics.today,
      last7Days: loginAnalytics.last7Days,
      last30Days: loginAnalytics.last30Days,
      daily: loginAnalytics.daily,
      hourly: loginAnalytics.hourly,
      peakHour: loginAnalytics.peakHour,
      mostActiveDays: loginAnalytics.mostActiveDays,
    },
    enrollments: {
      totalCourses: enrollmentStats.totalCourses,
      totalEnrollments: enrollmentStats.totalEnrollments,
      uniqueStudents: enrollmentStats.uniqueStudents,
      topCourse: enrollmentStats.topCourse,
      lowestCourse: enrollmentStats.lowestCourse,
      courses: enrollmentStats.courses,
    },
    studentComparison,
    engagement,
    filterOptions: {
      courses: allEnrollmentStats.courses.map((course) => course.name),
      students: scope.allUsers.map((user) => ({
        value: user.userId,
        label: user.name ? `${user.name} (${user.userId})` : user.userId,
      })),
    },
    metrics,
    skillScores,
    ratings,
    feedback,
    timeline,
    classEngagement: classEngagement.slice(0, 8),
    registrationGrowth: buildRegistrationGrowth(allUserRecords, 14),
    activity: activity.slice(0, 50),
    activityTotal: activity.length,
  };
}

// ---------- records API --------------------------------------------------------

export const RECORD_TYPES = {
  // Users and subscriptions are all-time identities — the dashboard cards
  // count them across all data, so drill-downs must match. Time-series
  // types (listeners, reviews, activity) respect the selected range.
  users: {
    label: "Registered users",
    allTime: true,
    build: (items, range) => buildUserRecords(
      {
        interviews: (items.interviews || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.interviews), range)),
        resumes: (items.resumes || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.resumes), range)),
        banks: (items.banks || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.banks), range)),
        progress: (items.progress || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.progress), range)),
        attendance: (items.attendance || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.attendance), range)),
        settings: (items.settings || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.settings), range)),
        activityLog: (items.activityLog || []).filter((i) => !range || inRange(stampOf(i, STAMP_FIELDS.activityLog), range)),
      },
      null
    ),
  },
  logins: {
    label: "Login sessions",
    build: (items, range) => buildLoginRecords(items, range),
  },
  enrollments: {
    label: "Course enrollments",
    build: (items, range) => buildEnrollmentRecords(items, range),
  },
  subscriptions: {
    label: "Subscriptions",
    allTime: true,
    build: (items, range) => buildSubscriptionRecords(items, range),
  },
  listeners: {
    label: "Class listeners",
    build: (items, range) => buildListenerRecords(items, range),
  },
  reviews: {
    label: "Reviews & ratings",
    build: (items, range) => buildReviewRecords(items, range),
  },
  activity: {
    label: "Activity",
    build: (items, range) => buildActivityRecords(items, range),
  },
  engagement: {
    label: "Student engagement duration",
    build: (items, range) => buildEngagementRecords(items, range),
  },
};

export function buildUsageRecords(items, type, range = null, filters = {}) {
  const def = RECORD_TYPES[type];
  if (!def) return null;
  const scope = scopeUsageItems(items, range, filters);
  const records = def.build(scope.items, def.allTime ? null : range);
  return type === "enrollments" && scope.requestedCourse
    ? records.filter((record) => record.course === scope.requestedCourse)
    : records;
}

/** Client/server-side table helpers: search, sort, paginate. */
export function filterSortPaginate(records, { q = "", sortKey = null, sortDir = "desc", page = 1, pageSize = 10 } = {}) {
  let out = records;
  if (q && q.trim()) {
    const needle = q.trim().toLowerCase();
    out = out.filter((r) =>
      Object.values(r).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(needle))
    );
  }
  if (sortKey) {
    const dir = sortDir === "asc" ? 1 : -1;
    out = [...out].sort((a, b) => {
      const av = a?.[sortKey];
      const bv = b?.[sortKey];
      const at = timeOf(av);
      const bt = timeOf(bv);
      if (at !== null || bt !== null) return ((at ?? 0) - (bt ?? 0)) * dir;
      const as = String(av ?? "").toLowerCase();
      const bs = String(bv ?? "").toLowerCase();
      return as.localeCompare(bs) * dir;
    });
  }
  const total = out.length;
  const size = Math.max(1, Math.min(200, Number(pageSize) || 10));
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Number(page) || 1), pages);
  return {
    records: out.slice((current - 1) * size, current * size),
    total,
    page: current,
    pageSize: size,
    pages,
  };
}

export function recordsToCsv(records, columns) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => esc(c.label)).join(",");
  const rows = records.map((r) => columns.map((c) => esc(typeof c.value === "function" ? c.value(r) : r[c.key])).join(","));
  return "\uFEFF" + [header, ...rows].join("\n");
}
