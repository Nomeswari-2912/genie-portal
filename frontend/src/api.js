// Shared fetch wrapper for Genie API calls.
// - Converts browser "Failed to fetch"/NetworkError into a clear message.
// - Adds a timeout so a hung backend doesn't leave the UI stuck forever.
// - Does NOT set Content-Type — FormData must set its own multipart boundary.

export const API_TIMEOUT_MS = 120000; // resume extraction can take a while (AI calls)

export async function apiFetch(url, options = {}, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The request timed out. Check your connection and try again.");
    }
    throw new Error(
      "Cannot reach the Genie server. Make sure `npm run dev` is running and the app is open at http://127.0.0.1:5173, then retry."
    );
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
  }
}
