// Connection to the Career app (the separate hiring platform).
// When CAREER_API_URL and CAREER_API_KEY are set, the careers pages read jobs from it and
// applications are sent to it. When they are not set, the website uses its own database as before.
// Server-side only: the key must never reach the browser.

const TIMEOUT_MS = 15000;

export function careerApiEnabled() {
  return Boolean(process.env.CAREER_API_URL && process.env.CAREER_API_KEY);
}

function apiUrl(path) {
  return `${String(process.env.CAREER_API_URL).replace(/\/+$/, "")}/api/v1${path}`;
}

/**
 * Calls the Career API. Returns { ok, status, data }.
 * Throws only on network errors / timeouts.
 */
export async function careerFetch(path, { method = "GET", body } = {}) {
  const res = await fetch(apiUrl(path), {
    method,
    body,
    headers: { authorization: `Bearer ${process.env.CAREER_API_KEY}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
