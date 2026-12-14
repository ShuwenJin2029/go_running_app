import type { Activity, PlannedWorkout } from "./types";

/** Monday (YYYY-MM-DD) of the week containing the given local date string. */
export function weekStart(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export interface WeekTotals {
  weekStart: string;
  actualM: number;
  plannedM: number;
  runs: number;
}

const RUN_TYPES = new Set(["running", "treadmill_running", "trail_running", "track_running", "street_running", "run"]);

export function isRun(a: Activity): boolean {
  return RUN_TYPES.has(a.activityType.toLowerCase());
}

/**
 * Weekly actual vs planned running distance, Monday-based weeks, sorted ascending.
 * `startTime` is bucketed by its date part, so pass local times when possible.
 */
export function weeklyMileage(activities: Activity[], plan: PlannedWorkout[] = []): WeekTotals[] {
  const weeks = new Map<string, WeekTotals>();
  const get = (ws: string) => {
    let w = weeks.get(ws);
    if (!w) {
      w = { weekStart: ws, actualM: 0, plannedM: 0, runs: 0 };
      weeks.set(ws, w);
    }
    return w;
  };
  for (const a of activities) {
    if (!isRun(a)) continue;
    const w = get(weekStart(a.startTime));
    w.actualM += a.distanceM;
    w.runs += 1;
  }
  for (const p of plan) {
    if (!p.plannedDistanceM) continue;
    get(weekStart(p.date)).plannedM += p.plannedDistanceM;
  }
  return [...weeks.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}
