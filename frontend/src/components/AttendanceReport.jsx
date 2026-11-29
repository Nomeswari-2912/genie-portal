import React, { useMemo, useState } from "react";
import {
  MONTHS, SUBJECTS, TARGETS,
  loadRecords, saveRecords, loadCorrections, saveCorrections,
  loadAlerts, saveAlerts,
  subjectStats, overallStats, monthlyTrend, semesterComparison,
  dayRecords, predict, attendanceAlerts,
  downloadCSV, openPrintReport,
} from "../attendanceStore.js";
import { useNow, localDateKey } from "../useNow.js";

const weekdayNames = ["Mon", "Tue", "Wed", "Thurs", "Fri", "Sat", "Sun"];
const STATUS_LABEL = { present: "Present", absent: "Absent", late: "Late", leave: "Leave", holiday: "Holiday" };

function dayStatus(rows) {
  if (!rows.length) return null;
  if (rows.some((r) => r.status === "absent")) return "absent";
  if (rows.some((r) => r.status === "late")) return "late";
  if (rows.some((r) => r.status === "leave")) return "leave";
  if (rows.some((r) => r.status === "holiday")) return "holiday";
  return "present";
}

function monthStatuses(records, monthKey) {
  const map = {};
  const def = MONTHS.find((m) => m.key === monthKey);
  if (!def) return map;
  const days = new Date(def.year, def.month + 1, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const status = dayStatus(dayRecords(records, monthKey, day));
    if (status) map[day] = status;
  }
  return map;
}

