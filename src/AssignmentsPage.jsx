import { useState, useMemo } from "react";
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { getDaysUntil, parseLocalDate } from "./DashboardUtils.js";
import { PageHeader, EmptyState, Skeleton, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import AddTaskModal from "./AddTaskModal.jsx";
import "./AssignmentsPage.css";

const TABS = ["All", "Overdue", "Today", "This Week", "Completed"];
const TYPES = ["All", "Assignment", "Group Work", "Quiz", "Project"];

function getUrgencyBadge(assignment) {
  if (assignment.completed) return { label: "Done", cls: "is-done" };
  const days = getDaysUntil(assignment.dueDate);
  if (days < 0) return { label: `${Math.abs(days)}d overdue`, cls: "is-overdue" };
  if (days === 0) return { label: "Due today", cls: "is-today" };
  if (days === 1) return { label: "Tomorrow", cls: "is-today" };
  return { label: `${days}d left`, cls: "is-soon" };
}

function AssignmentsPage() {
  const {
    assignments,
    units,
    unitsLoading,
    addAssignment,
    toggleAssignmentComplete,
    deleteAssignment,
  } = useDashboard();
  const { showToast } = useToast();

  const [tab, setTab] = useState("All");
  const [unitFilter, setUnitFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const tabCounts = useMemo(() => {
    const counts = { All: assignments.length, Overdue: 0, Today: 0, "This Week": 0, Completed: 0 };
    assignments.forEach((a) => {
      if (a.completed) {
        counts.Completed += 1;
        return;
      }
      const d = getDaysUntil(a.dueDate);
      if (d < 0) counts.Overdue += 1;
      else if (d === 0) counts.Today += 1;
      if (d >= 0 && d <= 7) counts["This Week"] += 1;
    });
    return counts;
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assignments
      .filter((a) => {
        const d = getDaysUntil(a.dueDate);
        if (tab === "Overdue" && (a.completed || d >= 0)) return false;
        if (tab === "Today" && (a.completed || d !== 0)) return false;
        if (tab === "This Week" && (a.completed || d < 0 || d > 7)) return false;
        if (tab === "Completed" && !a.completed) return false;
        if (unitFilter !== "All" && String(a.unitId) !== unitFilter) return false;
        if (typeFilter !== "All" && a.type !== typeFilter) return false;
        if (q && !a.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return getDaysUntil(a.dueDate) - getDaysUntil(b.dueDate);
      });
  }, [assignments, tab, unitFilter, typeFilter, query]);

  async function handleToggle(assignment) {
    try {
      const wasCompleted = assignment.completed;
      await toggleAssignmentComplete(assignment.id);
      showToast({
        message: wasCompleted
          ? `Reopened "${assignment.title}"`
          : `Completed "${assignment.title}"`,
        type: "success",
        actionLabel: "Undo",
        onAction: () => toggleAssignmentComplete(assignment.id),
      });
    } catch (err) {
      showToast({ message: err.message || "Could not update task.", type: "error" });
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    try {
      await deleteAssignment(confirmDelete.id);
      showToast({ message: `Deleted "${confirmDelete.title}"`, type: "info" });
    } catch (err) {
      showToast({ message: err.message || "Could not delete task.", type: "error" });
    } finally {
      setConfirmDelete(null);
    }
  }

  return (
    <div className="assignments-page">
      <PageHeader
        title="Assignments"
        subtitle="Track coursework, quizzes, group work, and upcoming deadlines."
        actions={
          <button
            type="button"
            className="ui-btn-primary"
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={16} />
            Add Task
          </button>
        }
      />

      <div className="assignments-filters">
        <div className="assignments-tabs">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              className={`assignments-tab ${tab === t ? "is-active" : ""}`}
              onClick={() => setTab(t)}
            >
              <span>{t}</span>
              <span className="assignments-tab-count">{tabCounts[t]}</span>
            </button>
          ))}
        </div>

        <div className="assignments-controls">
          <input
            type="search"
            className="assignments-search"
            placeholder="Search tasks..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="assignments-select"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            aria-label="Filter by unit"
          >
            <option value="All">All units</option>
            {units.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.code}
              </option>
            ))}
          </select>
          <select
            className="assignments-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by type"
          >
            {TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {tp === "All" ? "All types" : tp}
              </option>
            ))}
          </select>
        </div>
      </div>

      {unitsLoading ? (
        <Skeleton height={72} count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={assignments.length === 0 ? "No assignments yet" : "No tasks match this filter"}
          description="Add a task or switch tabs to view other deadlines."
          actionLabel="Add Task"
          onAction={() => setIsModalOpen(true)}
        />
      ) : (
        <div className="assignments-list">
          {filtered.map((a) => {
            const unit = units.find((u) => u.id === a.unitId);
            const badge = getUrgencyBadge(a);
            return (
              <div key={a.id} className="assignment-row">
                <div className="assignment-left">
                  <input
                    type="checkbox"
                    className="assignment-checkbox"
                    checked={a.completed}
                    onChange={() => handleToggle(a)}
                    aria-label={`Mark ${a.title} complete`}
                  />
                  <div className="assignment-info">
                    <p className={`assignment-title ${a.completed ? "is-completed" : ""}`}>
                      {a.title}
                    </p>
                    <div className="assignment-meta">
                      {unit && <span className="assignment-unit-chip">{unit.code}</span>}
                      <span className="assignment-type-chip">{a.type}</span>
                      <span>
                        Due{" "}
                        {parseLocalDate(a.dueDate).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="assignment-right">
                  <span className={`urgency-pill ${badge.cls}`}>{badge.label}</span>
                  <button
                    type="button"
                    className="assignment-delete-btn"
                    onClick={() => setConfirmDelete(a)}
                    aria-label={`Delete ${a.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <AddTaskModal
          units={units}
          onClose={() => setIsModalOpen(false)}
          onSubmit={addAssignment}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete assignment?"
        message={`Remove "${confirmDelete?.title || ""}" permanently?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}

export default AssignmentsPage;