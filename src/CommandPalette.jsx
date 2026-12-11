import { useState, useEffect, useMemo } from "react";
import { Search } from "lucide-react";
import { ROUTES } from "./router.js";
import { useDashboard } from "./DashboardContext.jsx";
import "./CommandPalette.css";

function CommandPalette({ onNavigate }) {
  const { units, assignments } = useDashboard();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery("");
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageHits = Object.keys(ROUTES)
      .filter((label) => !q || label.toLowerCase().includes(q))
      .map((label) => ({ id: `page-${label}`, label, meta: "Page", target: label }));

    const unitHits = units
      .filter((u) => !q || `${u.code} ${u.name}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((u) => ({ id: `unit-${u.id}`, label: `${u.code} — ${u.name}`, meta: "Unit", target: "My Units" }));

    const taskHits = assignments
      .filter((a) => !a.completed && (!q || a.title.toLowerCase().includes(q)))
      .slice(0, 4)
      .map((a) => ({ id: `task-${a.id}`, label: a.title, meta: "Assignment", target: "Assignments" }));

    return [...pageHits, ...unitHits, ...taskHits].slice(0, 10);
  }, [query, units, assignments]);

  if (!open) return null;

  return (
    <div className="cmd-overlay" onClick={() => setOpen(false)}>
      <div className="cmd-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-wrap">
          <Search size={16} style={{ color: "var(--text-2)" }} />
          <input
            type="text"
            className="cmd-input"
            placeholder="Jump to page, unit, or assignment..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <span className="cmd-kbd">Esc</span>
        </div>
        <div className="cmd-list">
          {results.length === 0 ? (
            <p style={{ margin: 12, fontSize: 13, color: "var(--text-2)" }}>No matches found.</p>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                className="cmd-item"
                onClick={() => {
                  onNavigate(r.target);
                  setOpen(false);
                }}
              >
                <span>{r.label}</span>
                <span className="cmd-kbd">{r.meta}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;