import React, { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api.js";
import { buildLocalUsageStats } from "../localUsageStats.js";
import UsageDetailModal, { formatDateTime, formatDate } from "./usage/UsageDetailModal.jsx";

const DAY_MS = 86400000;

const RANGE_PRESETS = [
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 Days" },
  { value: "month", label: "Last 30 Days" },
  { value: "quarter", label: "This Quarter" },
  { value: "year", label: "This Year" },
  { value: "custom", label: "Custom" },
  { value: "all", label: "All time" },
];

const ACTIVITY_META = {
  interview: { icon: "🎤", label: "Interview" },
  resume: { icon: "📄", label: "Resume" },
  questions: { icon: "❓", label: "Questions" },
  practice: { icon: "🧠", label: "Practice" },
  attendance: { icon: "📅", label: "Attendance" },
  subscription: { icon: "💳", label: "Subscription" },
  login: { icon: "🔑", label: "Login" },
};

const STAR_LABELS = { 1: "★", 2: "★★", 3: "★★★", 4: "★★★★", 5: "★★★★★" };

function Badge({ value, map }) {
  const label = map?.[value] ?? value ?? "—";
  return <span className={`usage-badge usage-badge--${String(value).toLowerCase()}`}>{label}</span>;
}

function StatCard({ label, value, sub, tone, onClick }) {
  return (
    <article
      className={`usage-stat ${tone ? `usage-stat--${tone}` : ""} ${onClick ? "usage-stat--clickable" : ""}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } } : undefined}
    >
      <span className="usage-stat-label">{label}</span>
      <strong className="usage-stat-value">{value ?? "—"}</strong>
      {sub && <span className="usage-stat-sub">{sub}</span>}
    </article>
  );
}

// ---------- charts (all clickable) -------------------------------------------

function TimelineChart({ timeline, onDayClick }) {
  const max = Math.max(1, ...timeline.map((d) => d.interviews + d.resumes + d.practice + d.attendance));
  return (
    <div className="usage-chart" role="img" aria-label="Daily activity for the last 14 days">
      {timeline.map((day) => {
        const total = day.interviews + day.resumes + day.practice + day.attendance;
        const height = Math.round((total / max) * 100);
        return (
          <button
            type="button"
            className="usage-chart-col usage-chart-col--btn"
            key={day.date}
            title={`${day.date}: ${total} events — click for details`}
            onClick={() => onDayClick?.(day)}
          >
            <span className="usage-chart-bar" style={{ height: `${Math.max(height, total ? 6 : 2)}%` }}>
              <span style={{ height: `${(day.interviews / Math.max(total, 1)) * 100}%` }} className="seg-interviews" />
              <span style={{ height: `${(day.resumes / Math.max(total, 1)) * 100}%` }} className="seg-resumes" />
              <span style={{ height: `${(day.practice / Math.max(total, 1)) * 100}%` }} className="seg-practice" />
              <span style={{ height: `${(day.attendance / Math.max(total, 1)) * 100}%` }} className="seg-attendance" />
            </span>
            <span className="usage-chart-day">{day.date.slice(5)}</span>
          </button>
        );
      })}
      <div className="usage-chart-legend">
        <span><i className="seg-interviews" />Interviews</span>
        <span><i className="seg-resumes" />Resumes</span>
        <span><i className="seg-practice" />Practice</span>
        <span><i className="seg-attendance" />Attendance</span>
      </div>
    </div>
  );
}

function PlanDonut({ users, onPlanClick }) {
  const total = Math.max(1, users.total);
  const freePct = (users.free / total) * 100;
  const paidPct = (users.paid / total) * 100;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="usage-donut-wrap">
      <svg className="usage-donut" viewBox="0 0 120 120" role="img" aria-label={`Free ${users.free}, paid ${users.paid}`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#eceaf1" strokeWidth="14" />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke="#7658d5" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${(freePct / 100) * circumference} ${circumference}`}
          transform="rotate(-90 60 60)"
          style={{ cursor: "pointer" }}
          onClick={() => onPlanClick?.("free")}
        />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke="#34d399" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${(paidPct / 100) * circumference} ${circumference}`}
          strokeDashoffset={`${-(freePct / 100) * circumference}`}
          transform="rotate(-90 60 60)"
          style={{ cursor: "pointer" }}
          onClick={() => onPlanClick?.("paid")}
        />
        <text x="60" y="57" textAnchor="middle" className="usage-donut-total">{users.total}</text>
        <text x="60" y="72" textAnchor="middle" className="usage-donut-sub">users</text>
      </svg>
      <div className="usage-donut-legend">
        <button type="button" className="usage-legend-btn" onClick={() => onPlanClick?.("free")}>
          <i className="dot-free" />Free plan — {users.free}
        </button>
        <button type="button" className="usage-legend-btn" onClick={() => onPlanClick?.("paid")}>
          <i className="dot-paid" />Paid plan — {users.paid}
        </button>
      </div>
    </div>
  );
}

function ScoreDistribution({ distribution, onBucketClick }) {
  const max = Math.max(1, ...distribution);
  const labels = ["0–20", "21–40", "41–60", "61–80", "81–100"];
  return (
    <div className="usage-dist">
      {distribution.map((count, i) => (
        <button
          type="button"
          className="usage-dist-row usage-dist-row--btn"
          key={labels[i]}
          onClick={() => onBucketClick?.(i)}
          title="Click to view reviews in this score range"
        >
          <span className="usage-dist-label">{labels[i]}</span>
          <span className="usage-dist-track">
            <span className="usage-dist-fill" style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className="usage-dist-count">{count}</span>
        </button>
      ))}
    </div>
  );
}

function ClassEngagementChart({ classes, onClassClick }) {
  if (!classes?.length) {
    return <p className="usage-empty">No class attendance recorded in this range.</p>;
  }
  const max = Math.max(1, ...classes.map((c) => c.sessions));
  return (
    <div className="usage-class-chart">
      {classes.map((c) => (
        <button
          type="button"
          className="usage-class-row"
          key={c.name}
          onClick={() => onClassClick?.(c)}
          title={`${c.name}: ${c.sessions} sessions, ${c.listeners} listeners — click for details`}
        >
          <span className="usage-class-name">{c.name}</span>
          <span className="usage-class-track">
            <span className="usage-class-fill" style={{ width: `${(c.sessions / max) * 100}%` }} />
          </span>
          <span className="usage-class-meta">
            {c.sessions} sessions · {c.listeners} listeners{c.hoursKnown ? ` · ${c.hours}h` : ""}
          </span>
        </button>
      ))}
    </div>
  );
}

function RegistrationGrowthChart({ growth, onDayClick }) {
  const max = Math.max(1, ...growth.map((d) => d.count));
  return (
    <div className="usage-chart usage-growth-chart" role="img" aria-label="User registrations per day">
      {growth.map((day) => (
        <button
          type="button"
          className="usage-chart-col usage-chart-col--btn"
          key={day.key}
          title={`${day.key}: ${day.count} registration${day.count === 1 ? "" : "s"} — click for users`}
          onClick={() => onDayClick?.(day)}
        >
          <span
            className="usage-chart-bar usage-growth-bar"
            style={{ height: `${Math.max((day.count / max) * 100, day.count ? 6 : 2)}%` }}
          />
          <span className="usage-chart-day">{day.label}</span>
        </button>
      ))}
    </div>
  );
}

function LoginActivityChart({ daily, onDayClick }) {
  if (!daily?.length) {
    return <p className="usage-empty">No login sessions recorded yet. Sessions are tracked automatically each time the portal is opened.</p>;
  }
  const max = Math.max(1, ...daily.map((d) => d.sessions));
  return (
    <div className="usage-chart" role="img" aria-label="Login sessions per day">
      {daily.map((day) => (
        <button
          type="button"
          className="usage-chart-col usage-chart-col--btn"
          key={day.key}
          title={`${day.key}: ${day.sessions} session${day.sessions === 1 ? "" : "s"} · ${day.students} student${day.students === 1 ? "" : "s"} — click for details`}
          onClick={() => onDayClick?.(day)}
        >
          <span
            className="usage-chart-bar usage-login-bar"
            style={{ height: `${Math.max((day.sessions / max) * 100, day.sessions ? 6 : 2)}%` }}
          />
          <span className="usage-chart-day">{day.label}</span>
        </button>
      ))}
    </div>
  );
}

function HourlyPeakChart({ hourly, peakHour }) {
  if (!hourly?.some((h) => h.sessions > 0)) {
    return <p className="usage-empty">No session timing data yet.</p>;
  }
  const max = Math.max(1, ...hourly.map((h) => h.sessions));
  return (
    <div className="usage-hourly" role="img" aria-label="Sessions by hour of day">
      {hourly.map((h) => (
        <div
          className={`usage-hourly-col ${peakHour && h.hour === peakHour.hour ? "is-peak" : ""}`}
          key={h.hour}
          title={`${String(h.hour).padStart(2, "0")}:00 — ${h.sessions} session${h.sessions === 1 ? "" : "s"}`}
        >
          <span className="usage-hourly-bar" style={{ height: `${Math.max((h.sessions / max) * 100, h.sessions ? 8 : 2)}%` }} />
          {h.hour % 3 === 0 && <span className="usage-hourly-label">{h.hour}</span>}
        </div>
      ))}
      {peakHour && (
        <p className="usage-peak-note">Peak: <strong>{String(peakHour.hour).padStart(2, "0")}:00–{String((peakHour.hour + 1) % 24).padStart(2, "0")}:00</strong> ({peakHour.sessions} sessions)</p>
      )}
    </div>
  );
}

function EnrollmentChart({ courses, onCourseClick }) {
  if (!courses?.length) {
    return <p className="usage-empty">No course enrollments recorded in this range.</p>;
  }
  const max = Math.max(1, ...courses.map((c) => c.students));
  return (
    <div className="usage-class-chart">
      {courses.map((c, index) => (
        <button
          type="button"
          className={`usage-class-row ${index === 0 ? "usage-class-row--top" : ""}`}
          key={c.name}
          onClick={() => onCourseClick?.(c)}
          title={`${c.name}: ${c.students} enrolled · ${c.enrollments} enrollments · ${c.sessions} sessions — click for students`}
        >
          <span className="usage-class-name">
            {index === 0 && <span className="usage-top-badge">TOP</span>}
            {c.name}
          </span>
          <span className="usage-class-track">
            <span className="usage-class-fill" style={{ width: `${(c.students / max) * 100}%` }} />
          </span>
          <span className="usage-class-meta">
            {c.students} students · {c.enrollments} enrollments
          </span>
        </button>
      ))}
    </div>
  );
}

// ---------- detail-row renderers ----------------------------------------------

function DetailGrid({ items }) {
  const entries = Object.entries(items).filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (!entries.length) return <p className="usage-empty">No additional details.</p>;
  return (
    <dl className="usage-detail-grid">
      {entries.map(([k, v]) => (
        <div key={k} className="usage-detail-item">
          <dt>{k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}</dt>
          <dd>{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewRowDetail({ record }) {
  return (
    <div className="usage-row-detail">
      <DetailGrid items={{
        User: record.userId,
        Role: record.role,
        Company: record.company,
        Mode: record.mode,
        Status: record.status,
        Date: formatDateTime(record.date),
        Score: record.score,
        Duration: record.durationSeconds != null ? `${Math.round(record.durationSeconds / 60)} min` : null,
      }} />
      <div className="usage-review-full">
        <strong>Full review</strong>
        <p>{record.text}</p>
      </div>
    </div>
  );
}

function ActivityRowDetail({ record }) {
  return (
    <div className="usage-row-detail">
      <DetailGrid items={{
        Type: ACTIVITY_META[record.type]?.label || record.type,
        User: record.userId,
        Timestamp: formatDateTime(record.at),
        Score: record.score,
        ...(record.detail || {}),
      }} />
    </div>
  );
}

// ---------- column / filter configs ---------------------------------------------

const PLAN_BADGES = { free: "Free", paid: "Paid" };
const STATUS_BADGES = { active: "Active", inactive: "Inactive", present: "Present", absent: "Absent", late: "Late", leave: "Leave", holiday: "Holiday", recorded: "Recorded" };
const PAY_BADGES = { free: "Free", active: "Active", expired: "Expired", cancelled: "Cancelled" };
const SENTIMENT_BADGES = { positive: "Positive", neutral: "Neutral", negative: "Negative", unrated: "Unrated" };

const USER_COLUMNS = [
  { key: "userId", label: "User ID", sortKey: "userId" },
  { key: "name", label: "Name", sortKey: "name", render: (r) => r.name || "—" },
  { key: "email", label: "Email", render: (r) => r.email || "—" },
  { key: "plan", label: "Plan", sortKey: "plan", render: (r) => <Badge value={r.plan} map={PLAN_BADGES} /> },
  { key: "status", label: "Status", sortKey: "status", render: (r) => <Badge value={r.status} map={STATUS_BADGES} /> },
  { key: "registeredAt", label: "Registered", sortKey: "registeredAt", render: (r) => formatDate(r.registeredAt) },
  { key: "lastActiveAt", label: "Last active", sortKey: "lastActiveAt", render: (r) => formatDateTime(r.lastActiveAt) },
  { key: "totalActivity", label: "Activity", sortKey: "totalActivity" },
];

const SUBSCRIPTION_COLUMNS = [
  { key: "userId", label: "User ID", sortKey: "userId" },
  { key: "name", label: "Name", render: (r) => r.name || "—" },
  { key: "email", label: "Email", render: (r) => r.email || "—" },
  { key: "plan", label: "Plan", sortKey: "plan", render: (r) => <Badge value={r.plan} map={PLAN_BADGES} /> },
  { key: "paymentStatus", label: "Payment", sortKey: "paymentStatus", render: (r) => <Badge value={r.paymentStatus} map={PAY_BADGES} /> },
  { key: "startedAt", label: "Started", sortKey: "startedAt", render: (r) => formatDate(r.startedAt) },
  { key: "expiresAt", label: "Expires", sortKey: "expiresAt", render: (r) => formatDate(r.expiresAt) },
  { key: "status", label: "Account", sortKey: "status", render: (r) => <Badge value={r.status} map={STATUS_BADGES} /> },
];

const LISTENER_COLUMNS = [
  { key: "userId", label: "Student", sortKey: "userId" },
  { key: "className", label: "Class", sortKey: "className" },
  { key: "date", label: "Date", sortKey: "date", render: (r) => formatDate(r.date || r.recordedAt) },
  { key: "status", label: "Status", sortKey: "status", render: (r) => <Badge value={r.status} map={STATUS_BADGES} /> },
  { key: "period", label: "Period", render: (r) => r.period || "—" },
  { key: "hours", label: "Hours", sortKey: "hours", render: (r) => r.hours ?? "—" },
];

const REVIEW_COLUMNS = [
  { key: "userId", label: "Student", sortKey: "userId" },
  { key: "role", label: "Role", sortKey: "role" },
  { key: "company", label: "Company", render: (r) => r.company || "—" },
  { key: "date", label: "Date", sortKey: "date", render: (r) => formatDate(r.date) },
  { key: "score", label: "Score", sortKey: "score", render: (r) => r.score ?? "—" },
  { key: "stars", label: "Rating", sortKey: "stars", render: (r) => (r.stars ? STAR_LABELS[r.stars] : "—") },
  { key: "sentiment", label: "Sentiment", sortKey: "sentiment", render: (r) => <Badge value={r.sentiment} map={SENTIMENT_BADGES} /> },
  { key: "text", label: "Review", render: (r) => <span className="usage-review-cell" title={r.text}>{r.text.slice(0, 90)}{r.text.length > 90 ? "…" : ""}</span> },
];

const ACTIVITY_COLUMNS = [
  { key: "at", label: "Time", sortKey: "at", render: (r) => formatDateTime(r.at) },
  { key: "type", label: "Type", sortKey: "type", render: (r) => <Badge value={ACTIVITY_META[r.type]?.label || r.type} /> },
  { key: "label", label: "Activity", render: (r) => r.label },
  { key: "userId", label: "User", sortKey: "userId" },
  { key: "score", label: "Score", sortKey: "score", render: (r) => r.score ?? "—" },
];

const LOGIN_COLUMNS = [
  { key: "at", label: "Login time", sortKey: "at", render: (r) => formatDateTime(r.at) },
  { key: "userId", label: "Student", sortKey: "userId" },
  { key: "kind", label: "Kind", sortKey: "kind", render: (r) => r.kind || "session" },
  { key: "page", label: "Page", render: (r) => r.page || "—" },
];

const ENROLLMENT_COLUMNS = [
  { key: "course", label: "Course", sortKey: "course" },
  { key: "source", label: "Source", sortKey: "source", render: (r) => <span className="usage-badge">{r.source}</span> },
  { key: "userId", label: "Student", sortKey: "userId" },
  { key: "enrolledAt", label: "Enrolled", sortKey: "enrolledAt", render: (r) => formatDate(r.enrolledAt) },
  { key: "lastActiveAt", label: "Last active", sortKey: "lastActiveAt", render: (r) => formatDateTime(r.lastActiveAt) },
  { key: "sessions", label: "Sessions", sortKey: "sessions" },
];

const TYPE_CONFIG = {
  users: {
    label: "Registered users",
    columns: USER_COLUMNS,
    filters: [
      { key: "plan", label: "Plan", options: "auto" },
      { key: "status", label: "Status", options: "auto" },
    ],
  },
  subscriptions: {
    label: "Subscriptions",
    columns: SUBSCRIPTION_COLUMNS,
    filters: [
      { key: "paymentStatus", label: "Payment", options: "auto" },
      { key: "plan", label: "Plan", options: "auto" },
      { key: "status", label: "Account", options: "auto" },
    ],
  },
  listeners: {
    label: "Class listeners",
    columns: LISTENER_COLUMNS,
    filters: [
      { key: "className", label: "Class", options: "auto" },
      { key: "status", label: "Status", options: "auto" },
    ],
  },
  reviews: {
    label: "Reviews & ratings",
    columns: REVIEW_COLUMNS,
    filters: [
      { key: "stars", label: "Stars", options: [
        { value: "5", label: "5 stars" }, { value: "4", label: "4 stars" }, { value: "3", label: "3 stars" },
        { value: "2", label: "2 stars" }, { value: "1", label: "1 star" }, { value: "__none__", label: "Unrated" },
      ] },
      { key: "sentiment", label: "Sentiment", options: [
        { value: "positive", label: "Positive" }, { value: "neutral", label: "Neutral" },
        { value: "negative", label: "Negative" }, { value: "unrated", label: "Unrated" },
      ] },
      { key: "role", label: "Role", options: "auto" },
    ],
    rowDetail: (r) => <ReviewRowDetail record={r} />,
  },
  activity: {
    label: "Activity",
    columns: ACTIVITY_COLUMNS,
    filters: [
      { key: "type", label: "Type", options: Object.entries(ACTIVITY_META).map(([value, m]) => ({ value, label: m.label })) },
      { key: "userId", label: "User", options: "auto" },
    ],
    rowDetail: (r) => <ActivityRowDetail record={r} />,
  },
  logins: {
    label: "Login sessions",
    columns: LOGIN_COLUMNS,
    filters: [
      { key: "userId", label: "Student", options: "auto" },
      { key: "kind", label: "Kind", options: "auto" },
    ],
  },
  enrollments: {
    label: "Course enrollments",
    columns: ENROLLMENT_COLUMNS,
    filters: [
      { key: "course", label: "Course", options: "auto" },
      { key: "source", label: "Source", options: "auto" },
      { key: "userId", label: "Student", options: "auto" },
    ],
  },
};

// ---------- report PDF / Excel export -------------------------------------------

function buildReportHtml(data, rangeLabel) {
  const rows = (items) => items.map(([k, v]) => `<tr><td>${k}</td><td>${v ?? "—"}</td></tr>`).join("");
  const activityRows = (data.activity || []).slice(0, 50).map((a) =>
    `<tr><td>${formatDateTime(a.at)}</td><td>${ACTIVITY_META[a.type]?.label || a.type}</td><td>${a.userId}</td><td>${a.label}</td><td>${a.score ?? ""}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Genie Portal — Usage Report</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;color:#2e2c3a;padding:32px}h1{font-size:24px}h2{font-size:16px;margin-top:24px}.meta{color:#8b8798;font-size:13px}table{border-collapse:collapse;width:100%;margin-top:8px}td,th{border:1px solid #e5e3ee;padding:6px 10px;font-size:13px;text-align:left}th{background:#f6f5fa}@media print{body{padding:12mm}}</style></head><body>
<h1>Genie Portal — Usage Report</h1>
<p class="meta">Generated ${formatDateTime(data.generatedAt)} · Range: ${rangeLabel}${data.dbOnline === false ? " · Local data (database offline)" : ""}</p>
<h2>Summary</h2><table>${rows([
    ["Total registered users", data.users?.total],
    ["Free plan users", data.users?.free],
    ["Paid subscribers", data.users?.paid],
    ["Subscriptions — active", data.subscriptionStats?.active],
    ["Subscriptions — expired", data.subscriptionStats?.expired],
    ["Subscriptions — cancelled", data.subscriptionStats?.cancelled],
    ["Class listeners", data.listeners?.totalListeners],
    ["Class sessions", data.listeners?.sessions],
    ["Listening hours", data.listeners?.hours],
    ["Active listeners (24h)", data.listeners?.activeNow],
    ["Voice / video session users", data.voiceVideoUsers],
    ["Login sessions", data.logins?.sessions],
    ["Unique students logged in", data.logins?.uniqueStudents],
    ["Course enrollments", data.enrollments?.totalEnrollments],
    ["Courses with enrollments", data.enrollments?.totalCourses],
    ["Average interview rating", data.ratings?.average != null ? `${data.ratings.average}/100 (${data.ratings.count} scored)` : "—"],
    ["Interviews", data.metrics?.interviews],
    ["Resumes built", data.metrics?.resumes],
    ["Question banks", data.metrics?.questionBanks],
    ["Practice modules", data.metrics?.practiceModules],
    ["Attendance records", data.metrics?.attendanceRecords],
  ])}</table>
<h2>Class engagement</h2><table><tr><th>Class</th><th>Sessions</th><th>Listeners</th><th>Hours</th></tr>${(data.classEngagement || []).map((c) => `<tr><td>${c.name}</td><td>${c.sessions}</td><td>${c.listeners}</td><td>${c.hoursKnown ? c.hours : "—"}</td></tr>`).join("")}</table>
<h2>Recent activity</h2><table><tr><th>Time</th><th>Type</th><th>User</th><th>Activity</th><th>Score</th></tr>${activityRows}</table>
<script>window.onload=function(){window.print();}</script></body></html>`;
}

function exportReportPdf(data, rangeLabel) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  win.document.write(buildReportHtml(data, rangeLabel));
  win.document.close();
}

async function fetchAllTypeRecords(type, rangeQuery, localMode, localRange) {
  if (localMode) return buildLocalUsageRecords(type, localRange) || [];
  const res = await apiFetch(`/api/usage/records?type=${encodeURIComponent(type)}&pageSize=200&${rangeQuery}`);
  const body = await res.json().catch(() => ([]));
  if (!res.ok) return [];
  return body.records || [];
}

function exportReportExcel(data, rangeQuery, localMode, localRange) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [["Category", "User", "Detail", "Date", "Score / Status"].join(",")];
  const push = (cat, user, detail, date, extra) =>
    lines.push([cat, user, detail, date, extra].map(esc).join(","));

  // Summary section
  push("Summary", "", "Total registered users", "", data.users?.total);
  push("Summary", "", "Free plan users", "", data.users?.free);
  push("Summary", "", "Paid subscribers", "", data.users?.paid);
  push("Summary", "", "Class listeners", "", data.listeners?.totalListeners);
  push("Summary", "", "Listening hours", "", data.listeners?.hours);
  push("Summary", "", "Average interview rating", "", data.ratings?.average ?? "");

  const types = ["users", "subscriptions", "listeners", "reviews", "activity", "logins", "enrollments"];
  Promise.all(types.map((t) => fetchAllTypeRecords(t, rangeQuery, localMode, localRange))).then((sets) => {
    types.forEach((type, i) => {
      for (const r of sets[i]) {
        const detail = r.label || r.text?.slice(0, 120) || r.role || r.className || r.plan || "";
        const date = r.at || r.date || r.registeredAt || r.lastActiveAt || r.startedAt || "";
        const extra = r.score ?? r.paymentStatus ?? r.status ?? r.stars ?? "";
        push(TYPE_CONFIG[type]?.label || type, r.userId || "", detail, date, extra);
      }
    });
    const csv = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `usage-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

// ---------- activity detail modal ------------------------------------------------

function ActivityDetailModal({ item, onClose }) {
  if (!item) return null;
  const meta = ACTIVITY_META[item.type] || { icon: "•", label: item.type };
  return (
    <div className="usage-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="usage-modal usage-modal--small" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header className="usage-modal-head">
          <div>
            <button type="button" className="usage-back-btn" onClick={onClose}>← Back to report</button>
            <h2>{meta.icon} {meta.label} details</h2>
          </div>
          <button type="button" className="usage-modal-close" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="usage-row-detail">
          <DetailGrid items={{
            Activity: item.label,
            User: item.userId,
            Timestamp: formatDateTime(item.at),
            Score: item.score,
            ...(item.detail || {}),
          }} />
        </div>
      </div>
    </div>
  );
}

// ---------- main component ---------------------------------------------------------

export default function UsageReport() {
  const [preset, setPreset] = useState("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [activityDetail, setActivityDetail] = useState(null);

  const rangeInfo = useMemo(() => {
    const now = Date.now();
    switch (preset) {
      case "today": {
        const s = new Date(); s.setHours(0, 0, 0, 0);
        return { from: s.getTime(), to: now };
      }
      case "week": return { from: now - 7 * DAY_MS, to: now };
      case "month": return { from: now - 30 * DAY_MS, to: now };
      case "quarter": {
        const q = new Date(now);
        q.setMonth(Math.floor(q.getMonth() / 3) * 3, 1);
        q.setHours(0, 0, 0, 0);
        return { from: q.getTime(), to: now };
      }
      case "year": {
        const y = new Date(now);
        y.setMonth(0, 1);
        y.setHours(0, 0, 0, 0);
        return { from: y.getTime(), to: now };
      }
      case "custom": {
        const from = customFrom ? new Date(`${customFrom}T00:00:00`).getTime() : null;
        const to = customTo ? new Date(`${customTo}T23:59:59.999`).getTime() : now;
        return (from !== null || customTo) ? { from, to } : null;
      }
      default: return null;
    }
  }, [preset, customFrom, customTo]);

  const rangeQuery = useMemo(() => {
    if (!rangeInfo) return "";
    const p = new URLSearchParams();
    if (rangeInfo.from) p.set("from", new Date(rangeInfo.from).toISOString());
    if (rangeInfo.to) p.set("to", new Date(rangeInfo.to).toISOString());
    return p.toString();
  }, [rangeInfo]);

  const localRange = useMemo(
    () => (rangeInfo ? { from: rangeInfo.from, to: rangeInfo.to } : null),
    [rangeInfo]
  );

  const localMode = data?.dbOnline === false || data?.localOnly === true;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    apiFetch(`/api/usage/stats${rangeQuery ? `?${rangeQuery}` : ""}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body?.error || "Could not load usage stats.");
        if (body && body.dbOnline === false) {
          if (!cancelled) setData({ ...buildLocalUsageStats(localRange), serverReachable: true });
          return;
        }
        if (!cancelled) setData(body);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Could not load usage stats.");
        setData({ ...buildLocalUsageStats(localRange), serverReachable: false });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeQuery, refreshKey]);

  const rangeLabel = useMemo(() => {
    if (!rangeInfo) return "All time";
    const from = rangeInfo.from ? formatDate(rangeInfo.from) : "—";
    const to = rangeInfo.to ? formatDate(rangeInfo.to) : "now";
    return `${from} → ${to}`;
  }, [rangeInfo]);

  const activity = useMemo(() => {
    const items = data?.activity || [];
    return activityFilter === "all" ? items : items.filter((a) => a.type === activityFilter);
  }, [data, activityFilter]);

  // ---- drill-down openers -------------------------------------------------

  const openDetail = (type, overrides = {}) => {
    const config = TYPE_CONFIG[type];
    setModal({
      type,
      title: overrides.title || config.label,
      subtitle: overrides.subtitle,
      clientFilter: overrides.clientFilter || null,
      summaryChips: overrides.summaryChips || [],
      rowDetail: overrides.rowDetail || config.rowDetail || null,
      filters: overrides.filters || config.filters,
      columns: overrides.columns || config.columns,
    });
  };

  const openActivityForDay = (day) => {
    const dayStart = new Date(`${day.date}T00:00:00`).getTime();
    const dayEnd = dayStart + DAY_MS;
    openDetail("activity", {
      title: `Activity — ${day.date}`,
      subtitle: `${day.interviews + day.resumes + day.practice + day.attendance} events recorded`,
      clientFilter: (a) => {
        const t = new Date(a.at || 0).getTime();
        return t >= dayStart && t < dayEnd;
      },
    });
  };

  const openUsersForDay = (day) => {
    const dayStart = new Date(`${day.key}T00:00:00`).getTime();
    const dayEnd = dayStart + DAY_MS;
    openDetail("users", {
      title: `Registrations — ${day.key}`,
      subtitle: `${day.count} user${day.count === 1 ? "" : "s"} registered on this day`,
      clientFilter: (u) => {
        const t = new Date(u.registeredAt || 0).getTime();
        return t >= dayStart && t < dayEnd;
      },
    });
  };

  const openPlanUsers = (plan) => {
    openDetail("users", {
      title: `${plan === "paid" ? "Paid" : "Free"} plan users`,
      clientFilter: (u) => u.plan === plan,
    });
  };

  const openScoreBucket = (i) => {
    const labels = ["0–20", "21–40", "41–60", "61–80", "81–100"];
    openDetail("reviews", {
      title: `Reviews — score ${labels[i]}`,
      clientFilter: (r) => r.score !== null && Math.min(4, Math.floor(r.score / 20)) === i,
    });
  };

  const openClassListeners = (c) => {
    openDetail("listeners", {
      title: `${c.name} — listeners`,
      subtitle: `${c.sessions} sessions · ${c.listeners} listeners${c.hoursKnown ? ` · ${c.hours}h total` : ""}`,
      clientFilter: (l) => l.className === c.name,
    });
  };

  const openLoginsForDay = (day) => {
    const dayStart = new Date(`${day.key}T00:00:00`).getTime();
    const dayEnd = dayStart + DAY_MS;
    openDetail("logins", {
      title: `Login sessions — ${day.key}`,
      subtitle: `${day.sessions} session${day.sessions === 1 ? "" : "s"} · ${day.students} student${day.students === 1 ? "" : "s"}`,
      clientFilter: (s) => {
        const t = new Date(s.at || 0).getTime();
        return t >= dayStart && t < dayEnd;
      },
    });
  };

  const openCourseEnrollments = (course) => {
    openDetail("enrollments", {
      title: `${course.name} — enrolled students`,
      subtitle: `${course.students} students · ${course.enrollments} enrollments · ${course.sessions} sessions`,
      clientFilter: (e) => e.course === course.name,
    });
  };

  const subscriptionChips = useMemo(() => {
    const s = data?.subscriptionStats || {};
    return [
      { label: "Active", count: s.active ?? 0, filterKey: "paymentStatus", filterValue: "active" },
      { label: "Expired", count: s.expired ?? 0, filterKey: "paymentStatus", filterValue: "expired" },
      { label: "Cancelled", count: s.cancelled ?? 0, filterKey: "paymentStatus", filterValue: "cancelled" },
      { label: "Free", count: s.free ?? 0, filterKey: "paymentStatus", filterValue: "free" },
    ];
  }, [data]);

  const modalConfig = modal ? { ...TYPE_CONFIG[modal.type], ...modal } : null;

  return (
    <div className="tool-page usage-page">
      <header className="usage-header">
        <div>
          <span className="section-kicker">ADMIN · USAGE REPORT</span>
          <h1>Usage Report</h1>
          <p>Portal-wide activity, subscriptions and user feedback across Genie Portal.</p>
        </div>
        <div className="usage-controls">
          <div className="usage-range" role="group" aria-label="Time range">
            {RANGE_PRESETS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={preset === opt.value ? "active" : ""}
                onClick={() => setPreset(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {preset === "custom" && (
            <span className="usage-custom-dates">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} aria-label="From date" />
              <span>→</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} aria-label="To date" />
            </span>
          )}
          <button type="button" className="secondary-button" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            {loading ? "Refreshing…" : "↻ Refresh"}
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => data && exportReportPdf(data, rangeLabel)}
            disabled={!data}
          >
            ⭳ Export PDF
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => data && exportReportExcel(data, rangeQuery, localMode, localRange)}
            disabled={!data}
          >
            ⭳ Export Excel
          </button>
        </div>
      </header>

      {error && <p className="usage-error" role="alert">{error}</p>}
      {data && data.dbOnline === false && (
        <p className="usage-notice" role="status">
          Database is offline — showing stats from this browser's local storage. Run <code>npm run db:start</code> and <code>npm run db:init</code> for portal-wide DynamoDB stats.
        </p>
      )}

      {loading && !data ? (
        <div className="usage-loading panel">Loading usage statistics…</div>
      ) : data ? (
        <>
          <section className="usage-stats-grid" aria-label="User statistics">
            <StatCard
              label="Total registered users"
              value={data.users.total}
              sub="Click to view all users"
              tone="purple"
              onClick={() => openDetail("users", { subtitle: "Every distinct account seen across portal data" })}
            />
            <StatCard
              label="Free credential users"
              value={data.users.free}
              sub="Click to view free accounts"
              tone="blue"
              onClick={() => openDetail("users", {
                title: "Free credential users",
                clientFilter: (u) => u.plan === "free",
              })}
            />
            <StatCard
              label="Subscription users"
              value={data.users.paid}
              sub={`${data.subscriptionStats?.active ?? 0} active · ${data.subscriptionStats?.expired ?? 0} expired`}
              tone="green"
              onClick={() => openDetail("subscriptions", {
                title: "Subscription users",
                subtitle: "Plans, payment status and billing periods",
                summaryChips: subscriptionChips,
              })}
            />
            <StatCard
              label="Class listeners"
              value={data.listeners?.totalListeners ?? 0}
              sub={`${data.listeners?.sessions ?? 0} sessions · ${data.listeners?.hours ?? 0}h · ${data.listeners?.activeNow ?? 0} active now`}
              tone="amber"
              onClick={() => openDetail("listeners", { subtitle: "Class attendance and participation records" })}
            />
            <StatCard
              label="Voice / video sessions"
              value={data.voiceVideoUsers}
              sub="Users in audio interviews"
              tone="amber"
              onClick={() => openDetail("activity", {
                title: "Voice / video sessions",
                clientFilter: (a) => a.type === "interview" && ["voice", "video"].includes(String(a.detail?.mode || "").toLowerCase()),
              })}
            />
            <StatCard
              label="Average interview rating"
              value={data.ratings.average !== null ? `${data.ratings.average}/100` : "—"}
              sub={`${data.ratings.count} scored session${data.ratings.count === 1 ? "" : "s"} — click for reviews`}
              tone="rose"
              onClick={() => openDetail("reviews", { subtitle: "Interview feedback reports with star ratings" })}
            />
          </section>

          <section className="usage-stats-grid usage-metrics-grid" aria-label="Activity metrics">
            <StatCard label="Interviews" value={data.metrics.interviews} onClick={() => openDetail("activity", { title: "Interview activity", clientFilter: (a) => a.type === "interview" })} />
            <StatCard label="Resumes built" value={data.metrics.resumes} onClick={() => openDetail("activity", { title: "Resume activity", clientFilter: (a) => a.type === "resume" })} />
            <StatCard label="Question banks" value={data.metrics.questionBanks} onClick={() => openDetail("activity", { title: "Question bank activity", clientFilter: (a) => a.type === "questions" })} />
            <StatCard label="Practice modules" value={data.metrics.practiceModules} onClick={() => openDetail("activity", { title: "Practice activity", clientFilter: (a) => a.type === "practice" })} />
            <StatCard label="Attendance records" value={data.metrics.attendanceRecords} onClick={() => openDetail("activity", { title: "Attendance activity", clientFilter: (a) => a.type === "attendance" })} />
          </section>

          {/* ---------- Student analytics ---------- */}
          <section className="usage-stats-grid" aria-label="Student analytics">
            <StatCard
              label="Total students"
              value={data.studentComparison?.total ?? data.users.total}
              sub="Distinct accounts across portal data"
              tone="purple"
              onClick={() => openDetail("users", { subtitle: "Every distinct student account" })}
            />
            <StatCard
              label="Logged in today"
              value={data.logins?.today?.sessions ?? 0}
              sub={`${data.logins?.today?.students ?? 0} unique student${(data.logins?.today?.students ?? 0) === 1 ? "" : "s"} · click for sessions`}
              tone="blue"
              onClick={() => openDetail("logins", { title: "Login sessions — today" })}
            />
            <StatCard
              label="Course enrollments"
              value={data.enrollments?.totalEnrollments ?? 0}
              sub={`${data.enrollments?.totalCourses ?? 0} courses · ${data.enrollments?.uniqueStudents ?? 0} students`}
              tone="green"
              onClick={() => openDetail("enrollments", { subtitle: "Student enrollments across learning areas" })}
            />
            <StatCard
              label="Most popular course"
              value={data.enrollments?.topCourse?.name || "—"}
              sub={data.enrollments?.topCourse ? `${data.enrollments.topCourse.students} students enrolled` : "No enrollments yet"}
              tone="amber"
              onClick={data.enrollments?.topCourse ? () => openCourseEnrollments(data.enrollments.topCourse) : undefined}
            />
            <StatCard
              label="Registered students"
              value={data.studentComparison?.registered ?? data.users.total}
              sub={`${data.studentComparison?.active ?? 0} active · ${data.studentComparison?.inactive ?? 0} inactive`}
              tone="rose"
              onClick={() => openDetail("users", { title: "Registered students", subtitle: "All student accounts" })}
            />
            <StatCard
              label="Free students"
              value={data.studentComparison?.free ?? data.users.free}
              sub={`${data.studentComparison?.freePct ?? 0}% of students · ${data.studentComparison?.paid ?? 0} paid`}
              tone="blue"
              onClick={() => openDetail("users", {
                title: "Free students",
                clientFilter: (u) => u.plan === "free",
              })}
            />
          </section>

          <section className="usage-charts-grid usage-analytics-grid">
            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Login activity <span className="usage-panel-sub">sessions per day · click a day</span></h2>
                <button
                  type="button"
                  className="usage-link-btn"
                  onClick={() => openDetail("logins", { subtitle: "All recorded portal sessions" })}
                >
                  View all ({data.logins?.sessions ?? 0}) →
                </button>
              </div>
              <div className="usage-login-stats">
                <span><strong>{data.logins?.sessions ?? 0}</strong> sessions</span>
                <span><strong>{data.logins?.uniqueStudents ?? 0}</strong> unique students</span>
                <span><strong>{data.logins?.last7Days?.sessions ?? 0}</strong> last 7 days</span>
                <span><strong>{data.logins?.last30Days?.sessions ?? 0}</strong> last 30 days</span>
              </div>
              <LoginActivityChart daily={data.logins?.daily} onDayClick={openLoginsForDay} />
              <HourlyPeakChart hourly={data.logins?.hourly} peakHour={data.logins?.peakHour} />
              {data.logins?.mostActiveDays?.length > 0 && (
                <p className="usage-peak-note">
                  Most active: {data.logins.mostActiveDays.map((d) => `${d.key} (${d.sessions})`).join(" · ")}
                </p>
              )}
            </article>

            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Course enrollment <span className="usage-panel-sub">click a course</span></h2>
                <button
                  type="button"
                  className="usage-link-btn"
                  onClick={() => openDetail("enrollments", { subtitle: "All course enrollments" })}
                >
                  View all ({data.enrollments?.totalEnrollments ?? 0}) →
                </button>
              </div>
              <EnrollmentChart courses={data.enrollments?.courses} onCourseClick={openCourseEnrollments} />
              {data.enrollments?.courses?.length > 0 && (
                <div className="usage-course-table-wrap">
                  <table className="usage-course-table">
                    <thead>
                      <tr><th>Course</th><th>Source</th><th>Students</th><th>Enrollments</th></tr>
                    </thead>
                    <tbody>
                      {data.enrollments.courses.map((c) => (
                        <tr key={c.name} className={c === data.enrollments.topCourse ? "is-top" : ""}>
                          <td>
                            <button type="button" className="usage-link-btn" onClick={() => openCourseEnrollments(c)}>
                              {c.name}
                            </button>
                            {c === data.enrollments.topCourse && <span className="usage-top-badge">TOP</span>}
                          </td>
                          <td>{c.source}</td>
                          <td>{c.students}</td>
                          <td>{c.enrollments}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="panel usage-panel">
              <h2>Registered vs free students <span className="usage-panel-sub">click a segment</span></h2>
              <PlanDonut
                users={{ total: data.studentComparison?.total ?? 0, free: data.studentComparison?.free ?? 0, paid: data.studentComparison?.paid ?? 0 }}
                onPlanClick={openPlanUsers}
              />
              <div className="usage-login-stats">
                <span><strong>{data.studentComparison?.active ?? 0}</strong> active (30d)</span>
                <span><strong>{data.studentComparison?.inactive ?? 0}</strong> inactive</span>
                <span><strong>{data.studentComparison?.paidPct ?? 0}%</strong> paid</span>
                <span><strong>{data.studentComparison?.freePct ?? 0}%</strong> free</span>
              </div>
              <p className="usage-peak-note">
                Registered = distinct student accounts · Free = no paid plan on record · Paid = paid plan on record.
                {data.subscriptionStats && (data.subscriptionStats.active + data.subscriptionStats.expired + data.subscriptionStats.cancelled) > 0 &&
                  ` Subscriptions: ${data.subscriptionStats.active} active, ${data.subscriptionStats.expired} expired, ${data.subscriptionStats.cancelled} cancelled.`}
              </p>
            </article>
          </section>

          <section className="usage-charts-grid">
            <article className="panel usage-panel">
              <h2>Daily activity <span className="usage-panel-sub">last 14 days · click a day</span></h2>
              <TimelineChart timeline={data.timeline} onDayClick={openActivityForDay} />
            </article>
            <article className="panel usage-panel">
              <h2>Plan distribution <span className="usage-panel-sub">click to filter</span></h2>
              <PlanDonut users={data.users} onPlanClick={openPlanUsers} />
            </article>
            <article className="panel usage-panel">
              <h2>Score distribution <span className="usage-panel-sub">click a range</span></h2>
              <ScoreDistribution distribution={data.ratings.distribution} onBucketClick={openScoreBucket} />
            </article>
          </section>

          <section className="usage-charts-grid">
            <article className="panel usage-panel">
              <h2>Class engagement <span className="usage-panel-sub">click a class</span></h2>
              <ClassEngagementChart classes={data.classEngagement} onClassClick={openClassListeners} />
            </article>
            <article className="panel usage-panel">
              <h2>Registration growth <span className="usage-panel-sub">new users per day · click a day</span></h2>
              <RegistrationGrowthChart growth={data.registrationGrowth} onDayClick={openUsersForDay} />
            </article>
          </section>

          <section className="usage-lower-grid">
            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Reviews & feedback</h2>
                <button
                  type="button"
                  className="usage-link-btn"
                  onClick={() => openDetail("reviews", { subtitle: "All interview feedback reports" })}
                >
                  View all →
                </button>
              </div>
              {!data.feedback.length ? (
                <p className="usage-empty">No interview feedback saved yet. Complete a mock interview to generate reviews.</p>
              ) : (
                <ul className="usage-feedback-list">
                  {data.feedback.map((item) => (
                    <li key={item.id || item.date} className="usage-feedback-item usage-feedback-item--clickable" onClick={() => openDetail("reviews", { clientFilter: (r) => r.id === item.id })}>
                      <div className="usage-feedback-head">
                        <strong>{item.role}</strong>
                        {item.stars && <span className="usage-stars">{STAR_LABELS[item.stars]}</span>}
                        {item.score !== null && <span className="usage-score-badge">{item.score}/100</span>}
                        <Badge value={item.sentiment} map={SENTIMENT_BADGES} />
                      </div>
                      <p>{item.snippet}…</p>
                      <small>{formatDateTime(item.date)}</small>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Recent activity</h2>
                <div className="usage-activity-head-controls">
                  <select
                    className="usage-activity-filter"
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    aria-label="Filter activity type"
                  >
                    <option value="all">All types</option>
                    {Object.entries(ACTIVITY_META).map(([key, meta]) => (
                      <option key={key} value={key}>{meta.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="usage-link-btn"
                    onClick={() => openDetail("activity", { subtitle: "Complete activity feed" })}
                  >
                    View all ({data.activityTotal ?? data.activity.length}) →
                  </button>
                </div>
              </div>
              {!activity.length ? (
                <p className="usage-empty">No recent activity in this range.</p>
              ) : (
                <ul className="usage-activity-list">
                  {activity.slice(0, 12).map((item, index) => (
                    <li
                      key={`${item.type}-${item.at}-${index}`}
                      className="usage-activity-item usage-activity-item--clickable"
                      onClick={() => setActivityDetail(item)}
                    >
                      <span className="usage-activity-icon" aria-hidden="true">{ACTIVITY_META[item.type]?.icon || "•"}</span>
                      <div className="usage-activity-body">
                        <span>{item.label}</span>
                        <small>{item.userId} · {formatDateTime(item.at)}</small>
                      </div>
                      {item.score !== null && item.score !== undefined && (
                        <span className="usage-score-badge">{item.score}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      ) : null}

      {modalConfig && (
        <UsageDetailModal
          title={modalConfig.title}
          subtitle={modalConfig.subtitle}
          type={modalConfig.type}
          rangeQuery={rangeQuery}
          localMode={localMode}
          localRange={localRange}
          columns={modalConfig.columns}
          filters={modalConfig.filters}
          summaryChips={modalConfig.summaryChips}
          clientFilter={modalConfig.clientFilter}
          rowDetail={modalConfig.rowDetail}
          onClose={() => setModal(null)}
        />
      )}

      {activityDetail && (
        <ActivityDetailModal item={activityDetail} onClose={() => setActivityDetail(null)} />
      )}
    </div>
  );
}
