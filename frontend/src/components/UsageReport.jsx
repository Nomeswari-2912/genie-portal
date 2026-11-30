import React, { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../api.js";
import { buildLocalUsageStats } from "../localUsageStats.js";

const RANGE_OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 0, label: "All time" },
];

const ACTIVITY_META = {
  interview: { icon: "🎤", label: "Interview" },
  resume: { icon: "📄", label: "Resume" },
  questions: { icon: "❓", label: "Questions" },
  practice: { icon: "🧠", label: "Practice" },
  attendance: { icon: "📅", label: "Attendance" },
};

function StatCard({ label, value, sub, tone }) {
  return (
    <article className={`usage-stat ${tone ? `usage-stat--${tone}` : ""}`}>
      <span className="usage-stat-label">{label}</span>
      <strong className="usage-stat-value">{value ?? "—"}</strong>
      {sub && <span className="usage-stat-sub">{sub}</span>}
    </article>
  );
}

function TimelineChart({ timeline }) {
  const max = Math.max(1, ...timeline.map((d) => d.interviews + d.resumes + d.practice + d.attendance));
  return (
    <div className="usage-chart" role="img" aria-label="Daily activity for the last 14 days">
      {timeline.map((day) => {
        const total = day.interviews + day.resumes + day.practice + day.attendance;
        const height = Math.round((total / max) * 100);
        return (
          <div className="usage-chart-col" key={day.date} title={`${day.date}: ${total} events`}>
            <div className="usage-chart-bar" style={{ height: `${Math.max(height, total ? 6 : 2)}%` }}>
              <span style={{ height: `${(day.interviews / Math.max(total, 1)) * 100}%` }} className="seg-interviews" />
              <span style={{ height: `${(day.resumes / Math.max(total, 1)) * 100}%` }} className="seg-resumes" />
              <span style={{ height: `${(day.practice / Math.max(total, 1)) * 100}%` }} className="seg-practice" />
              <span style={{ height: `${(day.attendance / Math.max(total, 1)) * 100}%` }} className="seg-attendance" />
            </div>
            <span className="usage-chart-day">{day.date.slice(5)}</span>
          </div>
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

function PlanDonut({ users }) {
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
        />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke="#34d399" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${(paidPct / 100) * circumference} ${circumference}`}
          strokeDashoffset={`${-(freePct / 100) * circumference}`}
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="57" textAnchor="middle" className="usage-donut-total">{users.total}</text>
        <text x="60" y="72" textAnchor="middle" className="usage-donut-sub">users</text>
      </svg>
      <div className="usage-donut-legend">
        <span><i className="dot-free" />Free plan — {users.free}</span>
        <span><i className="dot-paid" />Paid plan — {users.paid}</span>
      </div>
    </div>
  );
}

function ScoreDistribution({ distribution }) {
  const max = Math.max(1, ...distribution);
  const labels = ["0–20", "21–40", "41–60", "61–80", "81–100"];
  return (
    <div className="usage-dist">
      {distribution.map((count, i) => (
        <div className="usage-dist-row" key={labels[i]}>
          <span className="usage-dist-label">{labels[i]}</span>
          <div className="usage-dist-track">
            <span className="usage-dist-fill" style={{ width: `${(count / max) * 100}%` }} />
          </div>
          <span className="usage-dist-count">{count}</span>
        </div>
      ))}
    </div>
  );
}

function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "numeric", month: "short" }) +
    " " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function UsageReport() {
  const [days, setDays] = useState(30);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    apiFetch(`/api/usage/stats?days=${days}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body?.error || "Could not load usage stats.");
        // When DynamoDB is offline, merge in real localStorage activity so the
        // dashboard still shows actual usage instead of empty tables.
        if (body && body.dbOnline === false) {
          const local = buildLocalUsageStats(days);
          if (!cancelled) setData({ ...local, serverReachable: true });
          return;
        }
        if (!cancelled) setData(body);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Could not load usage stats.");
        setData(buildLocalUsageStats(days));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days, refreshKey]);

  const activity = useMemo(() => {
    const items = data?.activity || [];
    return activityFilter === "all" ? items : items.filter((a) => a.type === activityFilter);
  }, [data, activityFilter]);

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
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={days === opt.value ? "active" : ""}
                onClick={() => setDays(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button type="button" className="secondary-button" onClick={() => setRefreshKey((k) => k + 1)} disabled={loading}>
            {loading ? "Refreshing…" : "↻ Refresh"}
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
            <StatCard label="Total registered users" value={data.users.total} sub="Across all portal tools" tone="purple" />
            <StatCard label="Free plan users" value={data.users.free} sub="Free credentials" tone="blue" />
            <StatCard label="Paid subscribers" value={data.users.paid} sub="Active subscriptions" tone="green" />
            <StatCard label="Voice / video sessions" value={data.voiceVideoUsers} sub="Users in audio interviews" tone="amber" />
            <StatCard
              label="Average interview rating"
              value={data.ratings.average !== null ? `${data.ratings.average}/100` : "—"}
              sub={`${data.ratings.count} scored session${data.ratings.count === 1 ? "" : "s"}`}
              tone="rose"
            />
          </section>

          <section className="usage-stats-grid usage-metrics-grid" aria-label="Activity metrics">
            <StatCard label="Interviews" value={data.metrics.interviews} />
            <StatCard label="Resumes built" value={data.metrics.resumes} />
            <StatCard label="Question banks" value={data.metrics.questionBanks} />
            <StatCard label="Practice modules" value={data.metrics.practiceModules} />
            <StatCard label="Attendance records" value={data.metrics.attendanceRecords} />
          </section>

          <section className="usage-charts-grid">
            <article className="panel usage-panel">
              <h2>Daily activity <span className="usage-panel-sub">last 14 days</span></h2>
              <TimelineChart timeline={data.timeline} />
            </article>
            <article className="panel usage-panel">
              <h2>Plan distribution</h2>
              <PlanDonut users={data.users} />
            </article>
            <article className="panel usage-panel">
              <h2>Score distribution <span className="usage-panel-sub">interview ratings</span></h2>
              <ScoreDistribution distribution={data.ratings.distribution} />
            </article>
          </section>

          <section className="usage-lower-grid">
            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Reviews & feedback</h2>
                <span className="usage-panel-sub">{data.feedback.length} recent</span>
              </div>
              {!data.feedback.length ? (
                <p className="usage-empty">No interview feedback saved yet. Complete a mock interview to generate reviews.</p>
              ) : (
                <ul className="usage-feedback-list">
                  {data.feedback.map((item) => (
                    <li key={item.id || item.date} className="usage-feedback-item">
                      <div className="usage-feedback-head">
                        <strong>{item.role}</strong>
                        {item.score !== null && <span className="usage-score-badge">{item.score}/100</span>}
                      </div>
                      <p>{item.snippet}…</p>
                      <small>{formatDate(item.date)}</small>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="panel usage-panel">
              <div className="usage-panel-head">
                <h2>Recent activity</h2>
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
              </div>
              {!activity.length ? (
                <p className="usage-empty">No recent activity in this range.</p>
              ) : (
                <ul className="usage-activity-list">
                  {activity.map((item, index) => (
                    <li key={`${item.type}-${item.at}-${index}`} className="usage-activity-item">
                      <span className="usage-activity-icon" aria-hidden="true">{ACTIVITY_META[item.type]?.icon || "•"}</span>
                      <div className="usage-activity-body">
                        <span>{item.label}</span>
                        <small>{item.userId} · {formatDate(item.at)}</small>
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
    </div>
  );
}
