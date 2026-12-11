import { getToken } from "./api.js";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const auth = () => ({ Authorization: `Bearer ${getToken()}` });

async function parse(res) {
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const listDocuments = (unitId) =>
  fetch(`${API_URL}/api/documents${unitId ? `?unitId=${unitId}` : ""}`, { headers: auth() }).then(parse);

export function uploadDocument(file, { title, unitId } = {}) {
  const form = new FormData();
  form.append("file", file);
  if (title) form.append("title", title);
  if (unitId) form.append("unitId", unitId);
  // No content-type header: the browser sets it, including the multipart boundary
  return fetch(`${API_URL}/api/documents`, { method: "POST", headers: auth(), body: form }).then(parse);
}

export async function downloadDocument(doc) {
  const res = await fetch(`${API_URL}/api/documents/${doc.id}/download`, { headers: auth() });
  if (!res.ok) throw new Error("Download failed");
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: doc.originalName });
  a.click();
  URL.revokeObjectURL(url);
}

export const deleteDocument = (id) =>
  fetch(`${API_URL}/api/documents/${id}`, { method: "DELETE", headers: auth() }).then(parse);