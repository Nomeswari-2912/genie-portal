import React, { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api.js";
import { buildLocalUsageStats } from "../localUsageStats.js";
import UsageDetailModal, { formatDateTime, formatDate } from "./usage/UsageDetailModal.jsx";

const DAY_MS = 86400000;

const RANGE_PRESETS = [
  { value: "today", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "quarter", label: "Quarterly" },
  { value: "year", label: "Yearly" },
  { value: "custom", label: "Custom date range" },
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
  engagement: { icon: "⏱", label: "Engagement" },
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
  const unknownPct = (Math.max(0, users.total - users.free - users.paid) / total) * 100;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="usage-donut-wrap">
      <svg
        className="usage-donut"
        viewBox="0 0 120 120"
        role="img"
        aria-label={`Free ${users.free}, paid ${users.paid}, plan not recorded ${Math.max(0, users.total - users.free - users.paid)}`}
      >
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
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke="#cbd5e1" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${(unknownPct / 100) * circumference} ${circumference}`}
          strokeDashoffset={`${-((freePct + paidPct) / 100) * circumference}`}
          transform="rotate(-90 60 60)"
          style={{ cursor: "pointer" }}
          onClick={() => onPlanClick?.("unknown")}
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
        <button type="button" className="usage-legend-btn" onClick={() => onPlanClick?.("unknown")}>
          <i className="dot-unknown" />Plan not recorded — {Math.max(0, users.total - users.free - users.paid)}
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
  const max = Math.max(1, ...daily.map((d) => d.students));
  const points = daily.map((day, index) => ({
    ...day,
    x: daily.length === 1 ? 300 : 24 + (index * 552) / (daily.length - 1),
    y: 138 - (day.students / max) * 112,
  }));
  const labelStep = Math.max(1, Math.ceil(daily.length / 7));
  return (
    <svg className="usage-login-line" viewBox="0 0 600 170" role="img" aria-label="Unique students logged in per day">
      {[26, 82, 138].map((y) => <line key={y} x1="20" x2="580" y1={y} y2={y} className="usage-line-grid" />)}
      <polyline points={points.map(({ x, y }) => `${x},${y}`).join(" ")} className="usage-line-path" />
      {points.map((day, index) => (
        <g
          key={day.key}
          className="usage-line-point"
          role="button"
          tabIndex={0}
          aria-label={`${day.key}: ${day.students} unique students, ${day.sessions} sessions`}
          onClick={() => onDayClick?.(day)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onDayClick?.(day);
            }
          }}
        >
          <title>{day.key}: {day.students} unique students · {day.sessions} sessions</title>
          <circle cx={day.x} cy={day.y} r="5" className="usage-line-dot" />
          {(index % labelStep === 0 || index === points.length - 1) && (
            <text x={day.x} y="160" textAnchor="middle" className="usage-line-label">{day.label}</text>
          )}
        </g>
      ))}
    </svg>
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
    return <p className="usage-empty">No course activity records are available in this range.</p>;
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
          title={`${c.name}: ${c.students} active students · ${c.enrollments} activity pairs — click for students`}
        >
          <span className="usage-class-name">
            {index === 0 && <span className="usage-top-badge">TOP</span>}
            {c.name}
          </span>
          <span className="usage-class-track">
            <span className="usage-class-fill" style={{ width: `${(c.students / max) * 100}%` }} />
          </span>
          <span className="usage-class-meta">
            {c.students} active students · {c.enrollmentPct}% of tracked course activity
          </span>
        </button>
      ))}
    </div>
  );
}

function EngagementChart({ items, onItemClick, emptyLabel }) {
  if (!items?.length) return <p className="usage-empty">{emptyLabel}</p>;
  const max = Math.max(1, ...items.map((item) => item.seconds));
  return (
    <div className="usage-class-chart">
      {items.map((item) => (
        <button
          type="button"
          className="usage-class-row"
          key={item.name || item.userId}
          onClick={() => onItemClick?.(item)}
          title={`${item.name || item.userId}: ${item.hours} hours — click for detail`}
        >
          <span className="usage-class-name">{item.name || item.userId}</span>
          <span className="usage-class-track">
            <span className="usage-class-fill" style={{ width: `${(item.seconds / max) * 100}%` }} />
          </span>
          <span className="usage-class-meta">{item.hours} hours</span>
        </button>
      ))}
    </div>
  );
}

function SkillScoreChart({ items }) {
  if (!items?.length) {
    return <p className="usage-empty">Skill scores appear after students complete interview practice questions.</p>;
  }
  return (
    <div className="usage-skill-score-list">
      {items.map((item) => (
        <div className="usage-skill-score-row" key={item.skill}>
          <div className="usage-skill-score-heading">
            <strong>{item.skill}</strong>
            <span>{item.averageScore}% avg</span>
          </div>
          <div className="usage-skill-score-track" aria-label={`${item.skill}: ${item.averageScore}% average`}>
            <span style={{ width: `${Math.max(0, Math.min(100, item.averageScore))}%` }} />
          </div>
          <small>{item.attempts} attempt{item.attempts === 1 ? "" : "s"} · best {item.bestScore}% · {item.students} student{item.students === 1 ? "" : "s"}</small>
        </div>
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

const PLAN_BADGES = { free: "Free", paid: "Paid", unknown: "Not recorded" };
const STATUS_BADGES = { active: "Active", inactive: "Inactive", present: "Present", absent: "Absent", late: "Late", leave: "Leave", holiday: "Holiday", recorded: "Recorded" };
const PAY_BADGES = { free: "Free", active: "Active", expired: "Expired", cancelled: "Cancelled" };
const SENTIMENT_BADGES = { positive: "Positive", neutral: "Neutral", negative: "Negative", unrated: "Unrated" };

const USER_COLUMNS = [
  { key: "userId", label: "User ID", sortKey: "userId" },
  { key: "name", label: "Name", sortKey: "name", render: (r) => r.name || "—" },
  { key: "email", label: "Email", render: (r) => r.email || "—" },
  { key: "plan", label: "Plan", sortKey: "plan", render: (r) => <Badge value={r.plan} map={PLAN_BADGES} /> },
  { key: "status", label: "Status", sortKey: "status", render: (r) => <Badge value={r.status} map={STATUS_BADGES} /> },
  { key: "registeredAt", label: "First seen", sortKey: "registeredAt", render: (r) => formatDate(r.registeredAt) },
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
  { key: "cohort", label: "Login type", sortKey: "cohort", render: (r) => r.cohort === "new" ? "New" : "Returning" },
  { key: "kind", label: "Kind", sortKey: "kind", render: (r) => r.kind || "session" },
  { key: "page", label: "Page", render: (r) => r.page || "—" },
];

const ENROLLMENT_COLUMNS = [
  { key: "course", label: "Learning area", sortKey: "course" },
  { key: "source", label: "Source", sortKey: "source", render: (r) => <span className="usage-badge">{r.source}</span> },
  { key: "userId", label: "Student ID", sortKey: "userId" },
  { key: "enrolledAt", label: "First tracked activity", sortKey: "enrolledAt", render: (r) => formatDate(r.enrolledAt) },
  { key: "lastActiveAt", label: "Last active", sortKey: "lastActiveAt", render: (r) => formatDateTime(r.lastActiveAt) },
  { key: "sessions", label: "Sessions", sortKey: "sessions" },
];

const ENGAGEMENT_COLUMNS = [
  { key: "at", label: "Time", sortKey: "at", render: (r) => formatDateTime(r.at) },
  { key: "userId", label: "Student", sortKey: "userId" },
  { key: "section", label: "Portal section", sortKey: "section" },
  { key: "durationMinutes", label: "Minutes", sortKey: "durationMinutes" },
];

const TYPE_CONFIG = {
  users: {
    label: "Known student IDs",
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
      { key: "cohort", label: "Login type", options: [
        { value: "new", label: "New" }, { value: "returning", label: "Returning" },
      ] },
      { key: "kind", label: "Kind", options: "auto" },
    ],
  },
  enrollments: {
    label: "Tracked course activity",
    columns: ENROLLMENT_COLUMNS,
    filters: [
      { key: "course", label: "Course", options: "auto" },
      { key: "source", label: "Source", options: "auto" },
      { key: "userId", label: "Student", options: "auto" },
    ],
  },
  engagement: {
    label: "Student engagement duration",
    columns: ENGAGEMENT_COLUMNS,
    filters: [
      { key: "section", label: "Portal section", options: "auto" },
      { key: "userId", label: "Student", options: "auto" },
    ],
  },
};

// ---------- report PDF / Excel export -------------------------------------------

function buildReportHtml(data, rangeLabel) {
  const escapeHtml = (value) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[char]);
  const rows = (items) => items.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join("");
  const activityRows = (data.activity || []).slice(0, 50).map((a) =>
    `<tr><td>${escapeHtml(formatDateTime(a.at))}</td><td>${escapeHtml(ACTIVITY_META[a.type]?.label || a.type)}</td><td>${escapeHtml(a.userId)}</td><td>${escapeHtml(a.label)}</td><td>${escapeHtml(a.score ?? "")}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Genie Portal — Usage Report</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;color:#2e2c3a;padding:32px}h1{font-size:24px}h2{font-size:16px;margin-top:24px}.meta{color:#8b8798;font-size:13px}table{border-collapse:collapse;width:100%;margin-top:8px}td,th{border:1px solid #e5e3ee;padding:6px 10px;font-size:13px;text-align:left}th{background:#f6f5fa}@media print{body{padding:12mm}}</style></head><body>
<h1>Genie Portal — Usage Report</h1>
<p class="meta">Generated ${escapeHtml(formatDateTime(data.generatedAt))} · Range: ${escapeHtml(rangeLabel)}${data.dbOnline === false ? " · Local data (database offline)" : ""}</p>
<h2>Summary</h2><table>${rows([
    ["Known student IDs", data.users?.total],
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
    ["New login students", data.logins?.newStudents],
    ["Returning login students", data.logins?.returningStudents],
    ["Student-course activity pairs", data.enrollments?.totalEnrollments],
    ["Learning areas with activity", data.enrollments?.totalCourses],
    ["Learning hours tracked", data.engagement?.totalHours],
    ["Average hours per active student", data.engagement?.averageHoursPerStudent],
    ["Average interview rating", data.ratings?.average != null ? `${data.ratings.average}/100 (${data.ratings.count} scored)` : "—"],
    ["Interviews", data.metrics?.interviews],
    ["Resumes built", data.metrics?.resumes],
    ["Question banks", data.metrics?.questionBanks],
    ["Practice modules", data.metrics?.practiceModules],
  ])}</table>
<h2>Portal section time</h2><table><tr><th>Section</th><th>Students</th><th>Hours</th></tr>${(data.engagement?.sections || []).map((section) => `<tr><td>${escapeHtml(section.name)}</td><td>${escapeHtml(section.students)}</td><td>${escapeHtml(section.hours)}</td></tr>`).join("")}</table>
<h2>Learning-area activity</h2><table><tr><th>Learning area</th><th>Active student IDs</th><th>Activity pairs</th><th>Share</th></tr>${(data.enrollments?.courses || []).map((course) => `<tr><td>${escapeHtml(course.name)}</td><td>${escapeHtml(course.students)}</td><td>${escapeHtml(course.enrollments)}</td><td>${escapeHtml(course.enrollmentPct)}%</td></tr>`).join("")}</table>
<h2>Recent activity</h2><table><tr><th>Time</th><th>Type</th><th>User</th><th>Activity</th><th>Score</th></tr>${activityRows}</table>
<script>window.onload=function(){window.print();}</script></body></html>`;
}

function exportReportPdf(data, rangeLabel) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    window.alert("Allow pop-ups to export the PDF report.");
    return;
  }
  win.document.write(buildReportHtml(data, rangeLabel));
  win.document.close();
}

async function fetchAllTypeRecords(type, rangeQuery, localMode, localRange, localFilters) {
  if (localMode) return buildLocalUsageRecords(type, localRange, localFilters) || [];
  const records = [];
  let page = 1;
  let pages = 1;
  do {
    const res = await apiFetch(`/api/usage/records?type=${encodeURIComponent(type)}&page=${page}&pageSize=200&${rangeQuery}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || `Could not export ${type} records.`);
    records.push(...(body.records || []));
    pages = body.pages || 1;
    page += 1;
  } while (page <= pages);
  return records;
}

