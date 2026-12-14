import { describe, expect, it } from "vitest";
import {
  formatPace,
  shoeUsage,
  suggestShoe,
  toMeters,
  weekStart,
  weeklyMileage,
  type Activity,
  type Shoe,
} from "./index";

const shoe = (over: Partial<Shoe>): Shoe => ({
  id: "s",
  brand: "Brand",
  model: "Model",
  roles: ["daily"],
  status: "active",
  startingDistanceM: 0,
  retireAtM: toMeters("mi", 500),
  ...over,
});

const run = (over: Partial<Activity>): Activity => ({
  id: Math.random().toString(36),
  source: "manual",
  startTime: "2026-12-14T07:00:00",
  startLocal: "2026-12-14 07:00:00",
  activityType: "running",
  distanceM: toMeters("mi", 6),
  durationS: 6 * 600,
  ...over,
});

describe("shoeUsage", () => {
  it("adds starting distance to tracked runs and flags wear", () => {
    const s = shoe({ id: "a", startingDistanceM: toMeters("mi", 395) });
    const u = shoeUsage(s, [run({ shoeId: "a" }), run({ shoeId: "b" })]);
    expect(u.runCount).toBe(1);
    expect(u.totalM).toBeCloseTo(toMeters("mi", 401));
    expect(u.wear).toBe("worn");
  });

  it("flags shoes past their retire distance", () => {
    const u = shoeUsage(shoe({ startingDistanceM: toMeters("mi", 510) }), []);
    expect(u.wear).toBe("retire");
  });
});

describe("suggestShoe", () => {
  const easyOld = shoe({ id: "e1", roles: ["easy"] });
  const easyNew = shoe({ id: "e2", roles: ["easy"] });
  const racer = shoe({ id: "r", roles: ["race"] });
  const acts = [
    run({ shoeId: "e1", startTime: "2026-12-12T07:00:00" }),
    run({ shoeId: "e2", startTime: "2026-12-13T07:00:00" }),
  ];

  it("rotates to the most rested shoe with a matching role", () => {
    expect(suggestShoe("easy", [easyOld, easyNew, racer], acts)?.shoe.id).toBe("e1");
  });

  it("prefers the best-matching role", () => {
    expect(suggestShoe("marathon_pace", [easyOld, racer], acts)?.shoe.id).toBe("r");
  });

  it("skips retired shoes and rest days", () => {
    expect(suggestShoe("race", [{ ...racer, status: "retired" }], acts)).toBeNull();
    expect(suggestShoe("rest", [easyOld], acts)).toBeNull();
  });
});

describe("mileage", () => {
  it("uses Monday-based weeks", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(weekStart("2026-12-14")).toBe("2026-12-14"); // Monday
  });

  it("sums runs and planned distance per week, ignoring non-runs", () => {
    const weeks = weeklyMileage(
      [run({}), run({ startTime: "2026-12-15T07:00:00" }), run({ activityType: "cycling" })],
      [{ id: "p", date: "2026-12-16", workoutType: "easy", title: "Easy", plannedDistanceM: 10_000 }],
    );
    expect(weeks).toHaveLength(1);
    expect(weeks[0]!.runs).toBe(2);
    expect(weeks[0]!.plannedM).toBe(10_000);
  });

  it("formats pace per mile", () => {
    expect(formatPace(toMeters("mi", 26.2188), 3 * 3600 + 25 * 60, "mi")).toBe("7:49");
  });
});
