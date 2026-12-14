import type { Activity, PlannedWorkout } from "./types";
import { isRun, weekStart } from "./mileage";

export interface TrainingPlan {
  id: string;
  name: string;
  raceName: string | null;
  raceDate: string | null;
  goalTimeS: number | null;
}

/** Today's local date as YYYY-MM-DD (device time zone). */
export function localToday(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export interface PlanDay {
  date: string;
  workouts: PlannedWorkout[];
  runs: Activity[];
}

/** The 7 days (Mon–Sun) of the week containing `date`, each with its planned workouts and actual runs. */
export function weekDays(date: string, plan: PlannedWorkout[], activities: Activity[]): PlanDay[] {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return {
      date: d,
      workouts: plan.filter((w) => w.date === d),
      runs: activities.filter((a) => isRun(a) && a.startLocal.slice(0, 10) === d),
    };
  });
}

/** The planned workout for a run's date (the first non-rest one, if several). */
export function workoutForRun(run: Activity, plan: PlannedWorkout[]): PlannedWorkout | null {
  const day = run.startLocal.slice(0, 10);
  const same = plan.filter((w) => w.date === day);
  return same.find((w) => w.workoutType !== "rest") ?? same[0] ?? null;
}
