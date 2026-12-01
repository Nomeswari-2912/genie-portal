// Portal activity tracking — records one "session" ping per browser session
// so the Usage Report can show real login/session analytics. Works with
// DynamoDB online (POST /api/track-activity) and offline (localStorage).

const STORAGE_KEY = "genie-activity-log";
const PING_FLAG = "genie-activity-pinged";
const MAX_LOCAL_ENTRIES = 1000;

function sessionId() {
  try {
    let id = sessionStorage.getItem("genie-session-id");
    if (!id) {
      id = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem("genie-session-id", id);
    }
    return id;
  } catch {
    return null;
  }
}

function appendLocal(entry) {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    list.push(entry);
    // Cap growth — analytics only needs recent history.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-MAX_LOCAL_ENTRIES)));
  } catch {
    // localStorage unavailable — ignore.
  }
}

/** Fire once per browser tab session. Safe to call on every app mount. */
export function trackPortalActivity() {
  try {
    if (sessionStorage.getItem(PING_FLAG)) return;
    sessionStorage.setItem(PING_FLAG, "1");
  } catch {
    // sessionStorage unavailable — still try to ping.
  }

  const sid = sessionId();
  const entry = {
    userId: "default-user",
    at: new Date().toISOString(),
    kind: "session",
    sessionId: sid || undefined,
    page: typeof window !== "undefined" ? window.location.hash || window.location.pathname : undefined,
  };

  // Always keep a local copy so offline stats include this session.
  appendLocal(entry);

  fetch("/api/track-activity", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(entry),
    keepalive: true,
  }).catch(() => {
    // Offline or endpoint missing — local copy already stored.
  });
}
