import React, { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../api.js";
import { buildLocalUsageRecords } from "../../localUsageStats.js";
import { filterSortPaginate, recordsToCsv } from "../../../../shared/usageModel.js";

export function formatDateTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) +
    " " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const PAGE_SIZES = [10, 25, 50];

/**
 * Generic drill-down modal for the Usage Report.
 * Fetches real records (server or localStorage fallback), then provides
 * search, column sorting, type filters, pagination, CSV export and detail rows.
 */
export default function UsageDetailModal({
  title,
  subtitle,
  type,
  rangeQuery = "",
  localMode = false,
  localRange = null,   // { from, to } ms | { days } | null — used only when localMode
  localFilters = {},
  columns,
  filters = [],          // [{ key, label, options: [{value,label}] | "auto" }]
  summaryChips = [],     // [{ label, count, active, onClick }]
  clientFilter = null,   // (record) => boolean, always applied
  rowDetail = null,      // (record) => ReactNode rendered when row expanded
  onClose,
}) {
  const [allRecords, setAllRecords] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState(columns.find((c) => c.sortKey)?.sortKey || null);
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filterValues, setFilterValues] = useState({});
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    const done = (records) => {
      if (cancelled) return;
      setAllRecords(Array.isArray(records) ? records : []);
      setLoading(false);
    };
    const fail = (err) => {
      if (cancelled) return;
      setLoadError(err?.message || "Could not load records.");
      setAllRecords([]);
      setLoading(false);
    };

    if (localMode) {
      try {
        done(buildLocalUsageRecords(type, localRange, localFilters) || []);
      } catch (err) { fail(err); }
      return () => { cancelled = true; };
    }

    const fetchPages = async () => {
      const records = [];
      let page = 1;
      let pages = 1;
      do {
        const res = await apiFetch(`/api/usage/records?type=${encodeURIComponent(type)}&page=${page}&pageSize=200&${rangeQuery}`);
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || "Could not load records.");
        records.push(...(body.records || []));
        pages = body.pages || 1;
        page += 1;
      } while (!cancelled && page <= pages);
      done(records);
    };
    fetchPages()
      .catch(fail);
    return () => { cancelled = true; };
  }, [type, rangeQuery, localMode, localRange, localFilters]);

  // Auto-derive filter options from the loaded records when "auto".
  const resolvedFilters = useMemo(() => filters.map((f) => {
    if (f.options !== "auto") return f;
    const values = [...new Set((allRecords || []).map((r) => r[f.key]).filter((v) => v !== null && v !== undefined && v !== ""))]
      .sort((a, b) => String(a).localeCompare(String(b)));
    return { ...f, options: values.map((v) => ({ value: v, label: String(v) })) };
  }), [filters, allRecords]);

  const filtered = useMemo(() => {
    let out = allRecords || [];
    if (clientFilter) out = out.filter(clientFilter);
    for (const [key, value] of Object.entries(filterValues)) {
      if (value === "" || value === null || value === undefined) continue;
      if (value === "__none__") {
        out = out.filter((r) => r[key] === null || r[key] === undefined || r[key] === "");
      } else {
        out = out.filter((r) => String(r[key] ?? "") === String(value));
      }
    }
    return out;
  }, [allRecords, clientFilter, filterValues]);

  const result = useMemo(
    () => filterSortPaginate(filtered, { q, sortKey, sortDir, page, pageSize }),
    [filtered, q, sortKey, sortDir, page, pageSize]
  );

  useEffect(() => { setPage(1); }, [q, filterValues, sortKey, sortDir, pageSize, type]);

  const hasActiveFilters = q.trim() !== "" || Object.values(filterValues).some((v) => v !== "" && v != null);

  const clearFilters = () => {
    setQ("");
    setFilterValues({});
    setPage(1);
  };

  const exportCsv = () => {
    const csv = recordsToCsv(filtered, columns);
    downloadCsv(`usage-${type}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const toggleSort = (col) => {
    if (!col.sortKey) return;
    if (sortKey === col.sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.sortKey);
      setSortDir("desc");
    }
  };

  const rowId = (record, index) => record?.id ?? record?.userId ?? record?.at ?? index;

  return (
    <div className="usage-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="usage-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="usage-modal-head">
          <div>
            <button type="button" className="usage-back-btn" onClick={onClose}>← Back to report</button>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="usage-modal-head-actions">
            <span className="usage-modal-count">{result.total} record{result.total === 1 ? "" : "s"}</span>
            <button type="button" className="secondary-button" onClick={exportCsv} disabled={!filtered.length}>
              ⭳ Export CSV
            </button>
            <button type="button" className="usage-modal-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </header>

        {summaryChips.length > 0 && (
          <div className="usage-modal-chips">
            {summaryChips.map((chip) => {
              const active = filterValues[chip.filterKey] === chip.filterValue;
              return (
                <button
                  key={chip.label}
                  type="button"
                  className={`usage-chip ${active ? "active" : ""}`}
                  onClick={() => setFilterValues((prev) => ({
                    ...prev,
                    [chip.filterKey]: active ? "" : chip.filterValue,
                  }))}
                >
                  {chip.label} <strong>{chip.count}</strong>
                </button>
              );
            })}
          </div>
        )}

        <div className="usage-modal-toolbar">
          <input
            type="search"
            className="usage-search"
            placeholder="Search records…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search records"
          />
          {resolvedFilters.map((f) => (
            <select
              key={f.key}
              className="usage-filter-select"
              value={filterValues[f.key] ?? ""}
              onChange={(e) => setFilterValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
              aria-label={`Filter by ${f.label}`}
            >
              <option value="">{f.label}: all</option>
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          ))}
          {hasActiveFilters && (
            <button type="button" className="usage-clear-btn" onClick={clearFilters}>Clear filters</button>
          )}
        </div>

        {loading ? (
          <div className="usage-modal-empty">Loading records…</div>
        ) : loadError ? (
          <div className="usage-modal-empty usage-modal-error" role="alert">{loadError}</div>
        ) : !result.total ? (
          <div className="usage-modal-empty">
            {hasActiveFilters || clientFilter
              ? "No records match the current filters."
              : "No records in this category yet."}
          </div>
        ) : (
          <div className="usage-table-wrap">
            <table className="usage-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={col.sortKey ? "sortable" : ""}
                      onClick={() => toggleSort(col)}
                    >
                      {col.label}
                      {col.sortKey && sortKey === col.sortKey && (
                        <span className="sort-arrow">{sortDir === "asc" ? " ▲" : " ▼"}</span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.records.map((record, index) => {
                  const id = rowId(record, index);
                  const expanded = rowDetail && expandedId === id;
                  return (
                    <React.Fragment key={id}>
                      <tr
                        className={rowDetail ? "clickable" : ""}
                        onClick={rowDetail ? () => setExpandedId(expanded ? null : id) : undefined}
                      >
                        {columns.map((col) => (
                          <td key={col.key}>
                            {col.render ? col.render(record) : (record[col.key] ?? "—")}
                          </td>
                        ))}
                      </tr>
                      {expanded && (
                        <tr className="usage-detail-row">
                          <td colSpan={columns.length}>{rowDetail(record)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="usage-modal-footer">
          <div className="usage-pagination">
            <button type="button" disabled={result.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>← Prev</button>
            <span>Page {result.page} of {result.pages}</span>
            <button type="button" disabled={result.page >= result.pages} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
          <label className="usage-page-size">
            Rows:
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
              {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </footer>
      </div>
    </div>
  );
}
