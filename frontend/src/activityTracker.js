// Portal activity tracking — records one "session" ping per browser session
// so the Usage Report can show real login/session analytics. Works with
// DynamoDB online (POST /api/track-activity) and offline (localStorage).

const STORAGE_KEY = "genie-activity-log";
const PING_FLAG = "genie-activity-pinged";
const MAX_LOCAL_ENTRIES = 1000;
const DEFAULT_USER_ID = "default-user";
const ACTIVITY_API_RETRY_DELAY_MS = 60000;
let loginPinged = false;
let currentPage = null;
let segmentStartedAt = 0;
let trackingListenersInstalled = false;
let activityApiUnavailableUntil = 0;
let activityApiRequestPending = false;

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

function saveEvent(entry) {
  appendLocal(entry);
  if (activityApiRequestPending || Date.now() < activityApiUnavailableUntil) return;
  activityApiRequestPending = true;
  fetch("/api/track-activity", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(entry),
    keepalive: true,
  }).then(async (response) => {
    const result = await response.json();
    if (!response.ok || result?.success === false) {
      activityApiUnavailableUntil = Date.now() + ACTIVITY_API_RETRY_DELAY_MS;
    } else {
      activityApiUnavailableUntil = 0;
    }
  }).catch(() => {
    activityApiUnavailableUntil = Date.now() + ACTIVITY_API_RETRY_DELAY_MS;
  }).finally(() => {
    activityApiRequestPending = false;
  });
}

function flushEngagement(stopAfterFlush = false) {
  if (!currentPage || !segmentStartedAt) return;
  const now = Date.now();
  const durationSeconds = Math.floor((now - segmentStartedAt) / 1000);
  segmentStartedAt = stopAfterFlush ? 0 : now;
  if (durationSeconds >= 1) {
    saveEvent({
      userId: DEFAULT_USER_ID,
      at: new Date(now).toISOString(),
      kind: "engagement",
      sessionId: sessionId() || undefined,
      page: currentPage,
      durationSeconds,
    });
  }
}

function installEngagementListeners() {
  if (trackingListenersInstalled || typeof window === "undefined") return;
  trackingListenersInstalled = true;
  window.setInterval(flushEngagement, 30000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushEngagement(true);
    else if (currentPage) segmentStartedAt = Date.now();
  });
  window.addEventListener("pagehide", () => flushEngagement(true));
}

/** Record a tab login once and accumulate visible time by portal section. */
export function trackPortalActivity(activeTool) {
  let alreadyPinged = loginPinged;
  try {
    alreadyPinged = alreadyPinged || Boolean(sessionStorage.getItem(PING_FLAG));
    if (!alreadyPinged) sessionStorage.setItem(PING_FLAG, "1");
  } catch {
    // Keep a module-level guard when sessionStorage is unavailable.
  }

  const sid = sessionId();
  const page = typeof window !== "undefined"
    ? `#/${activeTool || window.location.hash.replace(/^#\/?/, "") || "genie"}`
    : "#/genie";
  if (!alreadyPinged) {
    loginPinged = true;
    saveEvent({
      userId: DEFAULT_USER_ID,
      at: new Date().toISOString(),
      kind: "session",
      sessionId: sid || undefined,
      page,
    });
  }
  if (currentPage !== page) {
    flushEngagement();
    currentPage = page;
    segmentStartedAt = typeof document === "undefined" || document.visibilityState !== "hidden" ? Date.now() : 0;
  }
  installEngagementListeners();
}
