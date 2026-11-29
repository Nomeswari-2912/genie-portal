// Attendance record store — persisted in localStorage.
// Records are the single source of truth for every attendance feature.

export const ATTENDANCE_KEY = "genie-attendance-records-v1";
export const CORRECTIONS_KEY = "genie-attendance-corrections-v1";
export const ALERTS_KEY = "genie-attendance-alerts-v1";

export const SUBJECTS = ["Programming", "Mathematics", "Physics", "English", "Chemistry"];
export const STATUSES = ["present", "absent", "late", "leave", "holiday"];
export const TARGETS = [75, 80, 85];

// Weekday -> subject rotation (Mon..Sun). Weekend days have no class.
const WEEKDAY_SUBJECT = ["Programming", "Mathematics", "Physics", "English", "Chemistry", null, null];

const MONTH_DEFS = [
  { key: "Sep", name: "September", year: 2027, month: 8, statuses: { 2: "present", 3: "present", 4: "late", 5: "present", 6: "late", 9: "present", 10: "present", 11: "present", 12: "late", 13: "present", 16: "present", 17: "late", 18: "present", 19: "absent", 20: "present", 23: "present", 24: "present", 25: "late", 26: "present", 27: "absent", 30: "present" } },
  { key: "Oct", name: "October", year: 2027, month: 9, statuses: { 1: "present", 2: "present", 3: "present", 4: "late", 5: "late", 8: "present", 9: "present", 10: "present", 11: "late", 12: "late", 15: "present", 16: "late", 17: "present", 18: "late", 19: "late", 22: "present", 23: "present", 24: "absent", 25: "absent", 28: "present", 29: "late", 30: "absent", 31: "present" } },
  { key: "Nov", name: "November", year: 2027, month: 10, statuses: { 1: "present", 4: "present", 5: "present", 6: "present", 7: "present", 8: "present", 11: "present", 12: "present", 13: "present", 14: "present", 15: "present", 18: "present", 19: "present", 20: "present", 21: "present", 22: "present", 25: "present", 26: "present", 27: "present", 28: "present", 29: "present" } },
  { key: "Dec", name: "December", year: 2027, month: 11, statuses: { 2: "present", 3: "present", 4: "late", 5: "present", 6: "present", 9: "present", 10: "present", 11: "present", 12: "late", 13: "present", 16: "present", 17: "present", 18: "present", 19: "absent", 20: "present", 23: "present", 24: "late", 26: "present", 27: "present", 30: "present", 31: "present" } },
];

export const MONTHS = MONTH_DEFS;

function dateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function seedRecords() {
  const records = [];
  for (const def of MONTH_DEFS) {
    for (const [dayStr, status] of Object.entries(def.statuses)) {
      const day = Number(dayStr);
      const date = new Date(def.year, def.month, day);
      const weekday = (date.getDay() + 6) % 7; // Mon=0
      const subject = WEEKDAY_SUBJECT[weekday];
      if (!subject) continue; // weekend — no class
      records.push({
        id: `${dateKey(def.year, def.month, day)}-${subject}`,
        date: dateKey(def.year, def.month, day),
        monthKey: def.key,
        semester: "Semester 1 · 2027/28",
        subject,
        status, // present | absent | late
        period: "09:00–10:00",
        recordedAt: new Date().toISOString(),
      });
    }
  }
  return records;
}

export function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(ATTENDANCE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch { /* fall through to seed */ }
  const seeded = seedRecords();
  saveRecords(seeded);
  return seeded;
}

export function saveRecords(records) {
  try {
    localStorage.setItem(ATTENDANCE_KEY, JSON.stringify(records));
  } catch { /* storage unavailable */ }
}

