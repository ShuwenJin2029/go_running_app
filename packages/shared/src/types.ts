// Domain types shared by web and mobile. Distances are stored in meters,
// durations in seconds, so unit conversion only happens at display time.

export type DistanceUnit = "mi" | "km";

export type ShoeRole = "daily" | "easy" | "long" | "tempo" | "race" | "trail";
export type ShoeStatus = "active" | "retired";

export interface Shoe {
  id: string;
  brand: string;
  model: string;
  nickname?: string | null;
  roles: ShoeRole[];
  status: ShoeStatus;
  /** Distance already on the shoe before tracking started (e.g. from Garmin Connect gear). */
  startingDistanceM: number;
  /** Distance at which the shoe should be retired. */
  retireAtM: number;
  purchasedOn?: string | null;
}

export type ActivitySource = "manual" | "garmin_export" | "garmin_api";

export interface Activity {
  id: string;
  source: ActivitySource;
  externalId?: string | null;
  /** ISO 8601 timestamp (UTC when known). */
  startTime: string;
  /** Local wall-clock start, "YYYY-MM-DD HH:MM:SS". Used to de-duplicate across sources. */
  startLocal: string;
  activityType: string;
  name?: string | null;
  distanceM: number;
  durationS: number;
  elevationGainM?: number | null;
  avgHr?: number | null;
  shoeId?: string | null;
}

export type WorkoutType =
  | "easy"
  | "recovery"
  | "general_aerobic"
  | "medium_long"
  | "long"
  | "tempo"
  | "threshold"
  | "intervals"
  | "marathon_pace"
  | "race"
  | "rest"
  | "cross";

export interface PlannedWorkout {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  workoutType: WorkoutType;
  title: string;
  plannedDistanceM?: number | null;
  description?: string | null;
}
