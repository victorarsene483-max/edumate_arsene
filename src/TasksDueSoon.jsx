import { useMemo, useState } from "react";
import { Plus, BookOpen } from "lucide-react";
import { useDashboard } from "./DashboardContext";
import { getDaysUntil, UNIT_ICONS } from "./DashboardUtils.js";
import AddTaskModal from "./AddTaskModal";
import "./TasksDueSoon.css";

function getUrgencyTheme(daysLeft) {
  if (daysLeft <= 3) return "red";
  if (daysLeft <= 5) return "orange";
  if (daysLeft <= 7) return "green";
  return "blue";
}

function TasksDueSoon({ maxItems = 3, onViewAll }) {
  const { assignments, units, addAssignment, toggleAssignmentComplete } = useDashboard();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const dueSoon = useMemo(() => {
    return assignments
      .filter((a) => !a.completed)
      .map((a) => ({ ...a, daysLeft: getDaysUntil(a.dueDate) }))
      .filter((a) => a.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, maxItems);
  }, [assignments, maxItems]);

  async function handleToggle(id) {
    try {
      await toggleAssignmentComplete(id);
    } catch (err) {
      console.error("Could not update the assignment:", err);
    }
  }

  return (
    <div className="tasks-card">
      <div className="tasks-header">
        <h3>Tasks Due Soon</h3>
        <button
          type="button"
          className="tasks-view-all"
          onClick={onViewAll}
        >
          View all assignments
        </button>
      </div>

      <div className="tasks-grid">
        {dueSoon.map((task) => {
          const unit = units.find((u) => u.id === task.unitId);
          const Icon = (unit && UNIT_ICONS[unit.icon]) || BookOpen;
          const theme = unit ? unit.color : "blue";
          const urgency = getUrgencyTheme(task.daysLeft);

          return (
            <label className="task-tile" key={task.id}>
              <input
                type="checkbox"
                className="task-checkbox"
                checked={task.completed}
                onChange={() => handleToggle(task.id)}
                aria-label={`Mark "${task.title}" as complete`}
              />
              <div className={`task-icon-box theme-${theme}`}>
                <Icon size={17} />
              </div>
              <div className="task-info">
                <div className="task-title-row">
                  <p className="task-title">{task.title}</p>
                  <span className={`task-days theme-${urgency}`}>
                    {task.daysLeft === 0
                      ? "Due today"
                      : `${task.daysLeft} day${task.daysLeft === 1 ? "" : "s"} left`}
                  </span>
                </div>
                <p className="task-unit">{task.unitCode}</p>
              </div>
            </label>
          );
        })}

        <button
          type="button"
          className="task-tile add-task-tile"
          onClick={() => setIsModalOpen(true)}
        >
          <div className="task-icon-box theme-neutral">
            <Plus size={18} />
          </div>
          <div className="task-info">
            <p className="task-title">Add Assignment</p>
            <p className="task-unit">Keep track of your work</p>
          </div>
        </button>
      </div>

      {isModalOpen && (
        <AddTaskModal
          units={units}
          onClose={() => setIsModalOpen(false)}
          onSubmit={addAssignment}
        />
      )}
    </div>
  );
}

export default TasksDueSoon;