import { useState, useMemo, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, X, Calendar as CalendarIcon } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { parseLocalDate } from "./DashboardUtils.js";
import { PageHeader, EmptyState, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./CalendarPage.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function CalendarPage() {
  const { units, timetable, assignments, addTimetableEntry, deleteTimetableEntry } = useDashboard();
  const { showToast } = useToast();

  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => toIsoDate(new Date()));
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState(null);

  const [unitId, setUnitId] = useState(units[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!unitId && units.length > 0) setUnitId(units[0].id);
  }, [units, unitId]);

  useEffect(() => {
    if (!isAddOpen) return;
    function onKey(e) {
      if (e.key === "Escape") setIsAddOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAddOpen]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayIso = toIsoDate(new Date());

  const monthCells = useMemo(() => {
    const cells = [];
    for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [year, month, firstDayOfMonth, daysInMonth]);

  const selectedDayObj = useMemo(() => parseLocalDate(selectedDate), [selectedDate]);
  const selectedDow = selectedDayObj.getDay();

  const selectedDayClasses = useMemo(
    () =>
      timetable
        .filter((t) => t.dayOfWeek === selectedDow)
        .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || "")),
    [timetable, selectedDow]
  );

  const selectedDayAssignments = useMemo(
    () => assignments.filter((a) => a.dueDate === selectedDate),
    [assignments, selectedDate]
  );

  async function handleAddClass(e) {
    e.preventDefault();
    if (!unitId || !startTime || !endTime) return;
    if (endTime <= startTime) {
      showToast({ message: "End time must be after start time.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      await addTimetableEntry({
        unitId: Number(unitId),
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        location: location.trim(),
      });
      showToast({ message: "Class added to timetable.", type: "success" });
      setLocation("");
      setIsAddOpen(false);
    } catch (err) {
      showToast({ message: err.message || "Could not add class.", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlot() {
    if (!confirmDeleteSlot) return;
    try {
      await deleteTimetableEntry(confirmDeleteSlot.id);
      showToast({ message: "Class removed from timetable.", type: "info" });
    } catch (err) {
      showToast({ message: err.message || "Could not remove class.", type: "error" });
    } finally {
      setConfirmDeleteSlot(null);
    }
  }

  return (
    <div className="calendar-page">
      <PageHeader
        title="Calendar & Timetable"
        subtitle="View monthly deadlines alongside your recurring weekly class schedule."
        actions={
          <button
            type="button"
            className="ui-btn-primary"
            onClick={() => setIsAddOpen(true)}
            disabled={units.length === 0}
          >
            <Plus size={16} />
            Add Class
          </button>
        }
      />

      <div className="calendar-toolbar">
        <div className="calendar-view-tabs">
          <button
            type="button"
            className={`calendar-view-tab ${view === "month" ? "is-active" : ""}`}
            onClick={() => setView("month")}
          >
            Monthly Grid
          </button>
          <button
            type="button"
            className={`calendar-view-tab ${view === "week" ? "is-active" : ""}`}
            onClick={() => setView("week")}
          >
            Weekly Timetable
          </button>
        </div>

        {view === "month" && (
          <div className="calendar-month-nav">
            <button
              type="button"
              className="ui-btn-secondary"
              style={{ padding: "7px 10px" }}
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="calendar-month-label">
              {cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </span>
            <button
              type="button"
              className="ui-btn-secondary"
              style={{ padding: "7px 10px" }}
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {view === "month" ? (
        <div className="calendar-layout">
          <div className="calendar-card">
            <div className="calendar-weekdays">
              {WEEKDAYS.map((w) => (
                <div key={w} className="calendar-weekday">
                  {w}
                </div>
              ))}
            </div>
            <div className="calendar-days-grid">
              {monthCells.map((dateObj, idx) => {
                if (!dateObj) return <div key={`empty-${idx}`} />;
                const iso = toIsoDate(dateObj);
                const dow = dateObj.getDay();
                const hasClasses = timetable.some((t) => t.dayOfWeek === dow);
                const dueItems = assignments.filter((a) => a.dueDate === iso && !a.completed);
                return (
                  <button
                    key={iso}
                    type="button"
                    className={`calendar-day-cell ${iso === selectedDate ? "is-selected" : ""} ${
                      iso === todayIso ? "is-today" : ""
                    }`}
                    onClick={() => setSelectedDate(iso)}
                  >
                    <span className="calendar-day-num">{dateObj.getDate()}</span>
                    <div className="calendar-dots">
                      {hasClasses && <span className="calendar-dot-class" title="Classes scheduled" />}
                      {dueItems.map((a) => (
                        <span key={a.id} className="calendar-dot-due" title={a.title} />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="calendar-card">
            <h3 style={{ margin: 0, font: "700 16px var(--font-display)" }}>
              {selectedDayObj.toLocaleDateString(undefined, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h3>
            <div className="calendar-agenda-list">
              {selectedDayClasses.length === 0 && selectedDayAssignments.length === 0 ? (
                <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--text-2)" }}>
                  No classes or deadlines on this day.
                </p>
              ) : (
                <>
                  {selectedDayClasses.map((t) => {
                    const unit = units.find((u) => u.id === t.unitId);
                    return (
                      <div key={t.id} className="calendar-agenda-item is-class">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>
                            {unit ? `${unit.code} — ${unit.name}` : "Class"}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-2)", fontFamily: "var(--font-mono)" }}>
                            {t.startTime?.slice(0, 5)}–{t.endTime?.slice(0, 5)} • {t.location || "TBA"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {selectedDayAssignments.map((a) => {
                    const unit = units.find((u) => u.id === a.unitId);
                    return (
                      <div key={a.id} className="calendar-agenda-item is-due">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{a.title}</div>
                          <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                            {unit?.code || ""} • {a.type} {a.completed ? "(Done)" : "(Due)"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      ) : timetable.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title="No weekly classes yet"
          description="Add your recurring lecture and lab slots to build your timetable."
          actionLabel={units.length > 0 ? "Add First Class" : undefined}
          onAction={units.length > 0 ? () => setIsAddOpen(true) : undefined}
        />
      ) : (
        <div className="weekly-grid">
          {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
            const slots = timetable
              .filter((t) => t.dayOfWeek === dow)
              .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
            return (
              <div key={dow} className="weekly-day-card">
                <h3>{FULL_DAYS[dow]}</h3>
                {slots.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-2)" }}>Free day</p>
                ) : (
                  slots.map((slot) => {
                    const unit = units.find((u) => u.id === slot.unitId);
                    return (
                      <div key={slot.id} className="weekly-slot">
                        <div>
                          <div style={{ font: "700 12px var(--font-mono)", color: "var(--accent-text)" }}>
                            {unit?.code || "UNIT"}
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                            {slot.startTime?.slice(0, 5)}–{slot.endTime?.slice(0, 5)}
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                            {slot.location || "TBA"}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="assignment-delete-btn"
                          onClick={() => setConfirmDeleteSlot(slot)}
                          aria-label="Remove class"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })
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
              <h3 style={{ margin: 0 }}>Add Timetable Class</h3>
              <button
                type="button"
                className="ui-btn-secondary"
                style={{ padding: "5px 9px" }}
                onClick={() => setIsAddOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <form className="calendar-modal-form" onSubmit={handleAddClass}>
              <label>
                Unit
                <select value={unitId} onChange={(e) => setUnitId(e.target.value)} required>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code} — {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Day of Week
                <select value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
                  {FULL_DAYS.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label>
                  Start Time
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                </label>
                <label>
                  End Time
                  <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
                </label>
              </div>
              <label>
                Location / Room
                <input
                  type="text"
                  placeholder="e.g. BSL 203"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </label>
              <div className="ui-confirm-actions" style={{ marginTop: 6 }}>
                <button type="button" className="ui-btn-secondary" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="ui-btn-primary" disabled={saving}>
                  {saving ? "Saving…" : "Save Class"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteSlot)}
        title="Remove class from timetable?"
        message="This will remove the recurring slot from your weekly schedule."
        confirmLabel="Remove"
        danger
        onConfirm={handleDeleteSlot}
        onCancel={() => setConfirmDeleteSlot(null)}
      />
    </div>
  );
}

export default CalendarPage;