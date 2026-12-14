import { formatDistance, metersTo, type DistanceUnit, type Shoe } from "@go/shared";

export const dist = (m: number, unit: DistanceUnit, digits = 1) => formatDistance(m, unit, digits);
export const num = (m: number, unit: DistanceUnit, digits = 1) => metersTo(unit, m).toFixed(digits);

export function shoeName(s: Shoe): string {
  return s.nickname ? `${s.nickname} (${s.brand} ${s.model})` : `${s.brand} ${s.model}`;
}

export function dayLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function hms(totalS: number): string {
  const s = Math.round(totalS);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}
