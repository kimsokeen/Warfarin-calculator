import { useState } from "react";
import { calculateNewDose, DAYS, PILL_STRENGTHS } from "./logic/warfarinLogic";
import type {
  InrRule,
  PillCombo,
  PillPlan,
  PillPlanKind,
  PillStrength,
  WeeklySchedule,
} from "./logic/warfarinLogic";

type Result = {
  rule: InrRule;
  newWeeklyDose: number;
  schedule: WeeklySchedule;
  plans: PillPlan[];
};

const PILL_COLORS: Record<PillStrength, string> = {
  5: "#FFB5C0",
  3: "#9ECAE1",
  2: "#FFEE8C",
  1: "#E3C9A8",
};

function PillBadge({ pills }: { pills: PillCombo }) {
  const used = PILL_STRENGTHS.filter((s) => pills[s] > 0);
  return (
    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "6px" }}>
      {used.map((s) => (
        <span key={s} style={pillStyle("#000000", PILL_COLORS[s])}>
          {pills[s]} × {s}mg
        </span>
      ))}
      {used.length === 0 && <span style={pillStyle("#5F5E5A", "#F1EFE8")}>No pills</span>}
    </div>
  );
}

function pillStyle(color: string, bg: string): React.CSSProperties {
  return {
    background: bg,
    color: color,
    borderRadius: "999px",
    padding: "4px 12px",
    fontSize: "13px",
    fontWeight: 500,
  };
}

/** "5 mg every day, except 6 mg on Mon, Wed, Fri" */
function scheduleSentence(s: WeeklySchedule): string {
  const base = `${s.usualDose} mg every day`;
  if (s.exceptionDays.length === 0) return base;
  return `${base}, except ${s.exceptionDose} mg on ${s.exceptionDays.join(", ")}`;
}

function pillsForDose(plan: PillPlan, schedule: WeeklySchedule, dose: number): PillCombo {
  return dose === schedule.lowDose ? plan.lowPills : plan.highPills;
}

function PlanOption({
  plan,
  schedule,
  selected,
  onSelect,
}: {
  plan: PillPlan;
  schedule: WeeklySchedule;
  selected: boolean;
  onSelect: () => void;
}) {
  const hasException = schedule.exceptionDays.length > 0;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={{
        textAlign: "left",
        width: "100%",
        background: selected ? "#E6F1FB" : "#fff",
        border: `2px solid ${selected ? "#185FA5" : "#D3D1C7"}`,
        borderRadius: "10px",
        padding: "12px 14px",
        cursor: "pointer",
        font: "inherit",
        color: "#2C2C2A",
      }}
    >
      <div style={{ fontWeight: 600, fontSize: "14px", color: selected ? "#185FA5" : "#2C2C2A" }}>
        {selected ? "● " : "○ "}
        {plan.title}
      </div>
      <div style={{ fontSize: "12px", color: "#888780", marginTop: "2px" }}>{plan.description}</div>

      <div style={{ marginTop: "10px", fontSize: "13px" }}>
        <div>
          <strong>{schedule.usualDose} mg</strong> {hasException ? "usual days" : "every day"}
        </div>
        <PillBadge pills={pillsForDose(plan, schedule, schedule.usualDose)} />
      </div>
      {hasException && (
        <div style={{ marginTop: "10px", fontSize: "13px" }}>
          <div>
            <strong>{schedule.exceptionDose} mg</strong> on {schedule.exceptionDays.join(", ")}
          </div>
          <PillBadge pills={pillsForDose(plan, schedule, schedule.exceptionDose)} />
        </div>
      )}
    </button>
  );
}

