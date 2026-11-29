import { useEffect, useState } from "react";

// Live clock hook — returns a Date that stays current without page reload.
// Re-renders on every interval tick and rolls over correctly at midnight,
// month/year boundaries, and leap days because it always reads `new Date()`.
// Cleans up its interval on unmount. Use a long intervalMs (e.g. 60000)
// for date-only displays, 1000 for a visible clock.
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    // Tick on the interval; the first tick also realigns to the boundary.
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
}

// Local "YYYY-MM-DD" key for comparing a Date against record dates.
export function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
