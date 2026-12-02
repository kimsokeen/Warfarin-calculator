export type InrRule = {
  label: string;
  action: "increase" | "unchanged" | "hold_one" | "hold_until";
  percentChange: number;
  holdDays: number;
  note: string;
};

export function getInrRule(inr: number): InrRule {
  if (inr <= 1.5) {
    return {
      label: "INR ≤ 1.5 — Below therapeutic range",
      action: "increase",
      percentChange: 15,
      holdDays: 0,
      note: "Increase weekly dose by 15%.",
    };
  } else if (inr <= 1.9) {
    return {
      label: "INR 1.6–1.9 — Slightly below range",
      action: "increase",
      percentChange: 10,
      holdDays: 0,
      note: "Increase weekly dose by 10%.",
    };
  } else if (inr <= 2.9) {
    return {
      label: "INR 2.0–2.9 — Within therapeutic range ✓",
      action: "unchanged",
      percentChange: 0,
      holdDays: 0,
      note: "Dose is appropriate. No change needed.",
    };
  } else if (inr <= 3.9) {
    return {
      label: "INR 3.0–3.9 — Slightly above range",
      action: "increase",
      percentChange: -10,
      holdDays: 0,
      note: "Decrease weekly dose by 10%.",
    };
  } else if (inr <= 4.9) {
    return {
      label: "INR 4.0–4.9 — Above therapeutic range",
      action: "hold_one",
      percentChange: -10,
      holdDays: 1,
      note: "Hold 1 dose, then restart at weekly dose decreased by 10%.",
    };
  } else {
    return {
      label: "INR ≥ 5 — Dangerously high",
      action: "hold_until",
      percentChange: -15,
      holdDays: 0,
      note: "Hold all doses until INR returns to 2–3, then restart at weekly dose decreased by 15%.",
    };
  }
}

export type PillCombo = {
  mg2: number;
  mg3: number;
  mg5: number;
  total: number;
};

export function findBestPillCombo(targetMg: number): PillCombo {
  let best: PillCombo | null = null;
  let bestDiff = Infinity;

  for (let mg5 = 0; mg5 <= Math.ceil(targetMg / 5); mg5++) {
    for (let mg3 = 0; mg3 <= Math.ceil(targetMg / 3); mg3++) {
      for (let mg2 = 0; mg2 <= Math.ceil(targetMg / 2); mg2++) {
        const total = mg5 * 5 + mg3 * 3 + mg2 * 2;
        const diff = Math.abs(total - targetMg);
        const pillCount = mg5 + mg3 + mg2;
        if (
          diff < bestDiff ||
          (diff === bestDiff && best && pillCount < best.mg5 + best.mg3 + best.mg2)
        ) {
          bestDiff = diff;
          best = { mg2, mg3, mg5, total };
        }
      }
    }
  }

  return best!;
}

export type WeeklySchedule = {
  weekdayDose: number;
  weekendDose: number;
  weekdayPills: PillCombo;
  weekendPills: PillCombo;
  weeklyTotal: number;
};

export function buildWeeklySchedule(weeklyDoseMg: number): WeeklySchedule {
  // 5 weekdays + 2 weekend days
  // Try to keep doses as equal as possible, preferring whole numbers
  const dailyRaw = weeklyDoseMg / 7;

  // Snap daily dose to nearest 0.5mg step
  const snap = (v: number) => Math.round(v * 2) / 2;

  let weekdayDose = snap(dailyRaw);
  let weekendDose = snap(dailyRaw);

  // Adjust so weekday*5 + weekend*2 ≈ weeklyDoseMg
  // Try small offsets to get closer to target
  let bestDiff = Infinity;
  let bestWD = weekdayDose;
  let bestWE = weekendDose;

  for (let wdStep = -4; wdStep <= 4; wdStep++) {
    for (let weStep = -4; weStep <= 4; weStep++) {
      const wd = snap(dailyRaw) + wdStep * 0.5;
      const we = snap(dailyRaw) + weStep * 0.5;
      if (wd <= 0 || we <= 0) continue;
      const total = wd * 5 + we * 2;
      const diff = Math.abs(total - weeklyDoseMg);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestWD = wd;
        bestWE = we;
      }
    }
  }

  weekdayDose = bestWD;
  weekendDose = bestWE;

  return {
    weekdayDose,
    weekendDose,
    weekdayPills: findBestPillCombo(weekdayDose),
    weekendPills: findBestPillCombo(weekendDose),
    weeklyTotal: weekdayDose * 5 + weekendDose * 2,
  };
}

export function calculateNewDose(
  currentWeeklyDoseMg: number,
  inr: number
): { rule: InrRule; newWeeklyDose: number; schedule: WeeklySchedule } {
  const rule = getInrRule(inr);
  const multiplier = 1 + rule.percentChange / 100;
  const newWeeklyDose = Math.round(currentWeeklyDoseMg * multiplier * 2) / 2;
  const schedule = buildWeeklySchedule(newWeeklyDose);
  return { rule, newWeeklyDose, schedule };
}