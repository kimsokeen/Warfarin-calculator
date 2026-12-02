import { describe, expect, it } from "vitest";
import {
  buildPillPlans,
  buildWeeklySchedule,
  calculateNewDose,
  DAYS,
  fewestPills,
  getInrRule,
  pillCount,
  pillTotal,
} from "./warfarinLogic";

describe("getInrRule", () => {
  it.each([
    [1.2, 15],
    [1.8, 10],
    [2.5, 0],
    [3.5, -10],
    [4.2, -10],
    [6, -15],
  ])("INR %s -> %s%%", (inr, pct) => {
    expect(getInrRule(inr).percentChange).toBe(pct);
  });

  it("labels 3.0-3.9 as a decrease", () => {
    expect(getInrRule(3.5).action).toBe("decrease");
  });
});

describe("fewestPills", () => {
  it("makes every dose 0-20 mg exactly", () => {
    for (let mg = 0; mg <= 20; mg++) expect(pillTotal(fewestPills(mg))).toBe(mg);
  });

  it("uses the fewest tablets", () => {
    expect(pillCount(fewestPills(5))).toBe(1);
    expect(pillCount(fewestPills(4))).toBe(2);
    expect(pillCount(fewestPills(9))).toBe(3); // 5+2+2 or 5+3+1
  });

  it("prefers one strength when tablet counts tie", () => {
    expect(fewestPills(6)).toEqual({ 5: 0, 3: 2, 2: 0, 1: 0 }); // 3+3 over 5+1
    expect(fewestPills(4)).toEqual({ 5: 0, 3: 0, 2: 2, 1: 0 }); // 2+2 over 3+1
  });
});

describe("buildWeeklySchedule", () => {
  it("every weekly dose 7-100 mg: exact total, doses 1 mg apart, max 3 exception days", () => {
    for (let weekly = 7; weekly <= 100; weekly++) {
      const s = buildWeeklySchedule(weekly);
      expect(s.weeklyTotal).toBe(weekly);
      expect(s.exceptionDays.length).toBeLessThanOrEqual(3);
      for (const d of DAYS) expect([s.lowDose, s.highDose]).toContain(s.dailyDoses[d]);
    }
  });

  it("35 mg -> 5 mg every day", () => {
    const s = buildWeeklySchedule(35);
    expect(s.usualDose).toBe(5);
    expect(s.exceptionDays).toEqual([]);
  });

  it("38 mg -> 5 mg every day, 6 mg on Mon/Wed/Fri", () => {
    const s = buildWeeklySchedule(38);
    expect([s.usualDose, s.exceptionDose]).toEqual([5, 6]);
    expect(s.exceptionDays).toEqual(["Mon", "Wed", "Fri"]);
  });

  it("39 mg -> 6 mg every day, 5 mg on Mon/Wed/Fri", () => {
    const s = buildWeeklySchedule(39);
    expect([s.usualDose, s.exceptionDose]).toEqual([6, 5]);
    expect(s.exceptionDays).toEqual(["Mon", "Wed", "Fri"]);
  });
});

describe("buildPillPlans", () => {
  it("add_one plan = same tablets plus one 1 mg on higher days", () => {
    const [addOne] = buildPillPlans(buildWeeklySchedule(38)); // 5 and 6 mg
    expect(addOne.kind).toBe("add_one");
    expect(addOne.lowPills).toEqual({ 5: 1, 3: 0, 2: 0, 1: 0 });
    expect(addOne.highPills).toEqual({ 5: 1, 3: 0, 2: 0, 1: 1 });
  });

  it("offers a fewest-pills plan when it differs", () => {
    const plans = buildPillPlans(buildWeeklySchedule(31)); // 4 and 5 mg
    expect(plans.map((p) => p.kind)).toEqual(["add_one", "fewest"]);
    expect(plans[1].highPills).toEqual({ 5: 1, 3: 0, 2: 0, 1: 0 });
  });

  it("offers one plan when every day is the same dose", () => {
    expect(buildPillPlans(buildWeeklySchedule(35))).toHaveLength(1);
  });

  it("both plans hit the right dose on every day", () => {
    for (let weekly = 7; weekly <= 100; weekly++) {
      const s = buildWeeklySchedule(weekly);
      for (const p of buildPillPlans(s)) {
        expect(pillTotal(p.lowPills)).toBe(s.lowDose);
        expect(pillTotal(p.highPills)).toBe(s.highDose);
      }
    }
  });
});

describe("calculateNewDose", () => {
  it("rounds the new weekly dose to whole mg", () => {
    expect(calculateNewDose(35, 1.8).newWeeklyDose).toBe(39); // 38.5 -> 39
    expect(calculateNewDose(35, 3.5).newWeeklyDose).toBe(32); // 31.5 -> 32
    expect(calculateNewDose(35, 2.5).newWeeklyDose).toBe(35);
  });
});