function AttendanceCalendar({ monthDef, statuses, selectedDate, todayKey, onSelectDate }) {
  const firstWeekday = (new Date(monthDef.year, monthDef.month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(monthDef.year, monthDef.month + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <article className="attendance-calendar">
      <h2>{monthDef.name} {monthDef.year}</h2>
      <div className="attendance-calendar-grid" role="grid" aria-label={`${monthDef.name} ${monthDef.year}`}>
        {weekdayNames.map((day) => <span className="attendance-weekday" role="columnheader" key={day}>{day}</span>)}
        {cells.map((day, index) => {
          if (!day) return <span className="attendance-day is-empty" role="gridcell" key={`empty-${index}`} />;
          const status = statuses[day];
          const isSelected = selectedDate.month === monthDef.key && selectedDate.day === day;
          const dayKey = `${monthDef.year}-${String(monthDef.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const isToday = dayKey === todayKey;
          const label = `${isToday ? "Today, " : ""}${monthDef.name} ${day}: ${status ? STATUS_LABEL[status] : "no class"}`;
          return (
            <span className="attendance-day-cell" role="gridcell" key={day}>
              <button
                type="button"
                className={`attendance-day ${status ? `status-${status}` : ""} ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}`}
                aria-label={label}
                aria-pressed={isSelected}
                onClick={() => onSelectDate({ month: monthDef.key, day })}
              >
                {day}
                {status && <i aria-hidden="true" />}
              </button>
            </span>
          );
        })}
      </div>
    </article>
  );
}

function ProgressBar({ percent }) {
  const tone = percent === null ? "" : percent >= 75 ? "good" : percent >= 50 ? "warn" : "bad";
  return (
    <div className={`att-bar ${tone}`}>
      <span style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
    </div>
  );
}

export default function AttendanceReport() {
  const now = useNow(1000);
  const todayKey = localDateKey(now);
  const [records, setRecords] = useState(loadRecords);
  const [corrections, setCorrections] = useState(loadCorrections);
  const [dismissedAlerts, setDismissedAlerts] = useState(loadAlerts);
  const [monthIndex, setMonthIndex] = useState(1); // Oct+Nov default
  const [semester, setSemester] = useState("all");
  const [selectedDate, setSelectedDate] = useState({ month: "Oct", day: 17 });
  const [showDetails, setShowDetails] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [corrForm, setCorrForm] = useState({ date: "", subject: SUBJECTS[0], status: "present", reason: "" });
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState(80);
  const [predSubject, setPredSubject] = useState("all");
  const [reportType, setReportType] = useState("monthly");
  const [reportSubject, setReportSubject] = useState("all");

  const semesters = useMemo(() => [...new Set(records.map((r) => r.semester))], [records]);
  const visibleMonths = [MONTHS[monthIndex], MONTHS[monthIndex + 1]].filter(Boolean);
  const monthKeys = visibleMonths.map((m) => m.key);

  const stats = useMemo(() => overallStats(records, monthKeys), [records, monthKeys]);
  const subjects = useMemo(() => subjectStats(records, semester === "all" ? null : semester), [records, semester]);
  const trend = useMemo(() => monthlyTrend(records), [records]);
  const semestersCmp = useMemo(() => semesterComparison(records), [records]);
  const alerts = useMemo(() => attendanceAlerts(records).filter((a) => !dismissedAlerts.some((d) => d.id === a.id)), [records, dismissedAlerts]);
  const prediction = useMemo(() => predict(records, predSubject === "all" ? null : predSubject, target), [records, predSubject, target]);

  const selectedRows = useMemo(() => {
    const def = MONTHS.find((m) => m.key === selectedDate.month);
    if (!def) return [];
    const key = `${def.year}-${String(def.month + 1).padStart(2, "0")}-${String(selectedDate.day).padStart(2, "0")}`;
    return records.filter((r) => r.date === key);
  }, [records, selectedDate]);

  const selectedDef = MONTHS.find((m) => m.key === selectedDate.month);

  const statusesCache = useMemo(() => {
    const cache = {};
    for (const m of visibleMonths) cache[m.key] = monthStatuses(records, m.key);
    return cache;
  }, [records, visibleMonths]);

  const updateRecords = (next) => {
    setRecords(next);
    saveRecords(next);
  };

  const updateCorrections = (next) => {
    setCorrections(next);
    saveCorrections(next);
  };

  const dismissAlert = (alert) => {
    const entry = { ...alert, dismissedAt: new Date().toISOString() };
    const next = [entry, ...dismissedAlerts].slice(0, 200);
    setDismissedAlerts(next);
    saveAlerts(next);
  };

  const submitCorrection = (event) => {
    event.preventDefault();
    if (!corrForm.date || !corrForm.reason.trim()) {
      setNotice("Please pick a date and give a reason for the correction.");
      return;
    }
    const record = records.find((r) => r.date === corrForm.date && r.subject === corrForm.subject);
    if (!record) {
      setNotice("No attendance record exists for that date and subject.");
      return;
    }
    const request = {
      id: `${Date.now()}`,
      recordId: record.id,
      date: corrForm.date,
      subject: corrForm.subject,
      currentStatus: record.status,
      requestedStatus: corrForm.status,
      reason: corrForm.reason.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    updateCorrections([request, ...corrections]);
    setCorrForm({ date: "", subject: SUBJECTS[0], status: "present", reason: "" });
    setNotice("Correction request submitted — pending admin review.");
  };

  const reviewCorrection = (id, approve) => {
    const request = corrections.find((c) => c.id === id);
    if (!request) return;
    const nextCorrections = corrections.map((c) => c.id === id
      ? { ...c, status: approve ? "approved" : "rejected", reviewedAt: new Date().toISOString() }
      : c);
    updateCorrections(nextCorrections);
    if (approve) {
      updateRecords(records.map((r) => r.id === request.recordId ? { ...r, status: request.requestedStatus } : r));
    }
    setNotice(approve ? "Correction approved and attendance updated." : "Correction request rejected.");
  };

  const reportRows = useMemo(() => {
    if (reportType === "subject" && reportSubject !== "all") {
      return records.filter((r) => r.subject === reportSubject && (semester === "all" || r.semester === semester));
    }
    if (reportType === "semester") {
      return records.filter((r) => semester === "all" || r.semester === semester);
    }
    return records.filter((r) => monthKeys.includes(r.monthKey));
  }, [records, reportType, reportSubject, semester, monthKeys]);

  const downloadReport = (kind) => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "csv") {
      downloadCSV(reportRows, `attendance-${reportType}-${stamp}.csv`);
      setNotice("Excel-compatible CSV report downloaded.");
      return;
    }
    const s = overallStats(reportRows);
    openPrintReport({
      title: `Attendance Report — ${reportType === "subject" ? reportSubject : reportType === "semester" ? semester : monthKeys.join(" + ")}`,
      subtitle: "Genie Portal · Vaka Nomeswari",
      rows: reportRows,
      summary: [
        ["Total classes", s.total],
        ["Attended", s.attended],
        ["Absent", s.absent],
        ["Late", s.late],
        ["Attendance %", s.percent === null ? "—" : `${s.percent}%`],
      ],
    });
  };

  const navMonth = (dir) => setMonthIndex((i) => Math.min(MONTHS.length - 2, Math.max(0, i + dir)));

  const goToday = () => {
    const monthName = now.toLocaleDateString(undefined, { month: "long" });
    const year = now.getFullYear();
    const idx = MONTHS.findIndex((m) => m.name === monthName && m.year === year);
    if (idx >= 0) {
      setMonthIndex(Math.min(idx, MONTHS.length - 2));
      setSelectedDate({ month: MONTHS[idx].key, day: now.getDate() });
    } else {
      setNotice(`No attendance records exist for ${monthName} ${year} — records cover ${MONTHS[0].name}–${MONTHS[MONTHS.length - 1].name} ${MONTHS[0].year}.`);
    }
  };

  return (
    <div className="tool-page attendance-page">
      <header className="attendance-header">
        <div>
          <p className="attendance-selected-date">
            {selectedDate.day}<sup>{selectedDate.day % 10 === 1 && selectedDate.day !== 11 ? "st" : selectedDate.day % 10 === 2 && selectedDate.day !== 12 ? "nd" : selectedDate.day % 10 === 3 && selectedDate.day !== 13 ? "rd" : "th"}</sup> {selectedDef?.name} {selectedDef?.year}
          </p>
          <h1>Attendance Record</h1>
          <div className="attendance-legend" aria-label="Attendance status legend">
            <span><i className="legend-present" />Present</span>
            <span><i className="legend-absent" />Absent</span>
            <span><i className="legend-late" />Late</span>
            <span><i className="legend-leave" />Leave</span>
            <span><i className="legend-holiday" />Holiday</span>
          </div>
          <p className="att-clock" aria-live="off">
            <strong>Today:</strong> {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            <span aria-hidden="true"> · </span>
            {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </p>
        </div>
        <div className="att-header-controls">
          <div className="att-month-nav">
            <button type="button" onClick={() => navMonth(-1)} disabled={monthIndex === 0} aria-label="Previous months">‹</button>
            <span>{visibleMonths.map((m) => m.key).join(" – ")}</span>
            <button type="button" onClick={() => navMonth(1)} disabled={monthIndex >= MONTHS.length - 2} aria-label="Next months">›</button>
            <button type="button" className="att-today-btn" onClick={goToday}>Today</button>
          </div>
          <label className="attendance-range">
            <span className="attendance-range-icon" aria-hidden="true">▦</span>
            <select aria-label="Semester filter" value={semester} onChange={(e) => setSemester(e.target.value)}>
              <option value="all">All semesters</option>
              {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <span aria-hidden="true">⌄</span>
          </label>
        </div>
      </header>

      {notice && <p className="att-notice" role="status">{notice}</p>}

      <nav className="att-tabs" aria-label="Attendance sections">
        {[["overview", "Overview"], ["subjects", "By Subject"], ["alerts", "Alerts"], ["predict", "Predictor"], ["reports", "Reports"], ["correct", "Corrections"]].map(([id, label]) => (
          <button key={id} type="button" className={activeSection === id ? "active" : ""} onClick={() => setActiveSection(id)}>{label}</button>
        ))}
      </nav>

      {activeSection === "overview" && (
        <>
          <section className="attendance-calendars" aria-label="Monthly attendance calendars">
            {visibleMonths.map((m) => (
              <AttendanceCalendar key={m.key} monthDef={m} statuses={statusesCache[m.key]} selectedDate={selectedDate} todayKey={todayKey} onSelectDate={setSelectedDate} />
            ))}
          </section>

          <section className="att-day-details panel">
            <h2>{selectedDef?.name} {selectedDate.day} — class details</h2>
            {!selectedRows.length ? (
              <p className="att-empty">No classes were scheduled on this date.</p>
            ) : (
              <ul className="att-day-list">
                {selectedRows.map((r) => (
                  <li key={r.id}>
                    <strong>{r.subject}</strong>
                    <span className={`att-status status-${r.status}`}>{STATUS_LABEL[r.status]}</span>
                    <small>{r.period} · {r.semester}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="attendance-totals" aria-label="Attendance totals">
            <article className="attendance-total total-present"><h2>Total Days Present</h2><strong>{stats.attended}</strong></article>
            <article className="attendance-total total-absent"><h2>Total Days Absent</h2><strong>{stats.absent}</strong></article>
            <article className="attendance-total total-late"><h2>Total Days Late</h2><strong>{stats.late}</strong></article>
            <article className="attendance-total"><h2>Attendance Rate</h2><strong>{stats.percent ?? "—"}%</strong></article>
          </section>

          <section className="attendance-breakdown">
            <div className="attendance-breakdown-heading">
              <h2>Attendance Breakdown</h2>
              <button type="button" onClick={() => setShowDetails((v) => !v)} aria-expanded={showDetails}>
                {showDetails ? "Hide Attendance Report" : "View Attendance Report"}
              </button>
            </div>
            <div className="attendance-charts">
              <article className="attendance-chart-card attendance-donut-card">
                <h3>Attendance Overview</h3>
                <div className="attendance-donut" style={{ "--attendance-rate": `${stats.percent ?? 0}%` }}>
                  <div><span>Present</span><strong>{stats.percent ?? "—"}%</strong></div>
                </div>
              </article>
              <article className="attendance-chart-card semester-card">
                <div className="semester-card-heading">
                  <h3>Semester Trend</h3>
                  <div className="attendance-legend chart-legend">
                    <span><i className="legend-present" />Attended %</span>
                  </div>
                </div>
                <div className="att-trend">
                  {trend.map((t) => (
                    <div className="att-trend-col" key={t.month} title={`${t.month}: ${t.percent}%`}>
                      <div className="att-trend-bar" style={{ height: `${t.percent}%` }} />
                      <span>{t.month}</span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
            {showDetails && (
              <div className="attendance-detail-table" role="region" aria-label="Attendance report details">
                <div><span>Date range</span><strong>{visibleMonths.map((m) => `${m.name} ${m.year}`).join(" – ")}</strong></div>
                <div><span>Days present</span><strong>{stats.attended}</strong></div>
                <div><span>Days absent</span><strong>{stats.absent}</strong></div>
                <div><span>Days late</span><strong>{stats.late}</strong></div>
                <div><span>Attendance %</span><strong>{stats.percent ?? "—"}%</strong></div>
              </div>
            )}
          </section>
        </>
      )}

      {activeSection === "subjects" && (
        <section className="panel att-section">
          <div className="att-section-head">
            <h2>Subject-wise attendance</h2>
            <select value={semester} onChange={(e) => setSemester(e.target.value)} aria-label="Filter by semester">
              <option value="all">All semesters</option>
              {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="att-subject-grid">
            {subjects.map((s) => (
              <article className={`att-subject-card ${s.percent !== null && s.percent < 75 ? "low" : ""}`} key={s.subject}>
                <div className="att-subject-head">
                  <strong>{s.subject}</strong>
                  <span className={`att-badge ${s.percent !== null && s.percent < 75 ? "bad" : s.percent >= 85 ? "good" : "warn"}`}>
                    {s.percent ?? "—"}%
                  </span>
                </div>
                <ProgressBar percent={s.percent} />
                <div className="att-subject-meta">
                  <span>{s.attended}/{s.total} attended</span>
                  <span>{s.absent} absent</span>
                  <span>{s.late} late</span>
                </div>
              </article>
            ))}
          </div>
          <h3 className="att-subhead">Semester comparison</h3>
          <div className="att-semester-cards">
            {semestersCmp.map((s) => (
              <article className="att-semester-card" key={s.semester}>
                <strong>{s.semester}</strong>
                <span className="att-semester-pct">{s.percent ?? "—"}%</span>
                <small>{s.attended}/{s.total} classes</small>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeSection === "alerts" && (
        <section className="panel att-section">
          <h2>Attendance alerts</h2>
          <p className="att-note">Subjects below <strong>75%</strong> are flagged. Maintain 75%+ to stay eligible for exams.</p>
          {!alerts.length ? (
            <p className="att-empty">All subjects are at or above 75% — no active alerts.</p>
          ) : (
            <ul className="att-alert-list">
              {alerts.map((a) => (
                <li key={a.id} className="att-alert low">
                  <div>
                    <strong>{a.subject} — {a.percent}%</strong>
                    <p>{a.message}</p>
                  </div>
                  <button type="button" className="secondary-button" onClick={() => dismissAlert(a)}>Dismiss</button>
                </li>
              ))}
            </ul>
          )}
          {dismissedAlerts.length > 0 && (
            <>
              <h3 className="att-subhead">Notification history</h3>
              <ul className="att-alert-history">
                {dismissedAlerts.map((a) => (
                  <li key={a.id}><span>{a.subject} — {a.percent}%</span><small>{new Date(a.dismissedAt).toLocaleDateString()}</small></li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {activeSection === "predict" && (
        <section className="panel att-section">
          <h2>Attendance predictor</h2>
          <p className="att-note">Calculates how many classes you must attend (or can still miss) to hit your target. Assumes all future scheduled classes happen as expected.</p>
          <div className="att-predict-controls">
            <label>
              <span>Subject</span>
              <select value={predSubject} onChange={(e) => setPredSubject(e.target.value)}>
                <option value="all">Overall</option>
                {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <div className="att-targets">
              <span>Target</span>
              {TARGETS.map((t) => (
                <button key={t} type="button" className={target === t ? "active" : ""} onClick={() => setTarget(t)}>{t}%</button>
              ))}
            </div>
          </div>
          {prediction && (
            <div className="att-predict-results">
              <div className="att-predict-card">
                <strong>{prediction.current}%</strong>
                <span>current attendance</span>
              </div>
              <div className="att-predict-card">
                <strong>{prediction.neededConsecutive}</strong>
                <span>consecutive classes to attend to reach {target}%</span>
              </div>
              <div className="att-predict-card">
                <strong>{prediction.canMiss}</strong>
                <span>classes you can still miss at {target}%</span>
              </div>
            </div>
          )}
        </section>
      )}

      {activeSection === "reports" && (
        <section className="panel att-section">
          <h2>Download reports</h2>
          <div className="att-report-controls">
            <label>
              <span>Report type</span>
              <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="monthly">Monthly</option>
                <option value="semester">Semester-wise</option>
                <option value="subject">Subject-wise</option>
              </select>
            </label>
            {reportType === "subject" && (
              <label>
                <span>Subject</span>
                <select value={reportSubject} onChange={(e) => setReportSubject(e.target.value)}>
                  <option value="all">All subjects</option>
                  {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
            )}
            {reportType !== "subject" && (
              <label>
                <span>Semester</span>
                <select value={semester} onChange={(e) => setSemester(e.target.value)}>
                  <option value="all">All semesters</option>
                  {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
            )}
          </div>
          <p className="att-note">{reportRows.length} records in this report.</p>
          <div className="att-report-actions">
            <button type="button" className="primary-button" onClick={() => downloadReport("csv")}>⬇ Download Excel (CSV)</button>
            <button type="button" className="secondary-button" onClick={() => downloadReport("pdf")}>🖨 Download PDF</button>
          </div>
        </section>
      )}

      {activeSection === "correct" && (
        <section className="panel att-section">
          <h2>Attendance correction</h2>
          <p className="att-note">Request a fix for a wrongly marked day. Official records only change after admin approval.</p>
          <form className="att-corr-form" onSubmit={submitCorrection}>
            <label>
              <span>Date</span>
              <select value={corrForm.date} onChange={(e) => setCorrForm((f) => ({ ...f, date: e.target.value }))} required>
                <option value="">Select date…</option>
                {[...new Set(records.map((r) => r.date))].sort().map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label>
              <span>Subject</span>
              <select value={corrForm.subject} onChange={(e) => setCorrForm((f) => ({ ...f, subject: e.target.value }))}>
                {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label>
              <span>Correct status</span>
              <select value={corrForm.status} onChange={(e) => setCorrForm((f) => ({ ...f, status: e.target.value }))}>
                {["present", "absent", "late"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </label>
            <label className="att-corr-reason">
              <span>Reason</span>
              <input type="text" value={corrForm.reason} onChange={(e) => setCorrForm((f) => ({ ...f, reason: e.target.value }))} placeholder="e.g. Was present, marked absent by mistake" required />
            </label>
            <button type="submit" className="primary-button">Submit request</button>
          </form>

          <h3 className="att-subhead">Correction requests</h3>
          {!corrections.length ? (
            <p className="att-empty">No correction requests yet.</p>
          ) : (
            <ul className="att-corr-list">
              {corrections.map((c) => (
                <li key={c.id} className={`att-corr-item ${c.status}`}>
                  <div className="att-corr-info">
                    <strong>{c.date} · {c.subject}</strong>
                    <span>{STATUS_LABEL[c.currentStatus]} → {STATUS_LABEL[c.requestedStatus]}</span>
                    <p>{c.reason}</p>
                    <small>{new Date(c.createdAt).toLocaleString()}</small>
                  </div>
                  <span className={`att-corr-status ${c.status}`}>{c.status}</span>
                  {c.status === "pending" && (
                    <span className="att-corr-actions">
                      <button type="button" className="secondary-button" onClick={() => reviewCorrection(c.id, true)}>Approve</button>
                      <button type="button" className="secondary-button" onClick={() => reviewCorrection(c.id, false)}>Reject</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
