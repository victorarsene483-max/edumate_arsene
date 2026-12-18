import { useEffect, useState } from "react";
import { apiFetch, setToken } from "./api.js";

const ERRORS = {
  google_failed: "Google sign-in didn't work. Please try again.",
  google_unverified: "Your Google email isn't verified. Use another account or sign up with email.",
  google_cancelled: "Google sign-in was cancelled.",
};


export default function useGoogleCallback(onLogin) {
  const [googleError, setGoogleError] = useState("");
  const [finishing, setFinishing] = useState(() => window.location.hash.startsWith("#google_token="));

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("google_token");
    const err = params.get("google_error");
    if (!token && !err) return;

    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (err) {
      setGoogleError(ERRORS[err] || ERRORS.google_failed);
      return;
    }

    setToken(token);
    
    apiFetch("/api/auth/me")
      .then((data) => onLogin(data.user || data))
      .catch(() => setGoogleError(ERRORS.google_failed))
      .finally(() => setFinishing(false));
  }, []);

  return { googleError, finishing };
}