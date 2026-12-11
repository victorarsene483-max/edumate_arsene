import { getToken } from "./api.js";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const headers = () => ({ "content-type": "application/json", Authorization: `Bearer ${getToken()}` });

async function parse(res) {
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

const url = (path = "") => `${API_URL}/api/notifications${path}`;

export const listNotifications = () => fetch(url(), { headers: headers() }).then(parse);
export const markRead = (id) => fetch(url(`/${id}/read`), { method: "PATCH", headers: headers() }).then(parse);
export const markAllRead = () => fetch(url("/read-all"), { method: "POST", headers: headers() }).then(parse);
export const removeNotification = (id) =>
  fetch(url(`/${id}`), { method: "DELETE", headers: headers() }).then(parse);
export const importNotification = (text) =>
  fetch(url("/import"), { method: "POST", headers: headers(), body: JSON.stringify({ text }) }).then(parse);