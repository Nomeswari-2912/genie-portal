// Builds Usage Report stats AND drill-down records from browser localStorage
// when DynamoDB is offline. Feeds the same shared/usageModel.js builders the
// backend uses, so local and server numbers always match.

import {
  buildUsageStats,
  buildUsageRecords,
  makeRange,
  RECORD_TYPES,
} from "../../shared/usageModel.js";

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

const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);

// Convert localStorage payloads into the plain-record "items" shape the
// shared usage model consumes (same shape DynamoDB scans return).
export function collectLocalUsageItems() {
  const interviews = parseJson("genie-interview-history", []);
  const resumes = parseJson("genie-resume-builder-resumes", []);

  const banks = [];
  const progress = [];
  const attendance = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const value = parseJson(key, null);
    if (value === null || value === undefined) continue;

    if (key.startsWith("genie-interview-questions-")) {
      for (const entry of asArray(value)) {
        banks.push({ userId: "default-user", ...(typeof entry === "object" ? entry : {}), createdAt: stampOf(entry, ["createdAt", "updatedAt"]) || key });
      }
    } else if (key.startsWith("genie-practice-")) {
      for (const entry of asArray(value)) {
        progress.push({
          userId: "default-user",
          ...(typeof entry === "object" ? entry : {}),
          moduleId: (typeof entry === "object" && entry?.moduleId) || key.replace("genie-practice-", ""),
          updatedAt: stampOf(entry, ["updatedAt", "timestamp"]) || key,
        });
      }
    } else if (key.startsWith("genie-attendance-")) {
      // attendanceStore keeps an ARRAY of class records per key.
      for (const entry of asArray(value)) {
        if (typeof entry !== "object" || entry === null) continue;
        attendance.push({
          userId: "default-user",
          ...entry,
          date: entry.date || stampOf(entry, ["recordedAt", "updatedAt"])?.slice?.(0, 10) || key.slice("genie-attendance-".length),
          updatedAt: entry.recordedAt || entry.updatedAt || stampOf(entry, ["date"]) || key,
        });
      }
    }
  }

  const settingsRaw = parseJson("genie-interview-settings", null);
  const activityLog = parseJson("genie-activity-log", []);
  return {
    interviews: Array.isArray(interviews) ? interviews : [],
    resumes: Array.isArray(resumes) ? resumes : [],
    banks,
    progress,
    attendance,
    settings: settingsRaw && typeof settingsRaw === "object" ? [settingsRaw] : [],
    activityLog: Array.isArray(activityLog) ? activityLog : [],
  };
}

// range: same semantics as the backend — null = all time, otherwise
// { from, to } ms timestamps or { days, from, to } query-style input.
export function resolveLocalRange(range) {
  if (range == null) return null;
  if (typeof range === "number") return makeRange({ days: range });
  if (range.days || range.from || range.to) return makeRange(range);
  return range; // already { from, to }
}

export function buildLocalUsageStats(range = null, filters = {}) {
  const resolved = resolveLocalRange(range);
  const items = collectLocalUsageItems();
  const stats = buildUsageStats(items, resolved, filters);
  return {
    generatedAt: new Date().toISOString(),
    dbOnline: false,
    localOnly: true,
    ...stats,
  };
}

export function buildLocalUsageRecords(type, range = null, filters = {}) {
  if (!RECORD_TYPES[type]) return null;
  const resolved = resolveLocalRange(range);
  return buildUsageRecords(collectLocalUsageItems(), type, resolved, filters);
}
