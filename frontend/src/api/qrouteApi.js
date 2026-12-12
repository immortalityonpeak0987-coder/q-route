const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (typeof err?.detail === "string") {
        detail = err.detail;
      } else if (Array.isArray(err?.detail)) {
        detail = err.detail.map((d) => d?.msg || JSON.stringify(d)).join("; ");
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function fetchPresets() {
  const data = await request("/presets");
  return data.presets ?? [];
}

export function solveClassical(payload) {
  return request("/solve/classical", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function solveQuantum(payload) {
  return request("/solve/quantum", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
