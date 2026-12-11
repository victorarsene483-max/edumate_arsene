import { Download, LogOut, Moon, Sun, Trash2 } from "lucide-react";
import { useTheme } from "./UseTheme.js";
import { useDashboard } from "./DashboardContext.jsx";
import { PageHeader } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./SettingsPage.css";

function SettingsPage({ user, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const { units, assignments, timetable } = useDashboard();
  const { showToast } = useToast();

  function exportAllData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: { name: user?.name, email: user?.email },
      units,
      assignments,
      timetable,
      notes: JSON.parse(localStorage.getItem("edumate_notes_v1") || "[]"),
      grades: JSON.parse(localStorage.getItem("edumate_grades_v1") || "[]"),
      resourceLinks: JSON.parse(localStorage.getItem("edumate_resource_links_v1") || "[]"),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edumate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ message: "Backup JSON downloaded.", type: "success" });
  }

  function clearLocalData() {
    localStorage.removeItem("edumate_notes_v1");
    localStorage.removeItem("edumate_grades_v1");
    localStorage.removeItem("edumate_resource_links_v1");
    localStorage.removeItem("edumate_resource_stars_v1");
    showToast({ message: "Cleared local notes, grades, and resource links.", type: "info" });
  }

  return (
    <div className="settings-page">
      <PageHeader
        title="Settings"
        subtitle="Manage your profile, appearance, backups, and session."
      />

      <div className="settings-grid">
        <div className="settings-card">
          <h3>Account</h3>
          <div className="settings-row">
            <span style={{ color: "var(--text-2)" }}>Name</span>
            <strong>{user?.name || "Student"}</strong>
          </div>
          <div className="settings-row">
            <span style={{ color: "var(--text-2)" }}>Email</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>{user?.email}</span>
          </div>
          <div className="settings-row">
            <span style={{ color: "var(--text-2)" }}>Time zone</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5 }}>
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </span>
          </div>
        </div>

        <div className="settings-card">
          <h3>Appearance & Data</h3>
          <div className="settings-row">
            <span>Theme ({theme === "dark" ? "Dark" : "Light"})</span>
            <button type="button" className="ui-btn-secondary" onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              Switch to {theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
          <div className="settings-row">
            <span>Export Student OS Backup</span>
            <button type="button" className="ui-btn-primary" onClick={exportAllData}>
              <Download size={15} />
              Export JSON
            </button>
          </div>
          <div className="settings-row">
            <span>Clear Local Notes & Grades</span>
            <button type="button" className="ui-btn-secondary" onClick={clearLocalData}>
              <Trash2 size={15} />
              Clear Local
            </button>
          </div>
          <button type="button" className="ui-btn-danger" onClick={onLogout}>
            <LogOut size={15} />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;