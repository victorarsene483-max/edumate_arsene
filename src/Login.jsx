import { useState } from "react";
import { GraduationCap, Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch, setToken } from "./api.js";
import GoogleButton, { AuthDivider } from "./GoogleButton.jsx";
import "./Login.css"; // paste google-auth.css at the bottom of this file

// Live site: your Render address. Local dev: empty, so the Vite proxy forwards /api to localhost:3001
const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

function LoginForm({ onLogin, initialError = "" }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError("");
    setPassword("");
  };

  const handleGoogle = () => {
    setLoading(true);
    window.location.href = `${API_URL}/api/auth/google`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isRegister && !name.trim()) {
      setError("Enter your name to continue.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (isRegister && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await apiFetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
        });
      }

      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      setToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message || "Can't reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-glow" aria-hidden="true" />
      <form className="login-form" onSubmit={handleSubmit}>
        <div className="login-brand">
          <div className="login-brand-icon">
            <GraduationCap size={22} />
          </div>
          <div className="login-brand-text">
            <span className="login-brand-name">EduMate</span>
            <span className="login-brand-sub">STUDENT OS</span>
          </div>
        </div>

        <h1 className="login-title">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="login-subtitle">
          {isRegister
            ? "Sign up to organize your units, deadlines, and study sessions."
            : "Enter your credentials to open your Student OS."}
        </p>

        {isRegister && (
          <label className="login-field">
            <span className="login-label">Full name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              autoComplete="name"
              className="login-input"
            />
          </label>
        )}

        <label className="login-field">
          <span className="login-label">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="yourname@gmail.com"
            autoComplete="email"
            className="login-input"
          />
        </label>

        <label className="login-field">
          <span className="login-label">Password</span>
          <div className="login-password-wrap">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={isRegister ? "new-password" : "current-password"}
              className="login-input login-input-password"
            />
            <button
              type="button"
              className="login-eye-btn"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="login-submit" disabled={loading}>
          {loading ? (
            <>
              <Loader2 size={16} className="login-spin" />
              <span>Please wait…</span>
            </>
          ) : isRegister ? (
            "Create account"
          ) : (
            "Log in"
          )}
        </button>

        <AuthDivider />
        <GoogleButton disabled={loading} onClick={handleGoogle} />

        <p className="login-switch">
          {isRegister ? "Already have an account?" : "New to EduMate?"}{" "}
          <button type="button" className="login-switch-btn" onClick={switchMode}>
            {isRegister ? "Log in" : "Create an account"}
          </button>
        </p>
      </form>
    </div>
  );
}

export default LoginForm;