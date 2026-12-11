import { useState, useEffect, useMemo } from "react";
import { BarChart3, Plus, Trash2 } from "lucide-react";
import { useDashboard } from "./DashboardContext.jsx";
import { PageHeader, EmptyState } from "./SharedUI.jsx";
import "./GradesPage.css";

const GRADES_KEY = "edumate_grades_v1";

function loadGrades() {
  try {
    const raw = localStorage.getItem(GRADES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function GradesPage() {
  const { units } = useDashboard();
  const [items, setItems] = useState(loadGrades);
  const [selectedUnitId, setSelectedUnitId] = useState(units[0]?.id ? String(units[0].id) : "");

  const [label, setLabel] = useState("");
  const [score, setScore] = useState("");
  const [outOf, setOutOf] = useState("30");
  const [weight, setWeight] = useState("15");

  const [targetAvg, setTargetAvg] = useState("70");
  const [finalWeight, setFinalWeight] = useState("70");

  useEffect(() => {
    if (!selectedUnitId && units.length > 0) setSelectedUnitId(String(units[0].id));
  }, [units, selectedUnitId]);

  useEffect(() => {
    localStorage.setItem(GRADES_KEY, JSON.stringify(items));
  }, [items]);

  const unitItems = useMemo(
    () => items.filter((g) => String(g.unitId) === selectedUnitId),
    [items, selectedUnitId]
  );

  const unitStats = useMemo(() => {
    const totalWeight = unitItems.reduce((s, g) => s + Number(g.weight || 0), 0);
    const earnedWeight = unitItems.reduce(
      (s, g) => s + (Number(g.score || 0) / Math.max(1, Number(g.outOf || 1))) * Number(g.weight || 0),
      0
    );
    const currentPct = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    return { totalWeight, earnedWeight, currentPct };
  }, [unitItems]);

  const neededOnFinal = useMemo(() => {
    const t = Number(targetAvg) || 70;
    const fw = Math.max(1, Number(finalWeight) || 70);
    const needed = ((t - unitStats.earnedWeight) / fw) * 100;
    return Math.round(needed * 10) / 10;
  }, [targetAvg, finalWeight, unitStats.earnedWeight]);

  function handleAddGrade(e) {
    e.preventDefault();
    if (!selectedUnitId || !label.trim() || score === "") return;
    setItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        unitId: selectedUnitId,
        label: label.trim(),
        score: Number(score),
        outOf: Math.max(1, Number(outOf) || 100),
        weight: Math.max(1, Number(weight) || 10),
      },
    ]);
    setLabel("");
    setScore("");
  }

  function removeGrade(id) {
    setItems((prev) => prev.filter((g) => g.id !== id));
  }

  return (
    <div className="grades-page">
      <PageHeader
        title="Grades & Final-Exam Calculator"
        subtitle="Track coursework weights per unit and calculate the score needed on finals."
        actions={
          units.length > 0 && (
            <select
              className="sessions-select"
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                border: "1px solid var(--border)",
                background: "var(--inner)",
                color: "var(--text)",
              }}
            >
              {units.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.code} — {u.name}
                </option>
              ))}
            </select>
          )
        }
      />

      {units.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No units enrolled"
          description="Add your course units first to record CATs, labs, and exam weights."
        />
      ) : (
        <>
          <div className="grades-summary-grid">
            <div className="grades-stat-card">
              <p className="grades-stat-value">{unitStats.currentPct}%</p>
              <p className="grades-stat-label">Current Weighted Average</p>
            </div>
            <div className="grades-stat-card">
              <p className="grades-stat-value">{unitStats.earnedWeight.toFixed(1)}%</p>
              <p className="grades-stat-label">Banked Coursework Points (out of {unitStats.totalWeight}%)</p>
            </div>
            <div className="grades-stat-card">
              <p className="grades-stat-value">
                {neededOnFinal <= 0 ? "0%" : neededOnFinal > 100 ? `${neededOnFinal}%` : `${neededOnFinal}%`}
              </p>
              <p className="grades-stat-label">Needed on Final for {targetAvg}% overall</p>
            </div>
          </div>

          <div className="grades-layout">
            <div className="grades-card">
              <h3 style={{ margin: 0, font: "700 16px var(--font-display)" }}>
                Assessments
              </h3>
              <form
                onSubmit={handleAddGrade}
                style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}
              >
                <input
                  type="text"
                  placeholder="e.g. CAT 1"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: 120,
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--inner)",
                    color: "var(--text)",
                  }}
                  required
                />
                <input
                  type="number"
                  placeholder="Score"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="grades-input"
                  required
                />
                <input
                  type="number"
                  placeholder="Out of"
                  value={outOf}
                  onChange={(e) => setOutOf(e.target.value)}
                  className="grades-input"
                  required
                />
                <input
                  type="number"
                  placeholder="Weight %"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="grades-input"
                  required
                />
                <button type="submit" className="ui-btn-primary">
                  <Plus size={14} />
                  Add
                </button>
              </form>

              {unitItems.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-2)" }}>
                  No assessments logged for this unit yet.
                </p>
              ) : (
                <table className="grades-table">
                  <thead>
                    <tr>
                      <th>Assessment</th>
                      <th>Score</th>
                      <th>Weight</th>
                      <th>Contribution</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {unitItems.map((g) => {
                      const contrib = (g.score / g.outOf) * g.weight;
                      return (
                        <tr key={g.id}>
                          <td>{g.label}</td>
                          <td style={{ fontFamily: "var(--font-mono)" }}>
                            {g.score}/{g.outOf}
                          </td>
                          <td style={{ fontFamily: "var(--font-mono)" }}>{g.weight}%</td>
                          <td style={{ fontFamily: "var(--font-mono)", color: "var(--accent-text)" }}>
                            {contrib.toFixed(1)}%
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => removeGrade(g.id)}
                              style={{
                                border: 0,
                                background: "transparent",
                                color: "var(--rose)",
                                cursor: "pointer",
                              }}
                              aria-label="Remove grade"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="grades-card">
              <h3 style={{ margin: 0, font: "700 16px var(--font-display)" }}>
                Final-Exam Calculator
              </h3>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                Target Final Unit Grade (%)
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={targetAvg}
                  onChange={(e) => setTargetAvg(e.target.value)}
                  className="grades-input"
                  style={{ width: "100%" }}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                Final Exam Weight (%)
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={finalWeight}
                  onChange={(e) => setFinalWeight(e.target.value)}
                  className="grades-input"
                  style={{ width: "100%" }}
                />
              </label>
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: "var(--inner)",
                  border: "1px solid var(--border)",
                  fontSize: 13,
                }}
              >
                {neededOnFinal <= 0
                  ? "You have already secured your target grade from coursework!"
                  : neededOnFinal > 100
                  ? `You would need ${neededOnFinal}% on the final—consider adjusting your target.`
                  : `You need ${neededOnFinal}% on the final exam to finish with ${targetAvg}%.`}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default GradesPage;