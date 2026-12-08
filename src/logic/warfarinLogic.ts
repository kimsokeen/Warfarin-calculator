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
 * Exact combination of tablets for a whole-mg dose using the fewest tablets,
 * using only the `available` strengths. Returns null if the dose can't be made
 * exactly (e.g. 1 mg with only 2, 3 and 5 mg tablets).
 * Ties are broken by fewer different strengths (simpler to hand out),
 * then by whichever combination is found first.
 */
export function fewestPills(
  doseMg: number,
  available: readonly PillStrength[] = PILL_STRENGTHS,
): PillCombo | null {
  const strengths = PILL_STRENGTHS.filter((s) => available.includes(s)); // largest first
  let best: PillCombo | null = null;
  const counts: PillCombo = { 5: 0, 3: 0, 2: 0, 1: 0 };

  // Try every count of each strength in turn; the last strength takes what's left.
  function search(i: number, remaining: number) {
    const s = strengths[i];
    if (i === strengths.length - 1) {
      if (remaining % s !== 0) return;
      const c: PillCombo = { ...counts, [s]: remaining / s };
      const better =
        best === null ||
        pillCount(c) < pillCount(best) ||
        (pillCount(c) === pillCount(best) && distinctStrengths(c) < distinctStrengths(best));
      if (better) best = c;
      return;
    }
    for (let n = 0; n * s <= remaining; n++) {
      counts[s] = n;
      search(i + 1, remaining - n * s);
    }
    counts[s] = 0;
  }

  if (strengths.length > 0) search(0, doseMg);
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

/** Daily doses in the schedule that can't be made exactly from the `available` tablets. */
export function unmakeableDoses(
  schedule: WeeklySchedule,
  available: readonly PillStrength[] = PILL_STRENGTHS,
): number[] {
  const used = [...new Set(DAYS.map((d) => schedule.dailyDoses[d]))].sort((a, b) => a - b);
  return used.filter((dose) => fewestPills(dose, available) === null);
}

/**
 * Up to two pill plans for a schedule, using only the `available` tablets:
 * - "add_one": same tablets every day; on higher-dose days add one 1 mg tablet.
 *   Only offered when 1 mg tablets are available.
 * - "fewest": fewest tablets for each dose, even if the tablets differ by day.
 * If both plans give the same tablets (or every day is the same dose), only one is returned.
 * Returns [] if a dose in the schedule can't be made (see `unmakeableDoses`).
 */
export function buildPillPlans(
  schedule: WeeklySchedule,
  available: readonly PillStrength[] = PILL_STRENGTHS,
): PillPlan[] {
  const usesTwoDoses = schedule.exceptionDays.length > 0;
  const lowPills = fewestPills(schedule.lowDose, available);
  const highPills = usesTwoDoses ? fewestPills(schedule.highDose, available) : lowPills;
  if (!lowPills || !highPills) return [];

  const fewest: PillPlan = {
    kind: "fewest",
    title: "Fewest pills",
    description: "Fewest tablets for each dose; tablets may differ between days.",
    lowPills,
    highPills,
  };
  if (!available.includes(1)) return [fewest];

  const addOne: PillPlan = {
    kind: "add_one",
    title: "Same pills + 1 mg",
    description: "Same tablets every day; add one 1 mg tablet on higher-dose days.",
    lowPills,
    highPills: { ...lowPills, 1: lowPills[1] + 1 },
  };
  if (!usesTwoDoses) return [addOne];

  const same = PILL_STRENGTHS.every((s) => addOne.highPills[s] === fewest.highPills[s]);
  return same ? [addOne] : [addOne, fewest];
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function calculateNewDose(
  currentWeeklyDoseMg: number,
  inr: number,
  available: readonly PillStrength[] = PILL_STRENGTHS,
): {
  rule: InrRule;
  newWeeklyDose: number;
  schedule: WeeklySchedule;
  plans: PillPlan[];
  /** Daily doses the available tablets can't make; when non-empty, `plans` is []. */
  unmakeable: number[];
} {
  const rule = getInrRule(inr);
  const multiplier = 1 + rule.percentChange / 100;
  // Tablets come in whole mg, so the new weekly dose is rounded to whole mg.
  // toFixed(6) first strips floating-point noise (e.g. 38.499999999 -> 38.5).
  const newWeeklyDose = Math.round(Number((currentWeeklyDoseMg * multiplier).toFixed(6)));
  const schedule = buildWeeklySchedule(newWeeklyDose);
  return {
    rule,
    newWeeklyDose,
    schedule,
    plans: buildPillPlans(schedule, available),
    unmakeable: unmakeableDoses(schedule, available),
  };
}
