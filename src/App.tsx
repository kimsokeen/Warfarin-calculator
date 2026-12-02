import { useEffect, useState } from "react";
import { calculateNewDose, DAYS, PILL_STRENGTHS } from "./logic/warfarinLogic";
import InstallHelp from "./InstallHelp";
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

/** What the user typed, shown again on the result screen. */
type Inputs = { weeklyDose: number; inr: number };

// ---------------------------------------------------------------------------
// Pills
// ---------------------------------------------------------------------------

const PILL_COLORS: Record<PillStrength, string> = {
  5: "#FFB5C0",
  3: "#9ECAE1",
  2: "#FFEE8C",
  1: "#E3C9A8",
};

/** Expand {5:1, 3:0, 2:2, 1:0} into [5, 2, 2] so each tablet can be drawn. */
function pillList(pills: PillCombo): PillStrength[] {
  return PILL_STRENGTHS.flatMap((s) => Array<PillStrength>(pills[s]).fill(s));
}

/** One tablet drawn as a coloured circle with its strength inside. */
function Pill({ mg }: { mg: PillStrength }) {
  return (
    <span
      aria-label={`${mg} mg tablet`}
      style={{
        width: "34px",
        height: "34px",
        borderRadius: "50%",
        background: PILL_COLORS[mg],
        border: "1px solid rgba(0,0,0,0.18)",
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 1,
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: "14px", fontWeight: 700 }}>{mg}</span>
      <span style={{ fontSize: "8px", fontWeight: 600, opacity: 0.7 }}>mg</span>
    </span>
  );
}

