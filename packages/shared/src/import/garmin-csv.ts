import type { Activity, DistanceUnit } from "../types";
import { toMeters } from "../units";
import { parseCsvObjects, parseDuration, parseNumber } from "./csv";
import type { ImportResult } from "./result";

/** Garmin Connect "Activity Type" labels -> our snake_case type keys. */
export function normalizeActivityType(label: string): string {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/** Accepts "2026-12-13 07:01:02" or "2026-12-13 07:01". Returns "YYYY-MM-DD HH:MM:SS" or null. */
export function normalizeLocalTime(value: string): string | null {
  const m = value.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return `${m[1]} ${m[2]}:${m[3]}:${m[4] ?? "00"}`;
}

/** Interpret a local wall-clock time in an IANA time zone and return a UTC ISO string. */
export function localToUtcIso(local: string, timeZone: string): string {
  const [d, t] = local.split(" ") as [string, string];
  const asUtc = Date.parse(`${d}T${t}Z`);
  // Offset of the zone at (approximately) that instant.
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(asUtc)).map((p) => [p.type, p.value]));
  const zoned = Date.parse(
    `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`,
  );
  const offset = zoned - asUtc;
  return new Date(asUtc - offset).toISOString();
}

export interface GarminCsvOptions {
  /** Unit of the "Distance" column; matches your Garmin Connect unit setting. */
  unit: DistanceUnit;
  /** Time zone the "Date" column is in (your Garmin Connect time zone). */
  timeZone: string;
}

export type ImportedActivity = Omit<Activity, "id">;

/**
 * Parse the CSV from Garmin Connect > Activities > Export CSV.
 * The CSV has no activity id, so the local start time is used as the de-duplication key.
 */
export function parseGarminActivitiesCsv(
  text: string,
  { unit, timeZone }: GarminCsvOptions,
): ImportResult<ImportedActivity> {
  const rows = parseCsvObjects(text);
  const items: ImportedActivity[] = [];
  const skipped: ImportResult<ImportedActivity>["skipped"] = [];

  if (rows.length > 0 && !("Activity Type" in rows[0]! && "Date" in rows[0]!)) {
    return {
      items,
      skipped: [{ row: 0, message: "This doesn't look like a Garmin Connect activities export (no 'Activity Type' / 'Date' columns)." }],
    };
  }

  rows.forEach((r, i) => {
    const row = i + 1;
    const startLocal = normalizeLocalTime(r["Date"] ?? "");
    if (!startLocal) return skipped.push({ row, message: `Unrecognized date "${r["Date"]}"` });

    const distance = parseNumber(r["Distance"]) ?? 0;
    const durationS = parseDuration(r["Time"] ?? r["Moving Time"] ?? r["Elapsed Time"] ?? "");
    if (!Number.isFinite(durationS)) return skipped.push({ row, message: `Unrecognized time "${r["Time"]}"` });

    // Swims report distance in meters/yards; we only care about distance for foot activities.
    const activityType = normalizeActivityType(r["Activity Type"] ?? "other");
    const distanceM = activityType.includes("swim") ? 0 : toMeters(unit, distance);

    const ascent = parseNumber(r["Total Ascent"]);
    items.push({
      source: "garmin_export",
      externalId: `local:${startLocal}`,
      startTime: localToUtcIso(startLocal, timeZone),
      startLocal,
      activityType,
      name: r["Title"] || null,
      distanceM,
      durationS,
      elevationGainM: ascent == null ? null : unit === "mi" ? ascent * 0.3048 : ascent,
      avgHr: parseNumber(r["Avg HR"]),
    });
  });

  return { items, skipped };
}
