import { useEffect, useState } from "react";
import { importNotification } from "./notificationsApi";

const KEY = "edumate-pending-share";

// At load, before login: remember what was shared and clean the address bar
(function captureShare() {
  const p = new URLSearchParams(window.location.search);
  const text = [p.get("title"), p.get("text"), p.get("url")].filter(Boolean).join("\n").trim();
  if (!text) return;
  sessionStorage.setItem(KEY, text.slice(0, 2000));
  const clean = new URL(window.location.href);
  ["title", "text", "url"].forEach((k) => clean.searchParams.delete(k));
  window.history.replaceState({}, "", clean.pathname + clean.search + clean.hash);
})();

export function useShareTarget(user) {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!user) return;
    const text = sessionStorage.getItem(KEY);
    if (!text) return;
    sessionStorage.removeItem(KEY);
    setStatus({ type: "info", message: "Reading the shared message…" });
    importNotification(text)
      .then(() => {
        setStatus({ type: "success", message: "Added to your notifications." });
        window.dispatchEvent(new Event("edumate:data-changed")); // the bell reloads
      })
      .catch((err) => setStatus({ type: "error", message: err.message }));
  }, [user]);

  return [status, () => setStatus(null)];
}