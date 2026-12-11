import { useState, useEffect, useMemo } from "react";
import { Plus, StickyNote, Trash2, Download } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { PageHeader, EmptyState, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./NotesPage.css";

const NOTES_KEY = "edumate_notes_v1";

function loadNotes() {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function NotesPage() {
  const { units } = useDashboard();
  const { showToast } = useToast();

  const [notes, setNotes] = useState(loadNotes);
  const [activeId, setActiveId] = useState(() => loadNotes()[0]?.id ?? null);
  const [query, setQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("all");
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  }, [notes]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeId) || null,
    [notes, activeId]
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (unitFilter !== "all" && String(n.unitId) !== unitFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      );
    });
  }, [notes, query, unitFilter]);

  function createNote() {
    const next = {
      id: Date.now(),
      unitId: units[0]?.id ? String(units[0].id) : "",
      title: "Untitled Note",
      content: "",
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [next, ...prev]);
    setActiveId(next.id);
  }

  function updateActive(patch) {
    if (!activeNote) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNote.id
          ? { ...n, ...patch, updatedAt: new Date().toISOString() }
          : n
      )
    );
  }

  function handleDownload() {
    if (!activeNote) return;
    const blob = new Blob([`# ${activeNote.title}\n\n${activeNote.content}`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(activeNote.title || "note").replace(/\s+/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDeleteNote() {
    if (!confirmDelete) return;
    const remaining = notes.filter((n) => n.id !== confirmDelete.id);
    setNotes(remaining);
    if (activeId === confirmDelete.id) {
      setActiveId(remaining[0]?.id ?? null);
    }
    setConfirmDelete(null);
    showToast({ message: "Note deleted.", type: "info" });
  }

  return (
    <div className="notes-page">
      <PageHeader
        title="Notes"
        subtitle="Unit-tagged markdown notebooks with instant local autosave."
        actions={
          <button type="button" className="ui-btn-primary" onClick={createNote}>
            <Plus size={16} />
            New Note
          </button>
        }
      />

      <div className="notes-shell">
        <aside className="notes-sidebar">
          <input
            type="search"
            className="notes-search"
            placeholder="Search notes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="notes-select"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            aria-label="Filter notes by unit"
          >
            <option value="all">All units</option>
            {units.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.code}
              </option>
            ))}
          </select>

          <div className="notes-list">
            {filteredNotes.length === 0 ? (
              <p style={{ margin: "8px 0", fontSize: 12.5, color: "var(--text-2)" }}>
                No notes yet. Click New Note to start writing.
              </p>
            ) : (
              filteredNotes.map((n) => {
                const unit = units.find((u) => String(u.id) === String(n.unitId));
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`notes-list-item ${activeId === n.id ? "is-active" : ""}`}
                    onClick={() => setActiveId(n.id)}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{n.title || "Untitled"}</div>
                    <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 4, fontFamily: "var(--font-mono)" }}>
                      {unit ? unit.code : "General"} •{" "}
                      {new Date(n.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {activeNote ? (
          <section className="notes-editor-card">
            <div className="notes-editor-top">
              <input
                type="text"
                className="notes-title-input"
                value={activeNote.title}
                onChange={(e) => updateActive({ title: e.target.value })}
                placeholder="Note title..."
              />
              <select
                className="notes-select"
                style={{ width: "auto" }}
                value={activeNote.unitId}
                onChange={(e) => updateActive({ unitId: e.target.value })}
              >
                <option value="">General</option>
                {units.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.code}
                  </option>
                ))}
              </select>
              <button type="button" className="ui-btn-secondary" onClick={handleDownload}>
                <Download size={14} />
                Export .md
              </button>
              <button
                type="button"
                className="ui-btn-danger"
                onClick={() => setConfirmDelete(activeNote)}
              >
                <Trash2 size={14} />
              </button>
            </div>

            <textarea
              className="notes-textarea"
              placeholder="Write lecture notes, formulas, or revision summaries in Markdown..."
              value={activeNote.content}
              onChange={(e) => updateActive({ content: e.target.value })}
            />

            <div className="notes-footer">
              <span>Saved locally</span>
              <span>
                {activeNote.content.trim() ? activeNote.content.trim().split(/\s+/).length : 0} words
              </span>
            </div>
          </section>
        ) : (
          <EmptyState
            icon={StickyNote}
            title="Select or create a note"
            description="Keep lecture notes and exam summaries organized by course unit."
            actionLabel="Create First Note"
            onAction={createNote}
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete note?"
        message={`Remove "${confirmDelete?.title || "this note"}" permanently?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteNote}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

export default NotesPage;