function WeekStrip({ plan, schedule }: { plan: PillPlan; schedule: WeeklySchedule }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
      {DAYS.map((day) => {
        const dose = schedule.dailyDoses[day];
        const isException = schedule.exceptionDays.includes(day);
        const pills = pillsForDose(plan, schedule, dose);
        return (
          <div
            key={day}
            style={{
              background: isException ? "#FFF4E0" : "#F1EFE8",
              borderRadius: "8px",
              padding: "8px 2px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "11px", color: "#888780", fontWeight: 600 }}>{day}</div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#2C2C2A" }}>{dose}</div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "2px", marginTop: "4px" }}>
              {PILL_STRENGTHS.flatMap((s) =>
                Array.from({ length: pills[s] }, (_, i) => (
                  <span
                    key={`${s}-${i}`}
                    title={`${s} mg`}
                    style={{
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      background: PILL_COLORS[s],
                      border: "1px solid rgba(0,0,0,0.25)",
                    }}
                  />
                )),
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ResultCard({ result }: { result: Result }) {
  const { rule, newWeeklyDose, schedule, plans } = result;
  const [selectedKind, setSelectedKind] = useState<PillPlanKind>(plans[0].kind);
  const selectedPlan = plans.find((p) => p.kind === selectedKind) ?? plans[0];

  const isHold = rule.action === "hold_one" || rule.action === "hold_until";
  const isGood = rule.action === "unchanged";

  const headerColor = isHold ? "#993C1D" : isGood ? "#0F6E56" : "#185FA5";
  const headerBg = isHold ? "#FAECE7" : isGood ? "#E1F5EE" : "#E6F1FB";

  const scheduleHeading =
    rule.action === "hold_one"
      ? "Restart schedule (after holding 1 dose)"
      : rule.action === "hold_until"
      ? "Restart schedule (once INR is back to 2–3)"
      : "New schedule";

  return (
    <div style={cardStyle}>
      {/* Status banner */}
      <div style={{ background: headerBg, borderRadius: "10px", padding: "14px 16px", marginBottom: "16px" }}>
        <div style={{ color: headerColor, fontWeight: 600, fontSize: "15px" }}>{rule.label}</div>
        <div style={{ color: headerColor, fontSize: "13px", marginTop: "4px", opacity: 0.85 }}>{rule.note}</div>
      </div>

      {/* New weekly dose */}
      <div style={sectionStyle}>
        <div style={labelStyle}>New weekly dose</div>
        <div style={{ fontSize: "28px", fontWeight: 700, color: "#2C2C2A" }}>{newWeeklyDose} mg</div>
        <div style={{ fontSize: "12px", color: "#888780" }}>
          ({(newWeeklyDose / 7).toFixed(1)} mg/day average)
        </div>
      </div>

      {/* Schedule in one sentence */}
      <div style={sectionStyle}>
        <div style={labelStyle}>{scheduleHeading}</div>
        <div style={{ fontSize: "17px", fontWeight: 600, color: "#2C2C2A" }}>{scheduleSentence(schedule)}</div>
      </div>

      {/* Pill plan choice */}
      <div style={sectionStyle}>
        <div style={labelStyle}>{plans.length > 1 ? "Choose how to give the pills" : "Pills"}</div>
        <div role="radiogroup" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {plans.map((plan) => (
            <PlanOption
              key={plan.kind}
              plan={plan}
              schedule={schedule}
              selected={plan.kind === selectedPlan.kind}
              onSelect={() => setSelectedKind(plan.kind)}
            />
          ))}
        </div>
      </div>

      {/* Week at a glance for the chosen plan */}
      <div style={sectionStyle}>
        <div style={labelStyle}>Week at a glance (mg)</div>
        <WeekStrip plan={selectedPlan} schedule={schedule} />
      </div>

      {/* Weekly total check */}
      <div style={{ background: "#F1EFE8", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#5F5E5A" }}>
        Weekly total: {schedule.weeklyTotal} mg
        {schedule.weeklyTotal === newWeeklyDose ? " ✓" : ` (target ${newWeeklyDose} mg)`}
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: "14px",
  padding: "20px",
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
  marginTop: "20px",
};

const sectionStyle: React.CSSProperties = {
  marginBottom: "16px",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "11px",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  color: "#888780",
  marginBottom: "4px",
};

export default function App() {
  const [weeklyDose, setWeeklyDose] = useState("");
  const [inr, setInr] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  // Bumped on every calculation so the plan choice resets to the first option.
  const [calcId, setCalcId] = useState(0);
  const [error, setError] = useState("");

  function handleCalculate() {
    setError("");
    const weekly = parseFloat(weeklyDose);
    const inrVal = parseFloat(inr);

    if (isNaN(weekly) || weekly <= 0) {
      setError("Please enter a valid current weekly dose.");
      return;
    }
    if (isNaN(inrVal) || inrVal <= 0) {
      setError("Please enter a valid INR value.");
      return;
    }

    setResult(calculateNewDose(weekly, inrVal));
    setCalcId((n) => n + 1);
  }

  function handleReset() {
    setWeeklyDose("");
    setInr("");
    setResult(null);
    setError("");
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F1EFE8",
      display: "flex",
      justifyContent: "center",
      padding: "24px 16px",
    }}>
      <div style={{ width: "100%", maxWidth: "480px" }}>

        {/* Header */}
        <div style={{ marginBottom: "24px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 700, color: "#2C2C2A", margin: 0 }}>
            Warfarin Dose Calculator
          </h1>
          <p style={{ fontSize: "13px", color: "#888780", marginTop: "4px" }}>
            Target INR: 2.0 – 3.0 · Available pills: 1 mg, 2 mg, 3 mg, 5 mg
          </p>
        </div>

        {/* Input card */}
        <div style={cardStyle}>
          <div style={sectionStyle}>
            <label htmlFor="weekly-dose" style={labelStyle}>Current weekly dose (mg/week)</label>
            <input
              id="weekly-dose"
              type="number"
              value={weeklyDose}
              onChange={(e) => setWeeklyDose(e.target.value)}
              placeholder="e.g. 35"
              style={inputStyle}
            />
          </div>

          <div style={sectionStyle}>
            <label htmlFor="inr" style={labelStyle}>Current INR value</label>
            <input
              id="inr"
              type="number"
              step="0.1"
              value={inr}
              onChange={(e) => setInr(e.target.value)}
              placeholder="e.g. 1.8"
              style={inputStyle}
            />
          </div>

          {error && (
            <div style={{ color: "#993C1D", fontSize: "13px", marginBottom: "12px" }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={handleCalculate} style={primaryBtn}>
              Calculate
            </button>
            {result && (
              <button onClick={handleReset} style={secondaryBtn}>
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Result */}
        {result && <ResultCard key={calcId} result={result} />}

        {/* Disclaimer */}
        <p style={{ fontSize: "11px", color: "#B4B2A9", textAlign: "center", marginTop: "24px" }}>
          For clinical guidance only. Always verify with attending physician.
        </p>

      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1.5px solid #D3D1C7",
  fontSize: "16px",
  outline: "none",
  boxSizing: "border-box",
  marginTop: "4px",
};

const primaryBtn: React.CSSProperties = {
  flex: 1,
  padding: "12px",
  background: "#185FA5",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  fontSize: "15px",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtn: React.CSSProperties = {
  padding: "12px 20px",
  background: "#D3D1C7",
  color: "#444441",
  border: "none",
  borderRadius: "8px",
  fontSize: "15px",
  fontWeight: 600,
  cursor: "pointer",
};
