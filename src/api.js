const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "token";

let activeSlowRequests = 0;
let isOffline = typeof navigator !== "undefined" ? !navigator.onLine : false;
const listeners = new Set();

function emitNetworkStatus() {
  const status = { offline: isOffline, slow: activeSlowRequests > 0 };
  listeners.forEach((fn) => fn(status));
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    isOffline = false;
    emitNetworkStatus();
  });
  window.addEventListener("offline", () => {
    isOffline = true;
    emitNetworkStatus();
  });
}

export function subscribeNetworkStatus(fn) {
  listeners.add(fn);
  fn({ offline: isOffline, slow: activeSlowRequests > 0 });
  return () => listeners.delete(fn);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  let markedSlow = false;

  const slowTimer = setTimeout(() => {
    markedSlow = true;
    activeSlowRequests += 1;
    emitNetworkStatus();
  }, 3500);

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Request failed: ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(slowTimer);
    if (markedSlow) {
      activeSlowRequests = Math.max(0, activeSlowRequests - 1);
      emitNetworkStatus();
    }
  }
}

export default apiFetch;