async function collectExportRows(data, rangeQuery, localMode, localRange, localFilters) {
  const rows = [["Category", "User", "Detail", "Date", "Score / Status"]];
  const push = (category, user, detail, date, extra) => rows.push([category, user, detail, date, extra]);
  push("Summary", "", "Known student IDs", "", data.users?.total);
  push("Summary", "", "Free-plan students", "", data.users?.free);
  push("Summary", "", "Subscription students", "", data.users?.paid);
  push("Summary", "", "Unique logins", "", data.logins?.uniqueStudents);
  push("Summary", "", "New login students", "", data.logins?.newStudents);
  push("Summary", "", "Returning login students", "", data.logins?.returningStudents);
  push("Summary", "", "Student-course activity pairs", "", data.enrollments?.totalEnrollments);
  push("Summary", "", "Learning hours", "", data.engagement?.totalHours);
  push("Summary", "", "Average hours per student", "", data.engagement?.averageHoursPerStudent ?? "");
  const types = ["users", "subscriptions", "listeners", "reviews", "activity", "logins", "enrollments", "engagement"];
  const sets = await Promise.all(types.map((type) =>
    fetchAllTypeRecords(type, rangeQuery, localMode, localRange, localFilters)
  ));
  types.forEach((type, index) => {
    for (const record of sets[index]) {
      const detail = record.label || record.section || record.course || record.name ||
        record.text?.slice(0, 120) || record.role || record.className || record.plan || "";
      const date = record.at || record.date || record.registeredAt || record.lastActiveAt || record.startedAt || "";
      const extra = record.score ?? record.paymentStatus ?? record.status ?? record.stars ??
        record.durationMinutes ?? record.durationSeconds ?? "";
      push(TYPE_CONFIG[type]?.label || type, record.userId || "", detail, date, extra);
    }
  });
  return rows;
}

