import { useState, useEffect, useMemo } from "react";
import { BookOpen, Plus, Search, X, Trash2, Clock, CheckSquare } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { UNIT_ICONS, parseLocalDate } from "./DashboardUtils.js";
import { PageHeader, EmptyState, ErrorState, Skeleton, ConfirmDialog } from "./SharedUI.jsx";
import { useToast } from "./ToastContent.jsx";
import AddTaskModal from "./AddTaskModal.jsx";
import "./UnitPage.css";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function UnitsPage() {
  const {
    units,
    unitsLoading,
    unitsError,
    assignments,
    timetable,
    addUnit,
    updateUnit,
    deleteUnit,
    addAssignment,
    toggleAssignmentComplete,
    refresh,
  } = useDashboard();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("All");
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState(null);

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newLecturer, setNewLecturer] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  const [editCode, setEditCode] = useState("");
  const [editName, setEditName] = useState("");
  const [editLecturer, setEditLecturer] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) || null,
    [units, selectedUnitId]
  );

  useEffect(() => {
    if (!selectedUnit) return;
    setEditCode(selectedUnit.code || "");
    setEditName(selectedUnit.name || "");
    setEditLecturer(selectedUnit.lecturer || "");
  }, [selectedUnit]);

  useEffect(() => {
    if (!selectedUnit && !isAddModalOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setSelectedUnitId(null);
        setIsAddModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedUnit, isAddModalOpen]);

  const semesters = useMemo(() => {
    const names = Array.from(new Set(units.map((u) => u.semester).filter(Boolean)));
    return ["All", ...names];
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return units.filter((u) => {
      if (semesterFilter !== "All" && u.semester !== semesterFilter) return false;
      if (!q) return true;
      return (
        u.code.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.lecturer || "").toLowerCase().includes(q)
      );
    });
  }, [units, query, semesterFilter]);

  async function handleCreateUnit(e) {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    setSavingNew(true);
    try {
      await addUnit({
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        lecturer: newLecturer.trim(),
      });
      showToast({ message: `Added ${newCode.trim().toUpperCase()}`, type: "success" });
      setNewCode("");
      setNewName("");
      setNewLecturer("");
      setIsAddModalOpen(false);
    } catch (err) {
      showToast({ message: err.message || "Could not add unit.", type: "error" });
    } finally {
      setSavingNew(false);
    }
  }

  async function handleSaveUnitEdits(e) {
    e.preventDefault();
    if (!selectedUnit || !editCode.trim() || !editName.trim()) return;
    setSavingEdit(true);
    try {
      await updateUnit(selectedUnit.id, {
        code: editCode.trim().toUpperCase(),
        name: editName.trim(),
        lecturer: editLecturer.trim(),
      });
      showToast({ message: "Unit details updated.", type: "success" });
    } catch (err) {
      showToast({ message: err.message || "Could not update unit.", type: "error" });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteUnit) return;
    try {
      await deleteUnit(confirmDeleteUnit.id);
      showToast({ message: `Dropped ${confirmDeleteUnit.code}`, type: "info" });
      if (selectedUnitId === confirmDeleteUnit.id) setSelectedUnitId(null);
    } catch (err) {
      showToast({ message: err.message || "Could not drop unit.", type: "error" });
    } finally {
      setConfirmDeleteUnit(null);
    }
  }

  const unitAssignments = useMemo(
    () => (selectedUnit ? assignments.filter((a) => a.unitId === selectedUnit.id) : []),
    [assignments, selectedUnit]
  );

  const unitClasses = useMemo(
    () => (selectedUnit ? timetable.filter((t) => t.unitId === selectedUnit.id) : []),
    [timetable, selectedUnit]
  );

  return (
    <div className="units-page">
      <PageHeader
        title="My Units"
        subtitle="Manage enrolled courses, lecturers, class times, and unit progress."
        actions={
          <button
            type="button"
            className="ui-btn-primary"
            onClick={() => setIsAddModalOpen(true)}
          >
            <Plus size={16} />
            Add Unit
          </button>
        }
      />

      <div className="units-toolbar">
        <div className="units-search-wrap">
          <Search size={15} className="units-search-icon" />
          <input
            type="search"
            className="units-search-input"
            placeholder="Search by code, name, or lecturer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {semesters.length > 1 && (
          <div className="units-filter-pills">
            {semesters.map((sem) => (
              <button
                key={sem}
                type="button"
                className={`units-pill ${semesterFilter === sem ? "is-active" : ""}`}
                onClick={() => setSemesterFilter(sem)}
              >
                {sem}
              </button>
            ))}
          </div>
        )}
      </div>

      {unitsLoading ? (
        <Skeleton height={140} count={3} />
      ) : unitsError ? (
        <ErrorState message={unitsError} onRetry={refresh} />
      ) : filteredUnits.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={units.length === 0 ? "No units enrolled yet" : "No matching units"}
          description={
            units.length === 0
              ? "Add your first course unit to track assignments and class times."
              : "Try clearing your search or semester filter."
          }
          actionLabel={units.length === 0 ? "Add First Unit" : undefined}
          onAction={units.length === 0 ? () => setIsAddModalOpen(true) : undefined}
        />
      ) : (
        <div className="units-cards-grid">
          {filteredUnits.map((unit) => {
            const Icon = UNIT_ICONS[unit.icon] || BookOpen;
            return (
              <button
                key={unit.id}
                type="button"
                className="unit-detail-card"
                onClick={() => setSelectedUnitId(unit.id)}
              >
                <div className="unit-card-top">
                  <div className="unit-card-identity">
                    <div className={`unit-card-badge theme-${unit.color || "blue"}`}>
                      <Icon size={20} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p className="unit-card-code">{unit.code}</p>
                      <h3 className="unit-card-name">{unit.name}</h3>
                    </div>
                  </div>
                  {unit.semester && <span className="unit-card-sem">{unit.semester}</span>}
                </div>

                <p className="unit-card-lecturer">
                  {unit.lecturer ? `Lecturer: ${unit.lecturer}` : "No lecturer assigned"}
                </p>

                <div className="unit-card-progress">
                  <div className="unit-card-track">
                    <div
                      className="unit-card-fill"
                      style={{ width: `${unit.progress}%` }}
                    />
                  </div>
                  <span className="unit-card-pct">{unit.progress}%</span>
                </div>

                <div className="unit-card-footer">
                  <span>
                    {unit.assignmentsCount}{" "}
                    {unit.assignmentsCount === 1 ? "assignment" : "assignments"}
                  </span>
                  <span style={{ color: "var(--accent-text)", fontWeight: 600 }}>
                    Open details →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedUnit && (
        <div className="unit-drawer-overlay" onClick={() => setSelectedUnitId(null)}>
          <aside
            className="unit-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedUnit.code} details`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="unit-drawer-head">
              <div>
                <p className="unit-card-code">{selectedUnit.code}</p>
                <h2 style={{ margin: "4px 0 0", font: "800 20px/1.2 var(--font-display)" }}>
                  {selectedUnit.name}
                </h2>
              </div>
              <button
                type="button"
                className="ui-btn-secondary"
                style={{ padding: "6px 10px" }}
                onClick={() => setSelectedUnitId(null)}
                aria-label="Close drawer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="unit-drawer-section">
              <h4>Course Details</h4>
              <form className="unit-drawer-form" onSubmit={handleSaveUnitEdits}>
                <label>
                  Unit Code
                  <input
                    type="text"
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Unit Name
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Lecturer
                  <input
                    type="text"
                    placeholder="e.g. Dr. Kamau"
                    value={editLecturer}
                    onChange={(e) => setEditLecturer(e.target.value)}
                  />
                </label>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
                  <button
                    type="button"
                    className="ui-btn-danger"
                    onClick={() => setConfirmDeleteUnit(selectedUnit)}
                  >
                    <Trash2 size={14} />
                    Drop Unit
                  </button>
                  <button type="submit" className="ui-btn-primary" disabled={savingEdit}>
                    {savingEdit ? "Saving…" : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>

            <div className="unit-drawer-section">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4>Assignments ({unitAssignments.length})</h4>
                <button
                  type="button"
                  className="ui-btn-secondary"
                  style={{ padding: "5px 10px", fontSize: 12 }}
                  onClick={() => setIsTaskModalOpen(true)}
                >
                  <Plus size={13} />
                  Add Task
                </button>
              </div>
              {unitAssignments.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)" }}>
                  No assignments for this unit yet.
                </p>
              ) : (
                <div className="unit-drawer-list">
                  {unitAssignments.map((a) => (
                    <div key={a.id} className="unit-drawer-item">
                      <label>
                        <input
                          type="checkbox"
                          checked={a.completed}
                          onChange={() => toggleAssignmentComplete(a.id)}
                        />
                        <span className={a.completed ? "is-done" : ""}>{a.title}</span>
                      </label>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-2)" }}>
                        {parseLocalDate(a.dueDate).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="unit-drawer-section">
              <h4>
                <Clock size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Weekly Classes ({unitClasses.length})
              </h4>
              {unitClasses.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)" }}>
                  No timetable slots scheduled for this unit.
                </p>
              ) : (
                <div className="unit-drawer-list">
                  {unitClasses.map((t) => (
                    <div key={t.id} className="unit-drawer-item">
                      <span style={{ fontWeight: 600 }}>
                        {DAYS[t.dayOfWeek]} • {t.startTime?.slice(0, 5)}–{t.endTime?.slice(0, 5)}
                      </span>
                      <span style={{ color: "var(--text-2)", fontFamily: "var(--font-mono)", fontSize: 12 }}>
                        {t.location || "TBA"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {isAddModalOpen && (
        <div className="ui-confirm-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="ui-confirm-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Add Unit</h3>
              <button
                type="button"
                className="ui-btn-secondary"
                style={{ padding: "5px 9px" }}
                onClick={() => setIsAddModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <form className="unit-drawer-form" onSubmit={handleCreateUnit}>
              <label>
                Unit Code
                <input
                  type="text"
                  placeholder="e.g. COSC 401"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  autoFocus
                  required
                />
              </label>
              <label>
                Unit Name
                <input
                  type="text"
                  placeholder="e.g. Distributed Systems"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </label>
              <label>
                Lecturer (optional)
                <input
                  type="text"
                  placeholder="e.g. Dr. Otieno"
                  value={newLecturer}
                  onChange={(e) => setNewLecturer(e.target.value)}
                />
              </label>
              <div className="ui-confirm-actions" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="ui-btn-secondary"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ui-btn-primary" disabled={savingNew}>
                  {savingNew ? "Adding…" : "Add Unit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTaskModalOpen && (
        <AddTaskModal
          units={selectedUnit ? [selectedUnit] : units}
          onClose={() => setIsTaskModalOpen(false)}
          onSubmit={addAssignment}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteUnit)}
        title={`Drop ${confirmDeleteUnit?.code || "unit"}?`}
        message="This removes the unit and its linked assignments from your dashboard."
        confirmLabel="Drop Unit"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteUnit(null)}
      />
    </div>
  );
}

export default UnitsPage;