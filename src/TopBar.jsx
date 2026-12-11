import { useState, useRef, useEffect } from "react";
import { Calendar, ChevronDown, Check } from "lucide-react";
import NotificationBell from "./NotificationBell.jsx";
import "./Topbar.css";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

function getFormattedDate() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const semesters = ["Y3SEM 1, 2026", "Y3SEM 2, 2027", "Y4SEM 1, 2027"];

function TopBar({ user }) {
  const [selectedSemester, setSelectedSemester] = useState(semesters[0]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const firstName = (user?.name || "Student").split(" ")[0];

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-glow" aria-hidden="true" />

      <div className="topbar-greeting-block">
        <p className="topbar-greeting">
          {getGreeting()}! {firstName}{" "}
          <span className="topbar-wave" aria-hidden="true">👋</span>
        </p>
        <p className="topbar-description">
          Here&apos;s what&apos;s happening with your semester —{" "}
          <span className="topbar-date">{getFormattedDate()}</span>
        </p>
      </div>

      <div className="topbar-actions">
        <NotificationBell />

        <div className="topbar-semester-wrapper" ref={dropdownRef}>
          <button
            type="button"
            className="topbar-semester-selector"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-haspopup="listbox"
          >
            <Calendar size={16} className="topbar-cal-icon" />
            <span>{selectedSemester}</span>
            <ChevronDown
              size={16}
              className={`topbar-chevron${isOpen ? " open" : ""}`}
            />
          </button>

          {isOpen && (
            <ul className="topbar-semester-menu" role="listbox">
              {semesters.map((sem) => {
                const isSelected = sem === selectedSemester;
                return (
                  <li key={sem} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={`topbar-semester-option${isSelected ? " selected" : ""}`}
                      onClick={() => {
                        setSelectedSemester(sem);
                        setIsOpen(false);
                      }}
                    >
                      <span>{sem}</span>
                      {isSelected && <Check size={14} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}

export default TopBar;