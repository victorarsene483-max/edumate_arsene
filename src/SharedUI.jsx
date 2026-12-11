import { useEffect, useState } from "react";
import { AlertTriangle, Inbox, RefreshCw, WifiOff, Loader2 } from "lucide-react";
import { subscribeNetworkStatus } from "./api.js";
import "./SharedUI.css";

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="ui-page-header">
      <div>
        <h1 className="ui-page-title">{title}</h1>
        {subtitle && <p className="ui-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, actionLabel, onAction }) {
  return (
    <div className="ui-state-card">
      <div className="ui-state-icon">
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {actionLabel && onAction && (
        <button type="button" className="ui-btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ message = "Could not load this section.", onRetry }) {
  return (
    <div className="ui-state-card" role="alert">
      <div className="ui-state-icon is-error">
        <AlertTriangle size={22} />
      </div>
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="ui-btn-secondary" onClick={onRetry}>
          <RefreshCw size={15} />
          Try again
        </button>
      )}
    </div>
  );
}

export function Skeleton({ height = 84, count = 1 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-box" style={{ height }} />
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") onCancel?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="ui-confirm-overlay" onClick={onCancel}>
      <div
        className="ui-confirm-panel"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{title}</h3>
        {message && <p>{message}</p>}
        <div className="ui-confirm-actions">
          <button type="button" className="ui-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? "ui-btn-danger" : "ui-btn-primary"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function NetworkBanner() {
  const [status, setStatus] = useState({ offline: false, slow: false });

  useEffect(() => subscribeNetworkStatus(setStatus), []);

  if (!status.offline && !status.slow) return null;

  return (
    <div
      className={`ui-network-banner ${status.offline ? "is-offline" : ""}`}
      role="status"
    >
      {status.offline ? (
        <>
          <WifiOff size={15} />
          <span>You are offline. Changes may not save until connection returns.</span>
        </>
      ) : (
        <>
          <Loader2 size={15} />
          <span>Server is waking up — hang tight, this can take a few seconds…</span>
        </>
      )}
    </div>
  );
}