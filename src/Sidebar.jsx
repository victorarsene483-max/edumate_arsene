import { useState, useEffect } from "react";
import { useTheme } from "./UseTheme";
import {
  Home,
  BookOpen,
  ClipboardList,
  FileText,
  Calendar,
  Sparkles,
  StickyNote,
  Compass,
  Users,
  BarChart3,
  Settings,
  ChevronRight,
  Sun,
  Moon,
  GraduationCap,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import "./Sidebar.css";

const navItems = [
  { label: "Dashboard", icon: Home },
  { label: "My Units", icon: BookOpen },
  { label: "Assignments", icon: ClipboardList },
  { label: "Documents", icon: FileText },
  { label: "Calendar", icon: Calendar },
  { label: "AI Assistant", icon: Sparkles, liveDot: true },
  { label: "Notes", icon: StickyNote },
  { label: "Resources", icon: Compass },
  { label: "Study Sessions", icon: Users },
  { label: "Grades", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

function getInitials(name = "") {
  return name
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
}

function Sidebar({
  user,
  onLogout,
  activeItem = "Dashboard",
  onNavigate = () => {},
  badges = {},
}) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  // Every colour in the app reads this attribute through theme.css
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!isMobileOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setIsMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileOpen]);

  function handleNavClick(label) {
    onNavigate(label);
    setIsMobileOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="sidebar-hamburger"
        onClick={() => setIsMobileOpen(true)}
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>

      {isMobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar${isMobileOpen ? " open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-top">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">
              <GraduationCap size={20} color="currentColor" />
            </div>
            <div>
              <span className="sidebar-logo-text">EduMate</span>
              <span className="sidebar-logo-sub">Student OS</span>
            </div>
            <button
              type="button"
              className="sidebar-close-btn"
              onClick={() => setIsMobileOpen(false)}
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>

          <ul className="sidebar-nav">
            {navItems.map(({ label, icon: Icon, liveDot }) => {
              const isActive = activeItem === label;
              const badgeValue = badges[label];
              return (
                <li key={label}>
                  <button
                    type="button"
                    className={`sidebar-nav-item${isActive ? " active" : ""}`}
                    onClick={() => handleNavClick(label)}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
                    <span>{label}</span>
                    {badgeValue !== undefined && badgeValue !== null && (
                      <span className="sidebar-nav-badge">{badgeValue}</span>
                    )}
                    {liveDot && !badgeValue && (
                      <span
                        aria-hidden="true"
                        style={{
                          marginLeft: "auto",
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: "#10B981",
                          boxShadow: "0 0 8px rgba(16, 185, 129, 0.7)",
                        }}
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="sidebar-bottom">
          <button type="button" className="sidebar-profile" onClick={() => handleNavClick("Settings")}>
            <span className="sidebar-avatar sidebar-avatar-initials">
              {getInitials(user?.name)}
            </span>
            <div className="sidebar-profile-text">
              <p className="sidebar-profile-name">{user?.name || "Student"}</p>
              <p className="sidebar-profile-link" title={user?.email}>
                {user?.email || ""}
              </p>
            </div>
            <ChevronRight size={16} className="sidebar-chevron" />
          </button>

          <button
            type="button"
            className="sidebar-theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
          >
            <span className="sidebar-theme-label">
              {isDark ? <Moon size={16} /> : <Sun size={16} />}
              {isDark ? "Dark Mode" : "Light Mode"}
            </span>
            <span className={`theme-switch${isDark ? " on" : ""}`} aria-hidden="true">
              <span className="theme-switch-knob" />
            </span>
          </button>

          <button type="button" className="sidebar-logout" onClick={onLogout}>
            <span className="sidebar-theme-label">
              <LogOut size={16} />
              Log out
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;