function downloadRows(filename, content, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function exportReportCsv(data, rangeQuery, localMode, localRange, localFilters) {
  collectExportRows(data, rangeQuery, localMode, localRange, localFilters)
    .then((rows) => {
      const esc = (value) => {
        const text = value === null || value === undefined ? "" : String(value);
        const safeText = /^(?:[=+@]|-(?!\d+(?:\.\d+)?$))/.test(text) ? `'${text}` : text;
        return /[",\n]/.test(safeText) ? `"${safeText.replace(/"/g, '""')}"` : safeText;
      };
      const csv = "\uFEFF" + rows.map((row) => row.map(esc).join(",")).join("\n");
      downloadRows(`usage-report-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8");
    })
    .catch((err) => window.alert(err.message || "Could not export report."));
}

function exportReportExcel(data, rangeQuery, localMode, localRange, localFilters) {
  collectExportRows(data, rangeQuery, localMode, localRange, localFilters)
    .then((rows) => {
      const xml = (value) => String(value ?? "").replace(/[<>&'"]/g, (char) => ({
        "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", "\"": "&quot;",
      })[char]);
      const worksheetRows = rows.map((row) =>
        `<Row>${row.map((cell) => `<Cell><Data ss:Type="String">${xml(cell)}</Data></Cell>`).join("")}</Row>`
      ).join("");
      const workbook = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Usage Report"><Table>${worksheetRows}</Table></Worksheet></Workbook>`;
      downloadRows(`usage-report-${new Date().toISOString().slice(0, 10)}.xml`, workbook, "application/vnd.ms-excel;charset=utf-8");
    })
    .catch((err) => window.alert(err.message || "Could not export report."));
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
  const [courseFilter, setCourseFilter] = useState("");
  const [studentFilter, setStudentFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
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
      case "week": {
        const weekStart = new Date(now);
        weekStart.setHours(0, 0, 0, 0);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
        return { from: weekStart.getTime(), to: now };
      }
      case "month": {
        const monthStart = new Date(now);
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);
        return { from: monthStart.getTime(), to: now };
      }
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
        if (from !== null && Number.isNaN(from)) return null;
        if (customTo && Number.isNaN(to)) return null;
        return (from !== null || customTo) ? { from, to } : null;
      }
      default: return null;
    }
  }, [preset, customFrom, customTo]);

  const localFilters = useMemo(() => ({
    course: courseFilter,
    student: studentFilter.trim(),
    plan: planFilter,
    status: statusFilter,
  }), [courseFilter, studentFilter, planFilter, statusFilter]);

  const rangeQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (rangeInfo?.from) p.set("from", new Date(rangeInfo.from).toISOString());
    if (rangeInfo?.to) p.set("to", new Date(rangeInfo.to).toISOString());
    Object.entries(localFilters).forEach(([key, value]) => {
      if (value) p.set(key, value);
    });
    return p.toString();
  }, [rangeInfo, localFilters]);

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
          if (!cancelled) setData({ ...buildLocalUsageStats(localRange, localFilters), serverReachable: true });
          return;
        }
        if (!cancelled) setData(body);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Could not load usage stats.");
        setData({ ...buildLocalUsageStats(localRange, localFilters), serverReachable: false });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeQuery, refreshKey, localRange, localFilters]);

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
      title: plan === "unknown" ? "Students with no recorded plan" : `${plan === "paid" ? "Paid" : "Free"} plan users`,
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
      title: `${course.name} — student activity`,
      subtitle: `${course.students} active IDs · ${course.enrollments} tracked activity pairs · ${course.sessions} events`,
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
      { label: "Not recorded", count: s.unknown ?? 0, filterKey: "paymentStatus", filterValue: "unknown" },
    ];
  }, [data]);

  const resetFilters = () => {
    setPreset("month");
    setCustomFrom("");
    setCustomTo("");
    setCourseFilter("");
    setStudentFilter("");
    setPlanFilter("");
    setStatusFilter("");
  };

  const openSectionEngagement = (section) => openDetail("engagement", {
    title: `${section.name} — time spent`,
    subtitle: `${section.students} students · ${section.hours} hours recorded`,
    clientFilter: (record) => record.section === section.name,
  });

  const openStudentEngagement = (student) => openDetail("engagement", {
    title: `${student.userId} — activity duration`,
    subtitle: `${student.hours} hours recorded`,
    clientFilter: (record) => record.userId === student.userId,
  });

  const openCourseEngagement = (course) => openDetail("activity", {
    title: `${course.name} — recorded interview durations`,
    subtitle: `${course.hours} hours across ${course.students} students`,
    clientFilter: (record) => record.type === "interview" && record.detail?.role === course.name,
  });

  const modalConfig = modal ? { ...TYPE_CONFIG[modal.type], ...modal } : null;

  return (
    <div className="tool-page usage-page">
      <header className="usage-header">
        <div>
          <span className="section-kicker">ADMIN · USAGE REPORT</span>
          <h1>Usage Report</h1>
          <p>Student activity, learning areas, subscriptions and engagement across Genie Portal.</p>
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
            onClick={() => data && exportReportExcel(data, rangeQuery, localMode, localRange, localFilters)}
            disabled={!data}
          >
            ⭳ Export Excel
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => data && exportReportCsv(data, rangeQuery, localMode, localRange, localFilters)}
            disabled={!data}
          >
            ⭳ Export CSV
          </button>
        </div>
      </header>

      <section className="usage-filterbar" aria-label="Usage report filters">
        <label>
          <span>Course</span>
          <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)}>
            <option value="">All tracked courses</option>
            {(data?.filterOptions?.courses || []).map((course) => <option key={course} value={course}>{course}</option>)}
          </select>
        </label>
        <label>
          <span>Student</span>
          <input type="search" value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)} placeholder="Search name or ID" />
        </label>
        <label>
          <span>Subscription type</span>
          <select value={planFilter} onChange={(event) => setPlanFilter(event.target.value)}>
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="paid">Subscription</option>
            <option value="unknown">Not recorded</option>
          </select>
        </label>
        <label>
          <span>Student status</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active (30 days)</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button type="button" className="usage-clear-btn" onClick={resetFilters}>Reset filters</button>
      </section>

      <p className="usage-notice">
        Analytics use stored portal records. This project has no account-registration, authentication, subscription, or course-enrollment system: student totals are distinct stored IDs, and course counts represent activity seen in practice, class, or interview records—not formal enrollments. Plan figures appear only when recorded. Portal time starts accumulating from this release.
      </p>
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
          {!data.users?.total && !data.logins?.sessions && !data.enrollments?.totalEnrollments &&
            !Object.values(data.metrics || {}).some((count) => count > 0) && (
              <div className="usage-empty-state" role="status">
                <strong>No usage data for this period</strong>
                <span>Student activity, course usage, and section time will appear here as real portal records are collected.</span>
              </div>
            )}
          <section className="usage-stats-grid" aria-label="Usage summary">
            <StatCard
              label="Known student IDs"
              value={data.studentComparison?.total ?? data.users.total}
              sub="Distinct IDs in stored activity"
              tone="purple"
              onClick={() => openDetail("users", { subtitle: "Distinct IDs observed in stored portal records" })}
            />
            <StatCard
              label="Students logged in"
              value={data.logins?.uniqueStudents ?? 0}
              sub={`${data.logins?.sessions ?? 0} sessions in selected range`}
              tone="blue"
              onClick={() => openDetail("logins", { title: "Login sessions in selected range" })}
            />
            <StatCard
              label="Student-course activity pairs"
              value={data.enrollments?.totalEnrollments ?? 0}
              sub={`${data.enrollments?.totalCourses ?? 0} areas · ${data.enrollments?.uniqueStudents ?? 0} student IDs`}
              tone="green"
              onClick={() => openDetail("enrollments", { subtitle: "Distinct student IDs with tracked activity by learning area." })}
            />
            <StatCard
              label="Free-plan students"
              value={data.studentComparison?.free ?? data.users.free}
              sub="Only accounts with a recorded free plan"
              tone="blue"
              onClick={() => openPlanUsers("free")}
            />
            <StatCard
              label="Subscription students"
              value={data.studentComparison?.paid ?? data.users.paid}
              sub={`${data.subscriptionStats?.active ?? 0} active subscriptions recorded`}
              tone="green"
              onClick={() => openPlanUsers("paid")}
            />
            <StatCard
              label="Active accounts (30d)"
              value={data.studentComparison?.active ?? 0}
              sub="Stored activity in the last 30 days"
              tone="blue"
              onClick={() => openDetail("users", { title: "Active students", clientFilter: (user) => user.status === "active" })}
            />
            <StatCard
              label="Inactive students"
              value={data.studentComparison?.inactive ?? 0}
              sub="No stored activity in the last 30 days"
              tone="rose"
              onClick={() => openDetail("users", { title: "Inactive students", clientFilter: (user) => user.status === "inactive" })}
            />
            <StatCard
              label="Total learning hours"
              value={data.engagement?.totalHours ?? 0}
              sub="Measured visible portal time"
              tone="amber"
              onClick={() => openDetail("engagement", { subtitle: "Measured visible time by portal section" })}
            />
            <StatCard
              label="Average time per student"
              value={data.engagement?.averageHoursPerStudent ?? "—"}
              sub="Hours per student with tracked time"
              tone="rose"
              onClick={() => openDetail("engagement", { subtitle: "Student-by-student duration records" })}
            />
            <StatCard
              label="New logins"
              value={data.logins?.newStudents ?? 0}
              sub="First recorded login in this range"
              tone="amber"
              onClick={() => openDetail("logins", { title: "First-time student logins", clientFilter: (login) => login.cohort === "new" })}
            />
            <StatCard
              label="Returning logins"
              value={data.logins?.returningStudents ?? 0}
              sub="Students with a prior recorded login"
              tone="purple"
              onClick={() => openDetail("logins", { title: "Returning student logins", clientFilter: (login) => login.cohort === "returning" })}
            />
          </section>

          <section className="usage-charts-grid usage-analytics-grid">
            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Student login trends <span className="usage-panel-sub">selected frequency · click a day</span></h2>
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
                <span><strong>{data.logins?.newStudents ?? 0}</strong> new</span>
                <span><strong>{data.logins?.returningStudents ?? 0}</strong> returning</span>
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
                <h2>Course activity comparison <span className="usage-panel-sub">inferred from tracked learning records</span></h2>
                <button
                  type="button"
                  className="usage-link-btn"
                  onClick={() => openDetail("enrollments", { subtitle: "Activity-based learning areas; formal enrollment records are not available in this project." })}
                >
                  View all ({data.enrollments?.totalEnrollments ?? 0}) →
                </button>
              </div>
              <EnrollmentChart courses={data.enrollments?.courses} onCourseClick={openCourseEnrollments} />
              {(data.enrollments?.topCourse || data.enrollments?.lowestCourse) && (
                <p className="usage-peak-note usage-course-extremes">
                  {data.enrollments.topCourse && (
                    <button type="button" className="usage-link-btn" onClick={() => openCourseEnrollments(data.enrollments.topCourse)}>
                      Highest: {data.enrollments.topCourse.name}
                    </button>
                  )}
                  {data.enrollments.lowestCourse && (
                    <button type="button" className="usage-link-btn" onClick={() => openCourseEnrollments(data.enrollments.lowestCourse)}>
                      Lowest: {data.enrollments.lowestCourse.name}
                    </button>
                  )}
                </p>
              )}
              {data.enrollments?.courses?.length > 0 && (
                <div className="usage-course-table-wrap">
                  <table className="usage-course-table">
                    <thead>
                      <tr><th>Learning area</th><th>Source</th><th>Students</th><th>Activity pairs</th><th>Share</th></tr>
                    </thead>
                    <tbody>
                      {data.enrollments.courses.map((c) => (
                        <tr key={c.name} className={c.name === data.enrollments.topCourse?.name || c.name === data.enrollments.lowestCourse?.name ? "is-top" : ""}>
                          <td>
                            <button type="button" className="usage-link-btn" onClick={() => openCourseEnrollments(c)}>
                              {c.name}
                            </button>
                            {c.name === data.enrollments.topCourse?.name && <span className="usage-top-badge">TOP</span>}
                            {c.name === data.enrollments.lowestCourse?.name && c.name !== data.enrollments.topCourse?.name && <span className="usage-low-badge">LOW</span>}
                          </td>
                          <td>{c.source}</td>
                          <td>{c.students}</td>
                          <td>{c.enrollments}</td>
                          <td>{c.enrollmentPct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="panel usage-panel">
              <h2>Student plan and status <span className="usage-panel-sub">click a segment for details</span></h2>
              <PlanDonut
                users={{ total: data.studentComparison?.total ?? 0, free: data.studentComparison?.free ?? 0, paid: data.studentComparison?.paid ?? 0 }}
                onPlanClick={openPlanUsers}
              />
              <div className="usage-login-stats">
                <span><strong>{data.studentComparison?.active ?? 0}</strong> active (30d)</span>
                <span><strong>{data.studentComparison?.inactive ?? 0}</strong> inactive</span>
                <span><strong>{data.studentComparison?.paidPct ?? 0}%</strong> paid</span>
                <span><strong>{data.studentComparison?.freePct ?? 0}%</strong> free</span>
                <span><strong>{data.studentComparison?.unknown ?? 0}</strong> plan not recorded</span>
              </div>
              <p className="usage-peak-note">
                Counts use distinct stored IDs. Unknown means the portal has no plan value for that ID.
                {data.subscriptionStats && (data.subscriptionStats.active + data.subscriptionStats.expired + data.subscriptionStats.cancelled) > 0 &&
                  ` Subscriptions: ${data.subscriptionStats.active} active, ${data.subscriptionStats.expired} expired, ${data.subscriptionStats.cancelled} cancelled.`}
              </p>
            </article>
          </section>

          <section className="usage-charts-grid usage-engagement-grid">
            <article className="panel usage-panel">
              <h2>Most-used portal sections <span className="usage-panel-sub">measured active time · click a section</span></h2>
              <EngagementChart
                items={data.engagement?.sections}
                onItemClick={openSectionEngagement}
                emptyLabel="Section time starts accumulating from this release."
              />
              {data.engagement?.leastUsedSection && (
                <p className="usage-peak-note">
                  Least-used tracked section: <strong>{data.engagement.leastUsedSection.name}</strong> ({data.engagement.leastUsedSection.hours}h)
                </p>
              )}
            </article>
            <article className="panel usage-panel">
              <h2>Interview-role time spent <span className="usage-panel-sub">from recorded interview durations</span></h2>
              <EngagementChart
                items={data.engagement?.courses}
                onItemClick={openCourseEngagement}
                emptyLabel="No course or interview duration data is recorded yet."
              />
              {data.engagement?.mostUsedCourse && data.engagement?.leastUsedCourse && (
                <p className="usage-peak-note">
                  Most: <strong>{data.engagement.mostUsedCourse.name}</strong> · Least: <strong>{data.engagement.leastUsedCourse.name}</strong>
                </p>
              )}
            </article>
            <article className="panel usage-panel">
              <h2>Student activity duration <span className="usage-panel-sub">click a student</span></h2>
              <EngagementChart
                items={data.engagement?.studentDurations}
                onItemClick={openStudentEngagement}
                emptyLabel="No student duration records are available in this range."
              />
            </article>
          </section>

          <section className="usage-lower-grid">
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
            <article className="panel usage-panel">
              <h2>Interview practice by skill <span className="usage-panel-sub">scores from submitted answers</span></h2>
              <SkillScoreChart items={data.skillScores} />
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
          localFilters={localFilters}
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
