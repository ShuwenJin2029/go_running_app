import type { SupabaseClient } from "@supabase/supabase-js";
import type { ImportedActivity, ImportedPlan, ImportedShoe } from "@pj/shared";

const CHUNK = 500;

function chunks<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

/**
 * Save activities, de-duplicated on (user_id, start_local).
 * - CSV imports never overwrite existing rows (`overwrite: false`).
 * - Garmin API pulls overwrite, since they carry exact ids and UTC times. The shoe
 *   assignment is preserved because `shoe_id` is not part of the payload.
 */
export async function saveActivities(
  db: SupabaseClient,
  userId: string,
  items: ImportedActivity[],
  { overwrite }: { overwrite: boolean },
): Promise<number> {
  let saved = 0;
  for (const batch of chunks(items)) {
    const rows = batch.map((a) => ({
      user_id: userId,
      source: a.source,
      external_id: a.externalId ?? null,
      start_time: a.startTime,
      start_local: a.startLocal,
      activity_type: a.activityType,
      name: a.name ?? null,
      distance_m: a.distanceM,
      duration_s: a.durationS,
      elevation_gain_m: a.elevationGainM ?? null,
      avg_hr: a.avgHr ?? null,
    }));
    const { data, error } = await db
      .from("activities")
      .upsert(rows, { onConflict: "user_id,start_local", ignoreDuplicates: !overwrite })
      .select("id");
    if (error) throw new Error(error.message);
    saved += data?.length ?? 0;
  }
  return saved;
}

export async function saveShoes(db: SupabaseClient, userId: string, items: ImportedShoe[]): Promise<number> {
  const rows = items.map((s) => ({
    user_id: userId,
    brand: s.brand,
    model: s.model,
    nickname: s.nickname ?? null,
    roles: s.roles,
    status: s.status,
    starting_distance_m: s.startingDistanceM,
    retire_at_m: s.retireAtM,
    purchased_on: s.purchasedOn ?? null,
  }));
  const { data, error } = await db.from("shoes").insert(rows).select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

/** Create or replace a plan (matched by name) and all of its workouts. */
export async function savePlan(db: SupabaseClient, userId: string, plan: ImportedPlan): Promise<number> {
  const { data: saved, error } = await db
    .from("training_plans")
    .upsert(
      { user_id: userId, name: plan.name, race_name: plan.raceName, race_date: plan.raceDate, goal_time_s: plan.goalTimeS },
      { onConflict: "user_id,name" },
    )
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { error: delError } = await db.from("planned_workouts").delete().eq("plan_id", saved.id);
  if (delError) throw new Error(delError.message);

  const rows = plan.workouts.map((w) => ({
    user_id: userId,
    plan_id: saved.id,
    date: w.date,
    workout_type: w.workoutType,
    title: w.title,
    description: w.description ?? null,
    planned_distance_m: w.plannedDistanceM ?? null,
  }));
  for (const batch of chunks(rows)) {
    const { error: insError } = await db.from("planned_workouts").insert(batch);
    if (insError) throw new Error(insError.message);
  }
  return rows.length;
}
