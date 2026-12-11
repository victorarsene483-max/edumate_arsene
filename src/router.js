export const ROUTES = {
  Dashboard: "#/dashboard",
  "My Units": "#/units",
  Assignments: "#/assignments",
  Documents: "#/documents",
  Calendar: "#/calendar",
  "AI Assistant": "#/assistant",
  Notes: "#/notes",
  Resources: "#/resources",
  "Study Sessions": "#/sessions",
  Grades: "#/grades",
  Settings: "#/settings",
};

const HASH_TO_PAGE = Object.fromEntries(
  Object.entries(ROUTES).map(([label, hash]) => [hash.toLowerCase(), label])
);

export function getPageFromHash(hash = window.location.hash) {
  const clean = (hash || "").split("?")[0].toLowerCase();
  return HASH_TO_PAGE[clean] || "Dashboard";
}

export function navigateToPage(label) {
  const targetHash = ROUTES[label] || "#/dashboard";
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}