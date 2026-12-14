import type { DistanceUnit } from "./types";

export const METERS_PER_MILE = 1609.344;
export const METERS_PER_KM = 1000;

export function metersTo(unit: DistanceUnit, meters: number): number {
  return meters / (unit === "mi" ? METERS_PER_MILE : METERS_PER_KM);
}

export function toMeters(unit: DistanceUnit, value: number): number {
  return value * (unit === "mi" ? METERS_PER_MILE : METERS_PER_KM);
}

export function formatDistance(meters: number, unit: DistanceUnit, digits = 1): string {
  return `${metersTo(unit, meters).toFixed(digits)} ${unit}`;
}

/** Pace as M:SS per unit, e.g. "7:49". */
export function formatPace(distanceM: number, durationS: number, unit: DistanceUnit): string {
  const units = metersTo(unit, distanceM);
  if (units <= 0) return "--";
  const secPerUnit = Math.round(durationS / units);
  const m = Math.floor(secPerUnit / 60);
  const s = secPerUnit % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
