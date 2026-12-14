import type { ImportedActivity } from "./garmin-csv";

/** Subset of Garmin Personal API `SummarizedActivityDTO` that we use. */
export interface GarminActivitySummary {
  activityId: number;
  activityName?: string | null;
  startTimeLocal: string; // "YYYY-MM-DD HH:mm:ss"
  startTimeGMT?: string | null; // "YYYY-MM-DD HH:mm:ss"
  beginTimestamp?: number | null; // epoch ms
  activityType?: { typeKey?: string | null } | null;
  distance?: number | null; // meters
  duration?: number | null; // seconds
  elevationGain?: number | null; // meters
  averageHR?: number | null;
}

export function fromGarminApi(a: GarminActivitySummary): ImportedActivity {
  const startTime =
    a.beginTimestamp != null
      ? new Date(a.beginTimestamp).toISOString()
      : a.startTimeGMT
        ? new Date(`${a.startTimeGMT.replace(" ", "T")}Z`).toISOString()
        : new Date(`${a.startTimeLocal.replace(" ", "T")}Z`).toISOString();
  return {
    source: "garmin_api",
    externalId: String(a.activityId),
    startTime,
    startLocal: a.startTimeLocal,
    activityType: a.activityType?.typeKey ?? "other",
    name: a.activityName ?? null,
    distanceM: a.distance ?? 0,
    durationS: a.duration ?? 0,
    elevationGainM: a.elevationGain ?? null,
    avgHr: a.averageHR != null ? Math.round(a.averageHR) : null,
  };
}
