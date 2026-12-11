import { useState, useEffect, useMemo } from "react";
import { Play, Square, Trash2, Clock } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { apiFetch } from "./api.js";
import { PageHeader, EmptyState, Skeleton, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import "./StudySessionsPage.css";

const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const PRESETS = [
  { label: "Open", minutes: 0 },
  { label: "25m Pomodoro", minutes: 25 },
  { label: "50m Deep Work", minutes: 50 },
  { label: "90m Exam Block", minutes: 90 },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatClock(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function formatMinutes(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function StudySessionsPage() {
  const { units } = useDashboard();
  const { showToast } = useToast();

  const [active, setActive] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [selectedUnit, setSelectedUnit] = useState("");
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [weeklyGoalHours, setWeeklyGoalHours] = useState(() => {
    const saved = Number(localStorage.getItem("edumate_weekly_goal_hours"));
    return saved > 0 ? saved : 15;
  });

  const [thisWeek, setThisWeek] = useState({ dailyMinutes: [0, 0, 0, 0, 0, 0, 0], totalMinutes: 0 });
  const [lastWeek, setLastWeek] = useState({ dailyMinutes: [0, 0, 0, 0, 0, 0, 0], totalMinutes: 0 });
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [tw, lw, act, list] = await Promise.all([
        apiFetch(`/api/study-sessions/stats?period=this-week&tz=${encodeURIComponent(TIMEZONE)}`),
        apiFetch(`/api/study-sessions/stats?period=last-week&tz=${encodeURIComponent(TIMEZONE)}`),
        apiFetch("/api/study-sessions/active"),
        apiFetch("/api/study-sessions?limit=25"),
      ]);
      setThisWeek(tw);
      setLastWeek(lw);
      setSessions(Array.isArray(list) ? list : []);
      if (act) {
        setNow(Date.now());
        setActive({ ...act, baseTime: Date.now() });
      } else {
        setActive(null);
      }
    } catch (err) {
      showToast({ message: err.message || "Could not load study sessions.", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const elapsedSeconds = active
    ? Math.max(0, active.durationSeconds + Math.floor((now - active.baseTime) / 1000))
    : 0;

  async function handleStart() {
    setBusy(true);
    try {
      const created = await apiFetch("/api/study-sessions/start", {
        method: "POST",
        body: JSON.stringify({ unitId: selectedUnit ? Number(selectedUnit) : null }),
      });
      setNow(Date.now());
      setActive({ ...created, baseTime: Date.now() });
      showToast({ message: "Focus session started.", type: "success" });
    } catch (err) {
      showToast({ message: err.message || "Could not start session.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    setBusy(true);
    try {
      await apiFetch("/api/study-sessions/stop", { method: "POST" });
      showToast({ message: "Session saved.", type: "success" });
      await loadAll();
    } catch (err) {
      showToast({ message: err.message || "Could not stop session.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSession() {
    if (!confirmDelete) return;
    try {
      await apiFetch(`/api/study-sessions/${confirmDelete.id}`, { method: "DELETE" });
      showToast({ message: "Study session deleted.", type: "info" });
      await loadAll();
    } catch (err) {
      showToast({ message: err.message || "Could not delete session.", type: "error" });
    } finally {
      setConfirmDelete(null);
    }
  }

  const goalPct = useMemo(() => {
    const targetMins = weeklyGoalHours * 60;
    if (!targetMins) return 0;
    return Math.min(100, Math.round((thisWeek.totalMinutes / targetMins) * 100));
  }, [thisWeek.totalMinutes, weeklyGoalHours]);

  function updateGoal(hours) {
    const val = Math.max(1, Math.min(80, Number(hours) || 15));
    setWeeklyGoalHours(val);
    localStorage.setItem("edumate_weekly_goal_hours", String(val));
  }

  return (
    <div className="sessions-page">
      <PageHeader
        title="Study Sessions"
        subtitle="Run timed focus blocks, track weekly goals, and review session logs."
      />

      <div className="sessions-top-grid">
        <div className="sessions-card">
          <h3>Focus Timer</h3>
          <div className="sessions-presets">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={`sessions-preset-btn ${presetMinutes === p.minutes ? "is-active" : ""}`}
                onClick={() => setPresetMinutes(p.minutes)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="sessions-clock-box">
            <div>
              <div className="sessions-clock-value">{formatClock(elapsedSeconds)}</div>
              <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 4 }}>
                {active
                  ? `Active: ${active.unitCode || "General study"}`
                  : presetMinutes > 0
                  ? `Target block: ${presetMinutes}m`
                  : "Open stopwatch"}
              </div>
            </div>

            {active ? (
              <button type="button" className="ui-btn-danger" onClick={handleStop} disabled={busy}>
                <Square size={14} />
                Stop & Save
              </button>
            ) : (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select
                  className="sessions-select"
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                >
                  <option value="">General study</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code}
                    </option>
                  ))}
                </select>
                <button type="button" className="ui-btn-primary" onClick={handleStart} disabled={busy}>
                  <Play size={14} />
                  Start
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="sessions-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>Weekly Goal</h3>
            <label style={{ fontSize: 12, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 6 }}>
              Target (hrs):
              <input
                type="number"
                min="1"
                max="80"
                value={weeklyGoalHours}
                onChange={(e) => updateGoal(e.target.value)}
                style={{
                  width: 56,
                  padding: "4px 6px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--inner)",
                  color: "var(--text)",
                  fontFamily: "var(--font-mono)",
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ font: "800 26px var(--font-mono)" }}>
              {formatMinutes(thisWeek.totalMinutes)}
            </span>
            <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>
              {goalPct}% of {weeklyGoalHours}h • Last week: {formatMinutes(lastWeek.totalMinutes)}
            </span>
          </div>

          <div className="sessions-goal-bar">
            <div className="sessions-goal-fill" style={{ width: `${goalPct}%` }} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 8, height: 84, alignItems: "end" }}>
            {DAYS.map((day, idx) => {
              const mins = thisWeek.dailyMinutes[idx] || 0;
              const pct = Math.min(100, Math.round((mins / 240) * 100));
              return (
                <div key={day} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "end", height: "100%", gap: 4 }}>
                  <div
                    style={{
                      width: "100%",
                      maxWidth: 26,
                      height: `${Math.max(4, pct)}%`,
                      borderRadius: "6px 6px 2px 2px",
                      background: "var(--grad)",
                    }}
                    title={`${day}: ${formatMinutes(mins)}`}
                  />
                  <span style={{ font: "500 10px var(--font-mono)", color: "var(--text-2)" }}>{day}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="sessions-card">
        <h3>Recent Sessions</h3>
        {loading ? (
          <Skeleton height={54} count={3} />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No completed sessions yet"
            description="Start a focus timer above to log your first study block."
          />
        ) : (
          <div className="sessions-history-list">
            {sessions.map((s) => (
              <div key={s.id} className="sessions-history-row">
                <div>
                  <span className="sessions-unit-chip" style={{ marginRight: 8 }}>
                    {s.unitCode || "General"}
                  </span>
                  <span style={{ fontSize: 13, color: "var(--text-2)" }}>
                    {new Date(s.startedAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ font: "600 13px var(--font-mono)" }}>
                    {formatMinutes(Math.max(1, Math.round((s.durationSeconds || 0) / 60)))}
                  </span>
                  <button
                    type="button"
                    className="sessions-delete-btn"
                    onClick={() => setConfirmDelete(s)}
                    aria-label="Delete session"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete study session?"
        message="This will remove the logged session from your weekly statistics."
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteSession}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

export default StudySessionsPage;