function PillRow({ pills }: { pills: PillCombo }) {
  const list = pillList(pills);
  if (list.length === 0) return <span style={{ fontSize: "12px", color: "#888780" }}>No tablets</span>;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
      {list.map((mg, i) => (
        <Pill key={i} mg={mg} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule helpers
// ---------------------------------------------------------------------------

/** "6 mg every day, except 7 mg on Mon, Thu" */
function scheduleSentence(s: WeeklySchedule): string {
  const base = `${s.usualDose} mg every day`;
  if (s.exceptionDays.length === 0) return base;
  return `${base}, except ${s.exceptionDose} mg on ${s.exceptionDays.join(", ")}`;
}

function pillsForDose(plan: PillPlan, schedule: WeeklySchedule, dose: number): PillCombo {
  return dose === schedule.lowDose ? plan.lowPills : plan.highPills;
}

// ---------------------------------------------------------------------------
// Result screen pieces
// ---------------------------------------------------------------------------

/** A selectable card showing which tablets to take on each kind of day. No title on purpose. */
function PlanCard({
  plan,
  schedule,
  index,
  selected,
  selectable,
  onSelect,
}: {
  plan: PillPlan;
  schedule: WeeklySchedule;
  index: number;
  selected: boolean;
  selectable: boolean;
  onSelect: () => void;
}) {
  const hasException = schedule.exceptionDays.length > 0;
  const rows = [
    { dose: schedule.usualDose, when: hasException ? "Other days" : "Every day" },
    ...(hasException
      ? [{ dose: schedule.exceptionDose, when: schedule.exceptionDays.join(", ") }]
      : []),
  ];

  return (
    <button
      type="button"
      role={selectable ? "radio" : undefined}
      aria-checked={selectable ? selected : undefined}
      aria-label={`Option ${index + 1}`}
      onClick={onSelect}
      disabled={!selectable}
      style={{
        position: "relative",
        textAlign: "left",
        width: "100%",
        background: selected ? "#E6F1FB" : "#fff",
        border: `2px solid ${selected ? "#185FA5" : "#D3D1C7"}`,
        borderRadius: "12px",
        padding: "10px",
        cursor: selectable ? "pointer" : "default",
        color: "#2C2C2A",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      {selectable && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: "8px",
            right: "8px",
            width: "18px",
            height: "18px",
            borderRadius: "50%",
            border: `2px solid ${selected ? "#185FA5" : "#B4B2A9"}`,
            background: selected ? "#185FA5" : "#fff",
            color: "#fff",
            fontSize: "11px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {selected ? "✓" : ""}
        </span>
      )}
      {rows.map((row) => (
        <div key={row.when}>
          <div style={{ fontSize: "13px", marginBottom: "4px", paddingRight: "22px" }}>
            <strong style={{ fontSize: "15px" }}>{row.dose} mg</strong>{" "}
            <span style={{ color: "#5F5E5A" }}>{row.when}</span>
          </div>
          <PillRow pills={pillsForDose(plan, schedule, row.dose)} />
        </div>
      ))}
    </button>
  );
}

/** Mon..Sun: dose number and small coloured dots for the chosen plan. */
function WeekStrip({ plan, schedule }: { plan: PillPlan; schedule: WeeklySchedule }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
      {DAYS.map((day) => {
        const dose = schedule.dailyDoses[day];
        const isException = schedule.exceptionDays.includes(day);
        return (
          <div
            key={day}
            style={{
              background: isException ? "#FFF1D6" : "#F1EFE8",
              borderRadius: "8px",
              padding: "6px 2px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "10px", color: "#888780", fontWeight: 600 }}>{day}</div>
            <div style={{ fontSize: "15px", fontWeight: 700 }}>{dose}</div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "2px", marginTop: "3px" }}>
              {pillList(pillsForDose(plan, schedule, dose)).map((mg, i) => (
                <span
                  key={i}
                  title={`${mg} mg`}
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: PILL_COLORS[mg],
                    border: "1px solid rgba(0,0,0,0.25)",
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ResultScreen({
  result,
  inputs,
  onBack,
}: {
  result: Result;
  inputs: Inputs;
  onBack: () => void;
}) {
  const { rule, newWeeklyDose, schedule, plans } = result;
  const [selectedKind, setSelectedKind] = useState<PillPlanKind>(plans[0].kind);
  const selectedPlan = plans.find((p) => p.kind === selectedKind) ?? plans[0];
  const canChoose = plans.length > 1;

  const isHold = rule.action === "hold_one" || rule.action === "hold_until";
  const isGood = rule.action === "unchanged";
  const tone = isHold
    ? { fg: "#993C1D", bg: "#FAECE7" }
    : isGood
    ? { fg: "#0F6E56", bg: "#E1F5EE" }
    : { fg: "#185FA5", bg: "#E6F1FB" };

  const doseLabel =
    rule.action === "hold_one"
      ? "Restart dose (after holding 1 dose)"
      : rule.action === "hold_until"
      ? "Restart dose (once INR is 2–3)"
      : "New weekly dose";

  return (
    <div style={{ ...screenStyle, gap: "10px" }}>
      {/* Top bar: back + what was entered */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button type="button" onClick={onBack} style={backBtn}>
          ‹ Edit
        </button>
        <span style={{ fontSize: "12px", color: "#888780" }}>
          {inputs.weeklyDose} mg/wk · INR {inputs.inr}
        </span>
      </div>

      {/* INR status */}
      <div style={{ background: tone.bg, borderRadius: "10px", padding: "10px 12px" }}>
        <div style={{ color: tone.fg, fontWeight: 600, fontSize: "14px" }}>{rule.label}</div>
        <div style={{ color: tone.fg, fontSize: "12px", marginTop: "2px", opacity: 0.9 }}>{rule.note}</div>
      </div>

      {/* New dose + schedule sentence */}
      <div style={{ ...cardStyle, padding: "12px 14px" }}>
        <div style={labelStyle}>{doseLabel}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
          <span style={{ fontSize: "26px", fontWeight: 700 }}>{newWeeklyDose} mg</span>
          <span style={{ fontSize: "12px", color: "#888780" }}>
            /week · {(newWeeklyDose / 7).toFixed(1)} mg/day avg
          </span>
        </div>
        <div style={{ fontSize: "15px", fontWeight: 600, marginTop: "4px" }}>{scheduleSentence(schedule)}</div>
      </div>

      {/* Pill distribution */}
      <div>
        <div style={labelStyle}>{canChoose ? "Tap to choose pill distribution" : "Pills"}</div>
        <div
          role={canChoose ? "radiogroup" : undefined}
          style={{ display: "grid", gridTemplateColumns: canChoose ? "1fr 1fr" : "1fr", gap: "8px" }}
        >
          {plans.map((plan, i) => (
            <PlanCard
              key={plan.kind}
              plan={plan}
              schedule={schedule}
              index={i}
              selected={canChoose && plan.kind === selectedPlan.kind}
              selectable={canChoose}
              onSelect={() => setSelectedKind(plan.kind)}
            />
          ))}
        </div>
      </div>

      {/* Week at a glance */}
      <div>
        <div style={labelStyle}>Week · total {schedule.weeklyTotal} mg</div>
        <WeekStrip plan={selectedPlan} schedule={schedule} />
      </div>

      <p style={disclaimerStyle}>For clinical guidance only. Always verify with attending physician.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// App: input screen <-> result screen
// ---------------------------------------------------------------------------

export default function App() {
  const [weeklyDose, setWeeklyDose] = useState("");
  const [inr, setInr] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [inputs, setInputs] = useState<Inputs | null>(null);
  // Bumped on every calculation so the result screen (and its plan choice) starts fresh.
  const [calcId, setCalcId] = useState(0);

  // The result is a separate "page": the phone's back button returns to the inputs.
  useEffect(() => {
    const onPop = () => setResult(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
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
    setInputs({ weeklyDose: weekly, inr: inrVal });
    setCalcId((n) => n + 1);
    window.history.pushState({ screen: "result" }, "");
    window.scrollTo(0, 0);
  }

  function handleClear() {
    setWeeklyDose("");
    setInr("");
    setError("");
  }

  if (result && inputs) {
    return <ResultScreen key={calcId} result={result} inputs={inputs} onBack={() => window.history.back()} />;
  }

  return (
    <form onSubmit={handleCalculate} style={{ ...screenStyle, gap: "16px", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: 700, margin: 0 }}>Warfarin Dose Calculator</h1>
          <p style={{ fontSize: "13px", color: "#888780", margin: "4px 0 0" }}>
            Target INR 2.0 – 3.0 · Tablets 1, 2, 3, 5 mg
          </p>
        </div>
        <InstallHelp />
      </div>

      <div style={{ ...cardStyle, display: "flex", flexDirection: "column", gap: "16px" }}>
        <div>
          <label htmlFor="weekly-dose" style={labelStyle}>Current weekly dose (mg/week)</label>
          <input
            id="weekly-dose"
            type="number"
            inputMode="decimal"
            value={weeklyDose}
            onChange={(e) => setWeeklyDose(e.target.value)}
            placeholder="e.g. 35"
            style={inputStyle}
          />
        </div>

        <div>
          <label htmlFor="inr" style={labelStyle}>Current INR value</label>
          <input
            id="inr"
            type="number"
            inputMode="decimal"
            step="0.1"
            value={inr}
            onChange={(e) => setInr(e.target.value)}
            placeholder="e.g. 1.8"
            style={inputStyle}
          />
        </div>

        {error && <div style={{ color: "#993C1D", fontSize: "13px" }}>{error}</div>}

        <div style={{ display: "flex", gap: "10px" }}>
          <button type="submit" style={primaryBtn}>Calculate</button>
          {(weeklyDose || inr) && (
            <button type="button" onClick={handleClear} style={secondaryBtn}>Clear</button>
          )}
        </div>
      </div>

      <p style={disclaimerStyle}>For clinical guidance only. Always verify with attending physician.</p>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const screenStyle: React.CSSProperties = {
  minHeight: "100dvh",
  maxWidth: "480px",
  margin: "0 auto",
  padding: "12px 16px",
  display: "flex",
  flexDirection: "column",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: "14px",
  padding: "20px",
  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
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

const disclaimerStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "#B4B2A9",
  textAlign: "center",
  margin: "auto 0 0",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "12px",
  borderRadius: "8px",
  border: "1.5px solid #D3D1C7",
  fontSize: "18px",
  outline: "none",
  marginTop: "4px",
  background: "#fff",
  color: "#2C2C2A",
};

const primaryBtn: React.CSSProperties = {
  flex: 1,
  padding: "14px",
  background: "#185FA5",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  fontSize: "16px",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtn: React.CSSProperties = {
  padding: "14px 20px",
  background: "#D3D1C7",
  color: "#444441",
  border: "none",
  borderRadius: "8px",
  fontSize: "16px",
  fontWeight: 600,
  cursor: "pointer",
};

const backBtn: React.CSSProperties = {
  background: "none",
  border: "none",
  color: "#185FA5",
  fontSize: "15px",
  fontWeight: 600,
  padding: "6px 0",
  cursor: "pointer",
};
