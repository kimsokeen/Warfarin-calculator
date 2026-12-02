import { useState } from "react";
import { calculateNewDose } from "./logic/warfarinLogic";
import type { WeeklySchedule, InrRule } from "./logic/warfarinLogic";

type Result = {
  rule: InrRule;
  newWeeklyDose: number;
  schedule: WeeklySchedule;
};

function PillBadge({ mg2, mg3, mg5 }: { mg2: number; mg3: number; mg5: number }) {
  return (
    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
      {mg5 > 0 && (
        <span style={pillStyle("#000000", "#FFB5C0")}>
          {mg5} × 5mg
        </span>
      )}
      {mg3 > 0 && (
        <span style={pillStyle("#000000", "#9ECAE1")}>
          {mg3} × 3mg
        </span>
      )}
      {mg2 > 0 && (
        <span style={pillStyle("#000000", "#FFEE8C")}>
          {mg2} × 2mg
        </span>
      )}
      {mg5 === 0 && mg3 === 0 && mg2 === 0 && (
        <span style={pillStyle("#5F5E5A", "#F1EFE8")}>No pills</span>
      )}
    </div>
  );
}

function pillStyle(color: string, bg: string) {
  return {
    background: bg,
    color: color,
    borderRadius: "999px",
    padding: "4px 12px",
    fontSize: "13px",
    fontWeight: 500,
  };
}

function ResultCard({ result }: { result: Result }) {
  const { rule, newWeeklyDose, schedule } = result;

  const isHold = rule.action === "hold_one" || rule.action === "hold_until";
  const isGood = rule.action === "unchanged";

  const headerColor = isHold
    ? "#993C1D"
    : isGood
    ? "#0F6E56"
    : "#185FA5";

  const headerBg = isHold
    ? "#FAECE7"
    : isGood
    ? "#E1F5EE"
    : "#E6F1FB";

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
        <div style={{ fontSize: "12px", color: "#888780" }}>({(newWeeklyDose / 7).toFixed(1)} mg/day average)</div>
      </div>

      {/* Weekday schedule */}
      <div style={sectionStyle}>
        <div style={labelStyle}>Monday – Friday</div>
        <div style={{ fontSize: "18px", fontWeight: 600 }}>{schedule.weekdayDose} mg/day</div>
        <PillBadge {...schedule.weekdayPills} />
      </div>

      {/* Weekend schedule */}
      <div style={sectionStyle}>
        <div style={labelStyle}>Saturday – Sunday</div>
        <div style={{ fontSize: "18px", fontWeight: 600 }}>{schedule.weekendDose} mg/day</div>
        <PillBadge {...schedule.weekendPills} />
      </div>

      {/* Weekly total check */}
      <div style={{ background: "#F1EFE8", borderRadius: "8px", padding: "10px 14px", fontSize: "13px", color: "#5F5E5A" }}>
        Weekly total: {schedule.weeklyTotal} mg
        {Math.abs(schedule.weeklyTotal - newWeeklyDose) > 0.5 && (
          <span style={{ color: "#993C1D", marginLeft: "8px" }}>
            (±{Math.abs(schedule.weeklyTotal - newWeeklyDose).toFixed(1)} mg rounding)
          </span>
        )}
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
  fontSize: "11px",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  color: "#888780",
  marginBottom: "4px",
};

export default function App() {
  const [dailyDose, setDailyDose] = useState("");
  const [inr, setInr] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  function handleCalculate() {
    setError("");
    const daily = parseFloat(dailyDose);
    const inrVal = parseFloat(inr);

    if (isNaN(daily) || daily <= 0) {
      setError("Please enter a valid current daily dose.");
      return;
    }
    if (isNaN(inrVal) || inrVal <= 0) {
      setError("Please enter a valid INR value.");
      return;
    }

    const weeklyDose = daily;
    const res = calculateNewDose(weeklyDose, inrVal);
    setResult(res);
  }

  function handleReset() {
    setDailyDose("");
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
            Target INR: 2.0 – 3.0 · Available pills: 2 mg, 3 mg, 5 mg
          </p>
        </div>

        {/* Input card */}
        <div style={cardStyle}>
          <div style={sectionStyle}>
            <label style={labelStyle}>Current weekly dose (mg/day)</label>
            <input
              type="number"
              value={dailyDose}
              onChange={(e) => setDailyDose(e.target.value)}
              placeholder="e.g. 35"
              style={inputStyle}
            />
          </div>

          <div style={sectionStyle}>
            <label style={labelStyle}>Current INR value</label>
            <input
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
        {result && <ResultCard result={result} />}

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