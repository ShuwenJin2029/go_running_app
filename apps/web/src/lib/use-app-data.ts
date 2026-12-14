"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addDays,
  loadActivities,
  loadCurrentPlan,
  loadShoes,
  loadUnit,
  localToday,
  weekStart,
  type Activity,
  type DistanceUnit,
  type PlannedWorkout,
  type Shoe,
  type TrainingPlan,
} from "@go/shared";
import { supabase } from "@/lib/supabase";

export interface AppData {
  today: string;
  unit: DistanceUnit;
  shoes: Shoe[];
  activities: Activity[];
  plan: TrainingPlan | null;
  workouts: PlannedWorkout[];
}

/** Weeks of activity history loaded for charts and the runs list. */
export const HISTORY_WEEKS = 16;

export function useAppData() {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!supabase) return;
    try {
      const today = localToday();
      const since = addDays(weekStart(today), -7 * (HISTORY_WEEKS - 1));
      const [unit, shoes, activities, current] = await Promise.all([
        loadUnit(supabase),
        loadShoes(supabase),
        loadActivities(supabase, since),
        loadCurrentPlan(supabase, today),
      ]);
      setData({ today, unit, shoes, activities, plan: current?.plan ?? null, workouts: current?.workouts ?? [] });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    // Initial load; reload() only sets state after the awaited fetches resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload]);

  return { data, error, reload };
}
