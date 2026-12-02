export type InrRule = {
  /** INR band this rule covers, e.g. "INR 1.6–1.9" */
  range: string;
  /** Short status, e.g. "Slightly below range" */
  title: string;
  /** How far off target, used for the status colour */
  severity: "in_range" | "off" | "high";
  action: "increase" | "unchanged" | "decrease" | "hold_one" | "hold_until";
  percentChange: number;
  holdDays: number;
  note: string;
};

export function getInrRule(inr: number): InrRule {
  if (inr <= 1.5) {
    return {
      range: "INR ≤ 1.5",
      title: "Below therapeutic range",
      severity: "off",
      action: "increase",
      percentChange: 15,
      holdDays: 0,
      note: "Increase weekly dose by 15%",
    };
  } else if (inr <= 1.9) {
    return {
      range: "INR 1.6–1.9",
      title: "Slightly below range",
      severity: "off",
      action: "increase",
      percentChange: 10,
      holdDays: 0,
      note: "Increase weekly dose by 10%",
    };
  } else if (inr <= 2.9) {
    return {
      range: "INR 2.0–2.9",
      title: "Within therapeutic range",
      severity: "in_range",
      action: "unchanged",
      percentChange: 0,
      holdDays: 0,
      note: "Dose is appropriate, no change needed",
    };
  } else if (inr <= 3.9) {
    return {
      range: "INR 3.0–3.9",
      title: "Slightly above range",
      severity: "off",
      action: "decrease",
      percentChange: -10,
      holdDays: 0,
      note: "Decrease weekly dose by 10%",
    };
  } else if (inr <= 4.9) {
    return {
      range: "INR 4.0–4.9",
      title: "Above therapeutic range",
      severity: "high",
      action: "hold_one",
      percentChange: -10,
      holdDays: 1,
      note: "Hold 1 dose, then restart at weekly dose decreased by 10%",
    };
  } else {
    return {
      range: "INR ≥ 5",
      title: "Dangerously high",
      severity: "high",
      action: "hold_until",
      percentChange: -15,
      holdDays: 0,
      note: "Hold all doses until INR returns to 2–3, then restart at weekly dose decreased by 15%",
    };
  }
}

// ---------------------------------------------------------------------------
// Pills
// ---------------------------------------------------------------------------

/** Tablet strengths available, largest first. */
export const PILL_STRENGTHS = [5, 3, 2, 1] as const;
export type PillStrength = (typeof PILL_STRENGTHS)[number];

/** How many tablets of each strength make up one day's dose. */
export type PillCombo = Record<PillStrength, number>;

export function pillTotal(c: PillCombo): number {
  return PILL_STRENGTHS.reduce((sum, s) => sum + s * c[s], 0);
}

export function pillCount(c: PillCombo): number {
  return PILL_STRENGTHS.reduce((sum, s) => sum + c[s], 0);
}

function distinctStrengths(c: PillCombo): number {
  return PILL_STRENGTHS.filter((s) => c[s] > 0).length;
}

/**
 * Exact combination of tablets for a whole-mg dose using the fewest tablets.
 * Ties are broken by fewer different strengths (simpler to hand out),
 * then by using larger tablets.
 */
