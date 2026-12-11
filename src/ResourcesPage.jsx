import { useState, useEffect, useMemo } from "react";
import { Compass, ExternalLink, Plus, Star, Trash2, FileText, X } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { apiFetch } from "./api.js";
import { PageHeader, EmptyState, Skeleton, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./ResourcesPage.css";

const LINKS_KEY = "edumate_resource_links_v1";
const STARS_KEY = "edumate_resource_stars_v1";

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function ResourcesPage() {
  const { units } = useDashboard();
  const { showToast } = useToast();

  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [links, setLinks] = useState(() => loadJson(LINKS_KEY, []));
  const [starredIds, setStarredIds] = useState(() => loadJson(STARS_KEY, []));
  const [filter, setFilter] = useState("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [unitId, setUnitId] = useState("");
  const [category, setCategory] = useState("Reference");

  useEffect(() => {
    localStorage.setItem(LINKS_KEY, JSON.stringify(links));
  }, [links]);

  useEffect(() => {
    localStorage.setItem(STARS_KEY, JSON.stringify(starredIds));
  }, [starredIds]);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/documents")
      .then((res) => {
        if (!cancelled) setDocs(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setDocs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDocs(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleStar(key) {
    setStarredIds((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  }

  function handleAddLink(e) {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    const cleanUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    setLinks((prev) => [
      {
        id: Date.now(),
        title: title.trim(),
        url: cleanUrl,
        unitId,
        category,
      },
      ...prev,
    ]);
    setTitle("");
    setUrl("");
    setIsAddOpen(false);
    showToast({ message: "Resource link saved.", type: "success" });
  }

  function handleDeleteLink() {
    if (!confirmDelete) return;
    setLinks((prev) => prev.filter((l) => l.id !== confirmDelete.id));
    setConfirmDelete(null);
    showToast({ message: "Resource link removed.", type: "info" });
  }

  const combinedItems = useMemo(() => {
    const docItems = docs.map((d) => ({
      key: `doc-${d.id}`,
      kind: "document",
      title: d.title || d.originalName || "Document",
      unitId: d.unitId,
      category: d.status === "ready" ? "Indexed PDF" : d.status || "Document",
      url: null,
    }));
    const linkItems = links.map((l) => ({
      key: `link-${l.id}`,
      kind: "link",
      raw: l,
      title: l.title,
      unitId: l.unitId,
      category: l.category,
      url: l.url,
    }));
    const all = [...linkItems, ...docItems];
    if (filter === "starred") return all.filter((i) => starredIds.includes(i.key));
    if (filter === "links") return all.filter((i) => i.kind === "link");
    if (filter === "docs") return all.filter((i) => i.kind === "document");
    return all;
  }, [docs, links, filter, starredIds]);

  return (
    <div className="resources-page">
      <PageHeader
        title="Resources"
        subtitle="Curated external study links alongside your uploaded course documents."
        actions={
          <button type="button" className="ui-btn-primary" onClick={() => setIsAddOpen(true)}>
            <Plus size={16} />
            Add Link
          </button>
        }
      />

      <div className="resources-toolbar">
        <div className="resources-pills">
          {[
            ["all", "All"],
            ["links", "Saved Links"],
            ["docs", "Uploaded Files"],
            ["starred", "Starred"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`resources-pill ${filter === key ? "is-active" : ""}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loadingDocs ? (
        <Skeleton height={110} count={3} />
      ) : combinedItems.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No resources in this view"
          description="Save helpful websites, documentation, or past-paper links for your units."
          actionLabel="Add Resource Link"
          onAction={() => setIsAddOpen(true)}
        />
      ) : (
        <div className="resources-grid">
          {combinedItems.map((item) => {
            const unit = units.find((u) => String(u.id) === String(item.unitId));
            const isStarred = starredIds.includes(item.key);
            return (
              <div key={item.key} className="resource-card">
                <div>
                  <div className="resource-card-head">
                    <span className="resource-unit-badge">{unit ? unit.code : "General"}</span>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        className="ui-btn-secondary"
                        style={{ padding: "5px 8px" }}
                        onClick={() => toggleStar(item.key)}
                        aria-label="Star resource"
                      >
                        <Star
                          size={14}
                          style={{ color: isStarred ? "var(--amber)" : "var(--text-2)" }}
                          fill={isStarred ? "currentColor" : "none"}
                        />
                      </button>
                      {item.kind === "link" && (
                        <button
                          type="button"
                          className="ui-btn-secondary"
                          style={{ padding: "5px 8px", color: "var(--rose)" }}
                          onClick={() => setConfirmDelete(item.raw)}
                          aria-label="Delete link"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 style={{ margin: "10px 0 4px", font: "700 15px var(--font-display)" }}>
                    {item.title}
                  </h3>
                  <span style={{ fontSize: 12, color: "var(--text-2)" }}>{item.category}</span>
                </div>

                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="resource-link-url"
                  >
                    <ExternalLink size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />
                    {item.url}
                  </a>
                ) : (
                  <span style={{ fontSize: 12, color: "var(--emerald)", display: "flex", alignItems: "center", gap: 6 }}>
                    <FileText size={13} />
                    Available in Documents
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isAddOpen && (
        <div className="ui-confirm-overlay" onClick={() => setIsAddOpen(false)}>
          <div className="ui-confirm-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Add Resource Link</h3>
              <button
                type="button"
                className="ui-btn-secondary"
                style={{ padding: "5px 9px" }}
                onClick={() => setIsAddOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <form
              onSubmit={handleAddLink}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <input
                type="text"
                placeholder="Title (e.g. RFC 9110 HTTP Semantics)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  padding: "9px 11px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--inner)",
                  color: "var(--text)",
                }}
                required
              />
              <input
                type="text"
                placeholder="URL (https://...)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                style={{
                  padding: "9px 11px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--inner)",
                  color: "var(--text)",
                }}
                required
              />
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                style={{
                  padding: "9px 11px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--inner)",
                  color: "var(--text)",
                }}
              >
                <option value="">General</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code}
                  </option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{
                  padding: "9px 11px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--inner)",
                  color: "var(--text)",
                }}
              >
                <option value="Reference">Reference</option>
                <option value="Past Papers">Past Papers</option>
                <option value="Slides">Slides</option>
                <option value="Lab Guide">Lab Guide</option>
              </select>
              <div className="ui-confirm-actions">
                <button type="button" className="ui-btn-secondary" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="ui-btn-primary">
                  Save Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Remove resource link?"
        message={`Delete "${confirmDelete?.title || ""}" from your saved links?`}
        confirmLabel="Remove"
        danger
        onConfirm={handleDeleteLink}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

export default ResourcesPage;