export function loadCorrections() {
  try {
    const saved = JSON.parse(localStorage.getItem(CORRECTIONS_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveCorrections(list) {
  try {
    localStorage.setItem(CORRECTIONS_KEY, JSON.stringify(list.slice(0, 200)));
  } catch { /* ignore */ }
}

export function loadAlerts() {
  try {
    const saved = JSON.parse(localStorage.getItem(ALERTS_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveAlerts(list) {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(list.slice(0, 200)));
  } catch { /* ignore */ }
}

// ---------- Calculations ----------

// Attendance % counts present+late as attended.
export function isAttended(status) {
  return status === "present" || status === "late";
}

export function pct(attended, total) {
  return total ? Math.round((attended / total) * 100) : null;
}

export function subjectStats(records, semester = null) {
  const filtered = semester ? records.filter((r) => r.semester === semester) : records;
  const map = new Map();
  for (const record of filtered) {
    if (!map.has(record.subject)) map.set(record.subject, []);
    map.get(record.subject).push(record);
  }
  return [...map.entries()].map(([subject, rows]) => {
    const total = rows.length;
    const attended = rows.filter((r) => isAttended(r.status)).length;
    const absent = rows.filter((r) => r.status === "absent").length;
    const late = rows.filter((r) => r.status === "late").length;
    return { subject, total, attended, absent, late, percent: pct(attended, total) };
  }).sort((a, b) => a.percent - b.percent);
}

export function overallStats(records, monthKeys = null) {
  const filtered = monthKeys ? records.filter((r) => monthKeys.includes(r.monthKey)) : records;
  const total = filtered.length;
  const attended = filtered.filter((r) => isAttended(r.status)).length;
  const absent = filtered.filter((r) => r.status === "absent").length;
  const late = filtered.filter((r) => r.status === "late").length;
  const leave = filtered.filter((r) => r.status === "leave").length;
  const holiday = filtered.filter((r) => r.status === "holiday").length;
  return { total, attended, absent, late, leave, holiday, percent: pct(attended, total) };
}

export function monthlyTrend(records) {
  const order = MONTHS.map((m) => m.key);
  return order.map((key) => {
    const rows = records.filter((r) => r.monthKey === key);
    const attended = rows.filter((r) => isAttended(r.status)).length;
    return { month: key, total: rows.length, attended, absent: rows.filter((r) => r.status === "absent").length, late: rows.filter((r) => r.status === "late").length, percent: pct(attended, rows.length) || 0 };
  });
}

export function semesterComparison(records) {
  const semesters = [...new Set(records.map((r) => r.semester))];
  return semesters.map((semester) => {
    const stats = overallStats(records.filter((r) => r.semester === semester));
    return { semester, ...stats };
  });
}

// Records for a specific calendar day.
export function dayRecords(records, monthKey, day) {
  const def = MONTHS.find((m) => m.key === monthKey);
  if (!def) return [];
  const key = dateKey(def.year, def.month, day);
  return records.filter((r) => r.date === key);
}

// ---------- Predictions ----------
// Assumes every future scheduled class is attended unless noted.
// neededConsecutive: extra attended classes required so (A+x)/(T+x) >= target
// canMiss: extra classes that may be missed while (A)/(T+m) >= target
export function predict(records, subject, targetPercent) {
  const rows = subject ? records.filter((r) => r.subject === subject) : records;
  const total = rows.length;
  const attended = rows.filter((r) => isAttended(r.status)).length;
  const current = pct(attended, total);
  if (current === null) return null;
  const p = targetPercent / 100;
  let neededConsecutive = 0;
  if (current < targetPercent) {
    // smallest x with (attended + x) / (total + x) >= p
    neededConsecutive = Math.max(0, Math.ceil((p * total - attended) / (1 - p)));
  }
  // largest m with attended / (total + m) >= p  (all future classes missed)
  const canMiss = Math.max(0, Math.floor(attended / p - total));
  return { total, attended, current, targetPercent, neededConsecutive, canMiss };
}

// ---------- Alerts ----------

export function attendanceAlerts(records, threshold = 75) {
  return subjectStats(records)
    .filter((s) => s.percent !== null && s.percent < threshold)
    .map((s) => ({
      id: `low-${s.subject}`,
      type: "low-attendance",
      subject: s.subject,
      percent: s.percent,
      message: `${s.subject} attendance is ${s.percent}% — below the ${threshold}% requirement.`,
      date: new Date().toISOString(),
    }));
}

// ---------- Reports ----------

export function recordsToCSV(rows, title) {
  const header = ["Date", "Month", "Semester", "Subject", "Status", "Period"];
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [header.map(escape).join(",")];
  for (const r of rows) {
    lines.push([r.date, r.monthKey, r.semester, r.subject, r.status, r.period].map(escape).join(","));
  }
  return `\uFEFF${lines.join("\n")}`;
}

export function downloadCSV(rows, filename) {
  const blob = new Blob([recordsToCSV(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openPrintReport({ title, subtitle, rows, summary }) {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) return;
  const body = rows.map((r) => `<tr><td>${r.date}</td><td>${r.subject}</td><td>${r.semester}</td><td style="text-transform:capitalize">${r.status}</td><td>${r.period}</td></tr>`).join("");
  const summaryHtml = summary.map(([k, v]) => `<div class="sum"><b>${k}:</b> ${v}</div>`).join("");
  printWindow.document.write(`<!doctype html><html><head><title>${title}</title><style>
    body{font-family:Arial,sans-serif;padding:32px;color:#1f2937}
    h1{font-size:22px;margin:0 0 4px} .sub{color:#6b7280;font-size:13px;margin-bottom:18px}
    .sum{display:inline-block;margin:0 18px 10px 0;font-size:14px}
    table{width:100%;border-collapse:collapse;font-size:12.5px}
    th,td{border:1px solid #ddd;padding:7px 10px;text-align:left}
    th{background:#f3f0fc}
  </style></head><body>
    <h1>${title}</h1><div class="sub">${subtitle} · Generated ${new Date().toLocaleString()}</div>
    <div>${summaryHtml}</div>
    <table><thead><tr><th>Date</th><th>Subject</th><th>Semester</th><th>Status</th><th>Period</th></tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=function(){window.print()}<\/script>
  </body></html>`);
  printWindow.document.close();
}
