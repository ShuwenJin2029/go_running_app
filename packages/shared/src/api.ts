import type { SupabaseClient } from "@supabase/supabase-js";
import type { Activity, DistanceUnit, PlannedWorkout, Shoe, ShoeRole, WorkoutType } from "./types";
import type { TrainingPlan } from "./plan";

/* Data access shared by web and mobile. Every query runs as the signed-in user, so RLS scopes it. */

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

type Row = Record<string, unknown>;

function toShoe(r: Row): Shoe {
  return {
    id: r.id as string,
    brand: r.brand as string,
    model: r.model as string,
    nickname: (r.nickname as string | null) ?? null,
    roles: (r.roles as ShoeRole[]) ?? [],
    status: r.status as Shoe["status"],
    startingDistanceM: Number(r.starting_distance_m),
    retireAtM: Number(r.retire_at_m),
    purchasedOn: (r.purchased_on as string | null) ?? null,
  };
}

function toActivity(r: Row): Activity {
  return {
    id: r.id as string,
    source: r.source as Activity["source"],
    externalId: (r.external_id as string | null) ?? null,
    startTime: r.start_time as string,
    startLocal: String(r.start_local).replace("T", " ").slice(0, 19),
    activityType: r.activity_type as string,
    name: (r.name as string | null) ?? null,
    distanceM: Number(r.distance_m),
    durationS: Number(r.duration_s),
    elevationGainM: r.elevation_gain_m == null ? null : Number(r.elevation_gain_m),
    avgHr: r.avg_hr == null ? null : Number(r.avg_hr),
    shoeId: (r.shoe_id as string | null) ?? null,
  };
}

function toWorkout(r: Row): PlannedWorkout {
  return {
    id: r.id as string,
    date: r.date as string,
    workoutType: r.workout_type as WorkoutType,
    title: r.title as string,
    plannedDistanceM: r.planned_distance_m == null ? null : Number(r.planned_distance_m),
    description: (r.description as string | null) ?? null,
  };
}

export async function loadUnit(db: SupabaseClient): Promise<DistanceUnit> {
  const data = check<Row | null>(await db.from("profiles").select("distance_unit").maybeSingle());
  return (data?.distance_unit as DistanceUnit | undefined) ?? "mi";
}

export async function loadShoes(db: SupabaseClient): Promise<Shoe[]> {
  const data = check(await db.from("shoes").select("*").order("created_at"));
  return (data ?? []).map(toShoe);
}

/** All activities with a shoe (needed for shoe totals) plus every activity since `sinceDate`. */
export async function loadActivities(db: SupabaseClient, sinceDate: string): Promise<Activity[]> {
  const cols = "id,source,external_id,start_time,start_local,activity_type,name,distance_m,duration_s,elevation_gain_m,avg_hr,shoe_id";
  const [recent, withShoe] = await Promise.all([
    db.from("activities").select(cols).gte("start_local", sinceDate).order("start_local", { ascending: false }).limit(2000),
    db.from("activities").select(cols).not("shoe_id", "is", null).lt("start_local", sinceDate).limit(5000),
  ]);
  return [...check(recent), ...check(withShoe)].map((r) => toActivity(r as Row));
}

/** The plan with the nearest upcoming race (or the latest one), with its workouts. */
export async function loadCurrentPlan(
  db: SupabaseClient,
  today: string,
): Promise<{ plan: TrainingPlan; workouts: PlannedWorkout[] } | null> {
  const plans = check(await db.from("training_plans").select("*").order("race_date", { ascending: true })) ?? [];
  if (plans.length === 0) return null;
  const p = (plans.find((x) => (x.race_date ?? "") >= today) ?? plans[plans.length - 1]) as Row;
  const workouts = check(await db.from("planned_workouts").select("*").eq("plan_id", p.id).order("date")) ?? [];
  return {
    plan: {
      id: p.id as string,
      name: p.name as string,
      raceName: (p.race_name as string | null) ?? null,
      raceDate: (p.race_date as string | null) ?? null,
      goalTimeS: (p.goal_time_s as number | null) ?? null,
    },
    workouts: workouts.map((w) => toWorkout(w as Row)),
  };
}

export async function assignShoe(db: SupabaseClient, activityId: string, shoeId: string | null): Promise<void> {
  check(await db.from("activities").update({ shoe_id: shoeId }).eq("id", activityId).select("id"));
}

export type ShoeInput = Omit<Shoe, "id">;

export async function saveShoe(db: SupabaseClient, shoe: ShoeInput & { id?: string }): Promise<Shoe> {
  const row = {
    brand: shoe.brand,
    model: shoe.model,
    nickname: shoe.nickname ?? null,
    roles: shoe.roles,
    status: shoe.status,
    starting_distance_m: shoe.startingDistanceM,
    retire_at_m: shoe.retireAtM,
    purchased_on: shoe.purchasedOn ?? null,
    retired_on: shoe.status === "retired" ? new Date().toISOString().slice(0, 10) : null,
  };
  const q = shoe.id ? db.from("shoes").update(row).eq("id", shoe.id) : db.from("shoes").insert(row);
  return toShoe(check(await q.select("*").single()) as Row);
}

export async function deleteShoe(db: SupabaseClient, id: string): Promise<void> {
  check(await db.from("shoes").delete().eq("id", id).select("id"));
}
