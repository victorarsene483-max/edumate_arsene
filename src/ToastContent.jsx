import { createContext, useContext, useState, useCallback } from "react";
import { X } from "lucide-react";
import "./Toast.css";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (input) => {
      const opts = typeof input === "string" ? { message: input } : input;
      const id = Date.now() + Math.random();
      const duration = opts.duration ?? 4500;

      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          message: opts.message,
          type: opts.type || "info",
          actionLabel: opts.actionLabel || "",
          onAction: opts.onAction || null,
        },
      ]);

      if (duration > 0) {
        setTimeout(() => dismissToast(id), duration);
      }
      return id;
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item toast-${t.type}`}>
            <span>{t.message}</span>
            <div className="toast-actions">
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  className="toast-action-btn"
                  onClick={() => {
                    t.onAction();
                    dismissToast(t.id);
                  }}
                >
                  {t.actionLabel}
                </button>
              )}
              <button
                type="button"
                className="toast-close-btn"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}