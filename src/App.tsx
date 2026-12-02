import { useEffect, useState } from "react";
import { Check, ChevronLeft } from "lucide-react";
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
// Tablets
// ---------------------------------------------------------------------------

/** Expand {5:1, 3:0, 2:2, 1:0} into [5, 2, 2] so each tablet can be drawn. */
function pillList(pills: PillCombo): PillStrength[] {
  return PILL_STRENGTHS.flatMap((s) => Array<PillStrength>(pills[s]).fill(s));
}

/** One scored tablet: strength above the score line, "mg" below. `small` = dot-size, no text. */
function Tablet({ mg, small = false }: { mg: PillStrength; small?: boolean }) {
  const style = { "--pill": `var(--pill-${mg})` } as React.CSSProperties;
  if (small) return <span className="tablet tablet--sm" style={style} title={`${mg} mg`} />;
  return (
    <span className="tablet" style={style} role="img" aria-label={`${mg} mg tablet`}>
      <span className="tablet-mg" aria-hidden>{mg}</span>
      <span className="tablet-unit" aria-hidden>mg</span>
    </span>
  );
}

function Tablets({ pills, small = false }: { pills: PillCombo; small?: boolean }) {
  const list = pillList(pills);
  if (list.length === 0) return <span className="meta">No tablets</span>;
  return (
    <div className="tablets">
      {list.map((mg, i) => (
        <Tablet key={i} mg={mg} small={small} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule helpers
// ---------------------------------------------------------------------------

/** "6 mg every day, except 7 mg on Mon, Thu". The day list never breaks across lines. */
function ScheduleSentence({ s }: { s: WeeklySchedule }) {
  if (s.exceptionDays.length === 0) return <>{s.usualDose} mg every day</>;
  return (
    <>
      {s.usualDose} mg every day, except {s.exceptionDose} mg on{" "}
      <span className="nowrap">{s.exceptionDays.join(", ")}</span>
    </>
  );
}

function pillsForDose(plan: PillPlan, schedule: WeeklySchedule, dose: number): PillCombo {
  return dose === schedule.lowDose ? plan.lowPills : plan.highPills;
}

// ---------------------------------------------------------------------------
// Result screen pieces
// ---------------------------------------------------------------------------

/** A selectable card showing which tablets to give on each kind of day. No title on purpose. */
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
    { dose: schedule.usualDose, when: hasException ? "other days" : "every day" },
    ...(hasException ? [{ dose: schedule.exceptionDose, when: schedule.exceptionDays.join(", ") }] : []),
  ];

  return (
    <button
      type="button"
      className="plan"
      role={selectable ? "radio" : undefined}
      aria-checked={selectable ? selected : undefined}
      aria-label={`Option ${index + 1}`}
      onClick={onSelect}
      disabled={!selectable}
    >
      {selectable && (
        <span className="plan-check" aria-hidden>
          {selected && <Check size={12} strokeWidth={3} />}
        </span>
      )}
      {rows.map((row) => (
        <div key={row.when}>
          <div className="plan-row-head num">
            <strong>{row.dose} mg</strong>
            {row.when}
          </div>
          <Tablets pills={pillsForDose(plan, schedule, row.dose)} />
        </div>
      ))}
    </button>
  );
}

/** Mon..Sun as a pill organiser: one compartment per day with that day's tablets. */
function Organiser({ plan, schedule }: { plan: PillPlan; schedule: WeeklySchedule }) {
  return (
    <div className="organiser">
      {DAYS.map((day) => {
        const dose = schedule.dailyDoses[day];
        return (
          <div key={day} className="compartment" data-alt={schedule.exceptionDays.includes(day)}>
            <span className="compartment-day">{day}</span>
            <span className="compartment-dose num">{dose}</span>
            <Tablets pills={pillsForDose(plan, schedule, dose)} small />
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

  const doseLabel =
    rule.action === "hold_one"
      ? "Restart dose, after holding 1 dose"
      : rule.action === "hold_until"
      ? "Restart dose, once INR is 2–3"
      : "New weekly dose";

  return (
    <main className="screen enter">
      <div className="topbar">
        <button type="button" onClick={onBack} className="btn-link">
          <ChevronLeft size={18} strokeWidth={1.75} aria-hidden />
          Edit
        </button>
        <span className="meta num">
          {inputs.weeklyDose} mg/week · INR {inputs.inr}
        </span>
      </div>

      <section className="card status" data-tone={rule.severity} aria-live="polite">
        <div className="status-head">
          <span className="status-dot" aria-hidden />
          {rule.title}
          <span className="meta num">{rule.range}</span>
        </div>
        <p className="status-note">{rule.note}</p>
      </section>

      <section className="card dose">
        <span className="label">{doseLabel}</span>
        <div className="dose-figure num">
          <strong>{newWeeklyDose} mg</strong>
          <span className="unit">per week</span>
          <span className="meta">{(newWeeklyDose / 7).toFixed(1)} mg/day average</span>
        </div>
        <p className="dose-sentence num">
          <ScheduleSentence s={schedule} />
        </p>
      </section>

      <section>
        <span className="label">{canChoose ? "Choose how to give the tablets" : "Tablets"}</span>
        <div className="plans" data-count={plans.length} role={canChoose ? "radiogroup" : undefined}>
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
      </section>

      <section>
        <div className="label-row">
          <span className="label">Week</span>
          <span className="meta num">{schedule.weeklyTotal} mg total</span>
        </div>
        <Organiser plan={selectedPlan} schedule={schedule} />
      </section>

      <p className="disclaimer">Guidance only · confirm with the attending physician</p>
    </main>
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
      setError("Enter the current weekly dose in mg");
      return;
    }
    if (isNaN(inrVal) || inrVal <= 0) {
      setError("Enter the latest INR value");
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
    <main className="screen">
      <header className="header">
        <div>
          <h1 className="title">Warfarin Dose Calculator</h1>
          <p className="subtitle">Target INR 2.0–3.0</p>
        </div>
        <InstallHelp />
      </header>

      <form onSubmit={handleCalculate} className="card form-stack" noValidate>
        <div>
          <label htmlFor="weekly-dose" className="label">Current weekly dose</label>
          <div className="field">
            <input
              id="weekly-dose"
              type="number"
              inputMode="decimal"
              value={weeklyDose}
              onChange={(e) => setWeeklyDose(e.target.value)}
              placeholder="35"
            />
            <span className="unit">mg/week</span>
          </div>
        </div>

        <div>
          <label htmlFor="inr" className="label">Latest INR</label>
          <div className="field">
            <input
              id="inr"
              type="number"
              inputMode="decimal"
              step="0.1"
              value={inr}
              onChange={(e) => setInr(e.target.value)}
              placeholder="1.8"
            />
          </div>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="actions">
          <button type="submit" className="btn btn-primary">Calculate</button>
          {(weeklyDose || inr) && (
            <button type="button" onClick={handleClear} className="btn btn-secondary">Clear</button>
          )}
        </div>
      </form>

      <section className="card">
        <span className="label">Tablets used</span>
        <div className="legend">
          {[...PILL_STRENGTHS].reverse().map((mg) => (
            <div key={mg} className="legend-item">
              <Tablet mg={mg} />
            </div>
          ))}
        </div>
      </section>

      <p className="disclaimer">Guidance only · confirm with the attending physician</p>
    </main>
  );
}
