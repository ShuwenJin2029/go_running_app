import { describe, expect, it } from "vitest";
import { daysBetween, localToday, weekDays, workoutForRun, type Activity, type PlannedWorkout } from "./index";

const run = (startLocal: string, activityType = "running"): Activity => ({
  id: startLocal,
  source: "manual",
  startTime: startLocal,
  startLocal,
  activityType,
  distanceM: 5000,
  durationS: 1500,
});
const w = (date: string, workoutType: PlannedWorkout["workoutType"], title: string = workoutType): PlannedWorkout => ({
  id: date + title,
  date,
  workoutType,
  title,
});

describe("plan helpers", () => {
  it("counts days to race", () => {
    expect(daysBetween("2026-12-14", "2027-08-29")).toBe(258);
  });

  it("formats local today", () => {
    expect(localToday(new Date(2026, 11, 3))).toBe("2026-12-03");
  });

  it("builds Monday–Sunday week with workouts and runs", () => {
    const days = weekDays(
      "2026-12-16",
      [w("2026-12-15", "recovery"), w("2026-12-21", "rest")],
      [run("2026-12-15 07:00:00"), run("2026-12-15 18:00:00", "cycling")],
    );
    expect(days.map((d) => d.date)).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    expect(days[1]!.workouts).toHaveLength(1);
    expect(days[1]!.runs).toHaveLength(1);
  });

  it("matches a run to the day's non-rest workout", () => {
    const plan = [w("2026-12-15", "rest", "Rest"), w("2026-12-15", "long", "LR 10")];
    expect(workoutForRun(run("2026-12-15 07:00:00"), plan)?.title).toBe("LR 10");
    expect(workoutForRun(run("2026-12-16 07:00:00"), plan)).toBeNull();
  });
});
