import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X, MessageSquarePlus } from "lucide-react";
import {
  listNotifications,
  markRead,
  markAllRead,
  removeNotification,
  importNotification,
} from "./notificationsApi";
import "./NotificationBell.css";

const SOURCE_LABEL = {
  whatsapp: "WhatsApp",
  manual: "Added by you",
  app: "EduMate",
};

function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

// Looks at the page's real background colour to decide between the light and dark palette
function pageIsDark() {
  const candidates = [
    document.querySelector(".app-main"),
    document.querySelector(".app-layout"),
    document.body,
    document.documentElement,
  ];
  for (const el of candidates) {
    if (!el) continue;
    const bg = getComputedStyle(el).backgroundColor;
    const nums = bg.match(/[\d.]+/g);
    if (!nums) continue;
    const scale = bg.startsWith("color(") ? 255 : 1;
    const [r, g, b, a = 1] = nums.map(Number);
    if (a < 0.1) continue; // transparent: try the next element up
    return 0.299 * r * scale + 0.587 * g * scale + 0.114 * b * scale < 140;
  }
  return false;
}

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(pageIsDark);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const wrapRef = useRef(null);

  const load = useCallback(() => {
    listNotifications()
      .then((data) => {
        setItems(data.items);
        setUnread(data.unread);
      })
      .catch(() => {});
  }, []);

  // Refresh every minute
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function handleOpenItem(n) {
    if (n.readAt) return;
    markRead(n.id).catch(() => {});
    setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, readAt: new Date().toISOString() } : i)));
    setUnread((u) => Math.max(0, u - 1));
  }

  function handleReadAll() {
    markAllRead().catch(() => {});
    setItems((prev) => prev.map((i) => ({ ...i, readAt: i.readAt || new Date().toISOString() })));
    setUnread(0);
  }

  function handleRemove(e, n) {
    e.stopPropagation();
    removeNotification(n.id).catch(() => {});
    setItems((prev) => prev.filter((i) => i.id !== n.id));
    if (!n.readAt) setUnread((u) => Math.max(0, u - 1));
  }

  async function handleImport(e) {
    e.preventDefault();
    const text = pasteText.trim();
    if (importing || text.length < 5) return;
    setImporting(true);
    setImportError("");
    try {
      const created = await importNotification(text);
      setItems((prev) => [created, ...prev]);
      setUnread((u) => u + 1);
      setPasteText("");
      setPasteOpen(false);
    } catch (err) {
      setImportError(err.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className={`bell-wrap${dark ? " bell-dark" : ""}`} ref={wrapRef}>
      <button
        className="bell-btn"
        onClick={() => {
          setDark(pageIsDark());
          if (!open) load();
          setOpen((o) => !o);
        }}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      >
        <Bell size={20} />
        {unread > 0 && <span className="bell-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div className="bell-panel">
          <div className="bell-panel-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button className="bell-link" onClick={handleReadAll}>
                Mark all read
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="bell-empty">You're all caught up.</p>
          ) : (
            <ul className="bell-list">
              {items.map((n) => (
                <li
                  key={n.id}
                  className={`bell-item${n.readAt ? "" : " unread"}`}
                  onClick={() => handleOpenItem(n)}
                >
                  <span className="bell-dot" />
                  <div className="bell-text">
                    <div className="bell-title">{n.title}</div>
                    {n.body && <div className="bell-body">{n.body}</div>}
                    <div className="bell-meta">
                      {SOURCE_LABEL[n.source] || "EduMate"} · {timeAgo(n.createdAt)}
                    </div>
                  </div>
                  <button className="bell-remove" onClick={(e) => handleRemove(e, n)} aria-label="Delete">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="bell-footer">
            {pasteOpen ? (
              <form onSubmit={handleImport} className="bell-paste">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste the WhatsApp announcement here…"
                  rows={4}
                  maxLength={2000}
                  disabled={importing}
                />
                {importError && <div className="bell-paste-error">{importError}</div>}
                <div className="bell-paste-actions">
                  <button
                    type="button"
                    className="bell-link"
                    onClick={() => {
                      setPasteOpen(false);
                      setImportError("");
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bell-paste-submit"
                    disabled={importing || pasteText.trim().length < 5}
                  >
                    {importing ? "Reading…" : "Add notification"}
                  </button>
                </div>
              </form>
            ) : (
              <button className="bell-add" onClick={() => setPasteOpen(true)}>
                <MessageSquarePlus size={15} /> Add from WhatsApp
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}