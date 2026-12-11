import { useEffect, useRef, useState } from "react";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Download,
  Trash2,
} from "lucide-react";
import { useDashboard } from "./DashboardContext";
import {
  listDocuments,
  uploadDocument,
  downloadDocument,
  deleteDocument,
} from "./documentsApi.js";
import "./documents.css";

const allowedExt = [".pdf", ".docx", ".pptx", ".txt", ".png", ".jpg", ".jpeg"];
const maxMb = 10;

const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function checkFile(file) {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!allowedExt.includes(ext))
    return `type not allowed (use ${allowedExt.join(", ")})`;
  if (file.size > maxMb * 1024 * 1024) return `larger than ${maxMb} MB`;
  if (file.size === 0) return "file is empty";
  return "";
}

export default function Documents() {
  const { units } = useDashboard();
  const [docs, setDocs] = useState([]);
  const [filterUnit, setFilterUnit] = useState("");
  const [uploadUnit, setUploadUnit] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listDocuments(filterUnit || undefined)
      .then((rows) => !cancelled && setDocs(rows))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filterUnit]);

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setError("");
    setUploading(true);
    const failures = [];

    for (const file of files) {
      const problem = checkFile(file);
      if (problem) {
        failures.push(`${file.name}: ${problem}`);
        continue;
      }
      try {
        const doc = await uploadDocument(file, {
          unitId: uploadUnit || undefined,
        });
        if (!filterUnit || String(doc.unitId) === filterUnit)
          setDocs((prev) => [doc, ...prev]);
      } catch (err) {
        failures.push(`${file.name}: ${err.message}`);
      }
    }

    if (failures.length) setError(failures.join("\n"));
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleDownload(doc) {
    try {
      await downloadDocument(doc);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Delete "${doc.title}"?`)) return;
    try {
      await deleteDocument(doc.id);
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    } catch (err) {
      setError(err.message);
    }
  }

  const unitCode = (id) => units.find((u) => u.id === id)?.code;

  return (
    <div className="docs-page">
      <div className="docs-header">
        <h2>Documents</h2>
        <div className="docs-controls">
          <select
            className="docs-select"
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value)}
          >
            <option value="">All units</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.code}
              </option>
            ))}
          </select>
          <select
            className="docs-select"
            value={uploadUnit}
            onChange={(e) => setUploadUnit(e.target.value)}
            title="Unit for new uploads"
          >
            <option value="">Upload to: no unit</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                Upload to: {u.code}
              </option>
            ))}
          </select>
          <button
            className="docs-upload-btn"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={16} /> {uploading ? "Uploading…" : "Upload files"}
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={allowedExt.join(",")}
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div
        className={`docs-dropzone ${dragOver ? "over" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        Drag files here or click to browse
        <span>PDF, DOCX, PPTX, TXT, PNG, JPG. Up to {maxMb} MB each.</span>
      </div>

      {error && <div className="docs-error">{error}</div>}

      {loading ? (
        <p className="docs-empty">Loading…</p>
      ) : docs.length === 0 ? (
        <p className="docs-empty">
          No documents yet. Upload your notes, slides or past papers.
        </p>
      ) : (
        <ul className="docs-list">
          {docs.map((d) => (
            <li key={d.id} className="docs-item">
              <div className="docs-icon">
                {d.mimeType?.startsWith("image/") ? (
                  <ImageIcon size={18} />
                ) : (
                  <FileText size={18} />
                )}
              </div>
              <div className="docs-info">
                <div className="docs-title" title={d.originalName}>
                  {d.title}
                </div>
                <div className="docs-meta">
                  {[
                    unitCode(d.unitId),
                    formatSize(d.sizeBytes),
                    formatDate(d.createdAt),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <div className="docs-actions">
                <button
                  onClick={() => handleDownload(d)}
                  title="Download"
                  aria-label="Download"
                >
                  <Download size={16} />
                </button>
                <button
                  className="danger"
                  onClick={() => handleDelete(d)}
                  title="Delete"
                  aria-label="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