export function fewestPills(doseMg: number): PillCombo {
  let best: PillCombo = { 5: 0, 3: 0, 2: 0, 1: doseMg };
  for (let n5 = 0; n5 * 5 <= doseMg; n5++) {
    for (let n3 = 0; n5 * 5 + n3 * 3 <= doseMg; n3++) {
      for (let n2 = 0; n5 * 5 + n3 * 3 + n2 * 2 <= doseMg; n2++) {
        const n1 = doseMg - n5 * 5 - n3 * 3 - n2 * 2;
        const c: PillCombo = { 5: n5, 3: n3, 2: n2, 1: n1 };
        const better =
          pillCount(c) < pillCount(best) ||
          (pillCount(c) === pillCount(best) &&
            distinctStrengths(c) < distinctStrengths(best));
        if (better) best = c;
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Weekly schedule
// ---------------------------------------------------------------------------

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Day = (typeof DAYS)[number];

/** Evenly spread, easy-to-remember day patterns for 0–3 "exception" days. */
const EXCEPTION_PATTERNS: Record<number, Day[]> = {
  0: [],
  1: ["Mon"],
  2: ["Mon", "Thu"],
  3: ["Mon", "Wed", "Fri"],
};

/**
 * A week where every day is either `lowDose` or `lowDose + 1`.
 * Read it as: "`usualDose` mg every day, except `exceptionDose` mg on `exceptionDays`".
 */
export type WeeklySchedule = {
  lowDose: number;
  highDose: number;
  usualDose: number;
  exceptionDose: number;
  exceptionDays: Day[];
  /** Dose for each day Mon..Sun. */
  dailyDoses: Record<Day, number>;
  weeklyTotal: number;
};

export function buildWeeklySchedule(weeklyDoseMg: number): WeeklySchedule {
  const weekly = Math.round(weeklyDoseMg);
  const lowDose = Math.floor(weekly / 7);
  const highDose = lowDose + 1;
  const highDayCount = weekly - lowDose * 7; // 0..6

  // Keep the exception list to at most 3 days: if 4+ days need the higher
  // dose, make the higher dose the "usual" one and list the lower days instead.
  const highIsUsual = highDayCount > 3;
  const usualDose = highIsUsual ? highDose : lowDose;
  const exceptionDose = highIsUsual ? lowDose : highDose;
  const exceptionDays = EXCEPTION_PATTERNS[highIsUsual ? 7 - highDayCount : highDayCount];

  const dailyDoses = Object.fromEntries(
    DAYS.map((d) => [d, exceptionDays.includes(d) ? exceptionDose : usualDose]),
  ) as Record<Day, number>;

  return {
    lowDose,
    highDose,
    usualDose,
    exceptionDose,
    exceptionDays,
    dailyDoses,
    weeklyTotal: DAYS.reduce((sum, d) => sum + dailyDoses[d], 0),
  };
}

// ---------------------------------------------------------------------------
// Pill plans: two ways to hand out the same schedule
// ---------------------------------------------------------------------------

export type PillPlanKind = "add_one" | "fewest";

export type PillPlan = {
  kind: PillPlanKind;
  title: string;
  description: string;
  lowPills: PillCombo;
  highPills: PillCombo;
};

/**
 * Up to two pill plans for a schedule:
 * - "add_one": same tablets every day; on higher-dose days add one 1 mg tablet.
 * - "fewest": fewest tablets for each dose, even if the tablets differ by day.
 * If both plans give the same tablets (or every day is the same dose), only one is returned.
 */
export function buildPillPlans(schedule: WeeklySchedule): PillPlan[] {
  const lowPills = fewestPills(schedule.lowDose);
  const addOne: PillPlan = {
    kind: "add_one",
    title: "Same pills + 1 mg",
    description: "Same tablets every day; add one 1 mg tablet on higher-dose days.",
    lowPills,
    highPills: { ...lowPills, 1: lowPills[1] + 1 },
  };

  const usesTwoDoses = schedule.exceptionDays.length > 0;
  if (!usesTwoDoses) return [addOne];

  const fewest: PillPlan = {
    kind: "fewest",
    title: "Fewest pills",
    description: "Fewest tablets for each dose; tablets may differ between days.",
    lowPills,
    highPills: fewestPills(schedule.highDose),
  };

  const same = PILL_STRENGTHS.every((s) => addOne.highPills[s] === fewest.highPills[s]);
  return same ? [addOne] : [addOne, fewest];
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function calculateNewDose(
  currentWeeklyDoseMg: number,
  inr: number,
): { rule: InrRule; newWeeklyDose: number; schedule: WeeklySchedule; plans: PillPlan[] } {
  const rule = getInrRule(inr);
  const multiplier = 1 + rule.percentChange / 100;
  // Tablets come in whole mg, so the new weekly dose is rounded to whole mg.
  // toFixed(6) first strips floating-point noise (e.g. 38.499999999 -> 38.5).
  const newWeeklyDose = Math.round(Number((currentWeeklyDoseMg * multiplier).toFixed(6)));
  const schedule = buildWeeklySchedule(newWeeklyDose);
  return { rule, newWeeklyDose, schedule, plans: buildPillPlans(schedule) };
}
