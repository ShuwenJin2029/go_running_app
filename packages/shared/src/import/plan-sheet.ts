import type { DistanceUnit, PlannedWorkout, WorkoutType } from "../types";
import { toMeters } from "../units";
import { parseCsv } from "./csv";
import type { ImportResult } from "./result";

export type ImportedWorkout = Omit<PlannedWorkout, "id">;

export interface ImportedPlan {
  name: string;
  raceName: string | null;
  raceDate: string; // YYYY-MM-DD
  goalTimeS: number | null;
  workouts: ImportedWorkout[];
}

const CODES: [RegExp, WorkoutType][] = [
  [/^MP\/T\b/i, "tempo"],
  [/^Sub-T\b/i, "tempo"],
  [/^(LT|T)\b/i, "threshold"],
  [/^Hills\b/i, "threshold"],
  [/^(VO2|R)\b/i, "intervals"],
  [/^MLR\b/i, "medium_long"],
  [/^LR\b/i, "long"],
  [/^MP\b/i, "marathon_pace"],
  [/^GA\b/i, "general_aerobic"],
  [/^Rec\b/i, "recovery"],
  [/^Easy\b/i, "easy"],
  [/^(Rest|Walk)\b/i, "rest"],
];

const MARATHON_MI = 26.2188;
const HALF_MI = 13.1094;

/** Classify a plan cell like "LR 16 w/ last 4 @ MP" and pull out its distance (in the plan's unit). */
export function classifyWorkout(text: string): { type: WorkoutType; distance: number | null } {
  const t = text.trim();
  for (const [re, type] of CODES) {
    if (re.test(t)) {
      if (type === "rest") return { type, distance: null };
      const n = t.match(/^[A-Za-z0-9/-]+?\s+(\d+(?:\.\d+)?)/);
      return { type, distance: n ? Number(n[1]) : null };
    }
  }
  // Races are written in capitals, e.g. "MARINA 5K, BRISBANE (6 w/ WU/CD)" or "SYDNEY MARATHON".
  const letters = t.replace(/\(.*\)/g, "").replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) {
    const paren = t.match(/\((\d+(?:\.\d+)?)/);
    let distance = paren ? Number(paren[1]) : null;
    if (distance == null && /HALF MARATHON/i.test(t)) distance = HALF_MI;
    else if (distance == null && /MARATHON/i.test(t)) distance = MARATHON_MI;
    return { type: "race", distance };
  }
  return { type: "easy", distance: null };
}

function parseUsDate(v: string): string | null {
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseHms(v: string): number | null {
  const p = v.trim().split(":").map(Number);
  if (p.length !== 3 || p.some((n) => !Number.isFinite(n))) return null;
  return p[0]! * 3600 + p[1]! * 60 + p[2]!;
}

/**
 * Parse the "Plan" tab of the Sydney Marathon training sheet, downloaded as CSV.
 * Layout: header cells "Goal Marathon:" / "Race Date:" in column A with values in B,
 * then a table with "Week", "Days Out", "Date", "Day", "Plan", "Strength", ... "Notes".
 * Dates are derived from Race Date minus Days Out, because the Date column has no year.
 */
export function parsePlanSheetCsv(text: string, unit: DistanceUnit = "mi"): ImportResult<ImportedPlan> {
  const rows = parseCsv(text);
  const find = (label: string) => rows.find((r) => r[0]?.trim().toLowerCase() === label.toLowerCase());

  const raceRow = find("Race Date:");
  const raceDate = raceRow ? parseUsDate(raceRow[1] ?? "") : null;
  if (!raceDate) {
    return { items: [], skipped: [{ row: 0, message: "Couldn't find 'Race Date:' with an M/D/YYYY date in column B." }] };
  }
  const goalTimeS = parseHms(find("Goal Marathon:")?.[1] ?? "");
  const raceName = raceRow?.[2]?.split(",")[0]?.trim() || null;

  const headerIdx = rows.findIndex((r) => r[0]?.trim() === "Week" && r.some((c) => c.trim() === "Plan"));
  if (headerIdx === -1) {
    return { items: [], skipped: [{ row: 0, message: "Couldn't find the table header row (Week, Days Out, Date, Day, Plan…)." }] };
  }
  const header = rows[headerIdx]!.map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const cDaysOut = col("Days Out");
  const cPlan = col("Plan");
  const cStrength = col("Strength");
  const cNotes = col("Notes");

  const workouts: ImportedWorkout[] = [];
  const skipped: ImportResult<ImportedPlan>["skipped"] = [];
  let week: string | null = null;

  rows.slice(headerIdx + 1).forEach((r, i) => {
    const row = i + 1;
    const newWeek = Boolean(r[0]?.trim());
    if (newWeek) week = r[0]!.trim();
    const planText = r[cPlan]?.trim() ?? "";
    const daysOut = Number(r[cDaysOut]);
    if (!planText) return;
    if (!Number.isInteger(daysOut)) return skipped.push({ row, message: `No 'Days Out' for "${planText}"` });

    const { type, distance } = classifyWorkout(planText);
    const extras = [
      newWeek ? week : null,
      cStrength >= 0 && r[cStrength]?.trim() ? `Strength: ${r[cStrength]!.trim()}` : null,
      cNotes >= 0 && r[cNotes]?.trim() ? `Notes: ${r[cNotes]!.trim()}` : null,
    ].filter(Boolean);

    workouts.push({
      date: addDays(raceDate, -daysOut),
      workoutType: type,
      title: planText,
      plannedDistanceM: distance != null ? toMeters(unit, distance) : null,
      description: extras.length ? extras.join("\n") : null,
    });
  });

  return {
    items: [{ name: raceName ? `${raceName} ${raceDate.slice(0, 4)}` : "Training plan", raceName, raceDate, goalTimeS, workouts }],
    skipped,
  };
}
