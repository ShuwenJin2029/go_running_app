import type { Activity, Shoe, ShoeRole, WorkoutType } from "./types";

export const DEFAULT_RETIRE_AT_M = 800_000; // ~500 mi
export const WARNING_FRACTION = 0.8;

export type WearLevel = "fresh" | "worn" | "retire";

export interface ShoeUsage {
  shoe: Shoe;
  totalM: number;
  trackedM: number;
  runCount: number;
  lastUsed: string | null;
  wearFraction: number;
  wear: WearLevel;
}

export function shoeUsage(shoe: Shoe, activities: Activity[]): ShoeUsage {
  let trackedM = 0;
  let runCount = 0;
  let lastUsed: string | null = null;
  for (const a of activities) {
    if (a.shoeId !== shoe.id) continue;
    trackedM += a.distanceM;
    runCount += 1;
    if (lastUsed === null || a.startTime > lastUsed) lastUsed = a.startTime;
  }
  const totalM = shoe.startingDistanceM + trackedM;
  const wearFraction = shoe.retireAtM > 0 ? totalM / shoe.retireAtM : 0;
  const wear: WearLevel =
    wearFraction >= 1 ? "retire" : wearFraction >= WARNING_FRACTION ? "worn" : "fresh";
  return { shoe, totalM, trackedM, runCount, lastUsed, wearFraction, wear };
}

const ROLE_FOR_WORKOUT: Record<WorkoutType, ShoeRole[]> = {
  easy: ["easy", "daily"],
  recovery: ["easy", "daily"],
  general_aerobic: ["daily", "easy"],
  medium_long: ["long", "daily"],
  long: ["long", "daily"],
  tempo: ["tempo", "race", "daily"],
  threshold: ["tempo", "race", "daily"],
  intervals: ["tempo", "race", "daily"],
  marathon_pace: ["race", "tempo", "long"],
  race: ["race", "tempo"],
  rest: [],
  cross: [],
};

/**
 * Suggest which shoe to wear for a workout. Picks among active, non-retire-level
 * shoes whose role fits the workout (best-matching role first), then rotates by
 * choosing the one rested the longest. Returns null when nothing fits.
 */
export function suggestShoe(
  workoutType: WorkoutType,
  shoes: Shoe[],
  activities: Activity[],
): ShoeUsage | null {
  const roles = ROLE_FOR_WORKOUT[workoutType];
  if (roles.length === 0) return null;

  const candidates = shoes
    .filter((s) => s.status === "active")
    .map((s) => shoeUsage(s, activities))
    .filter((u) => u.wear !== "retire")
    .map((u) => {
      const rank = Math.min(
        ...u.shoe.roles.map((r) => {
          const i = roles.indexOf(r);
          return i === -1 ? Infinity : i;
        }),
      );
      return { u, rank };
    })
    .filter((c) => Number.isFinite(c.rank));

  candidates.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    // Never-used shoes count as most rested.
    const la = a.u.lastUsed ?? "";
    const lb = b.u.lastUsed ?? "";
    return la < lb ? -1 : la > lb ? 1 : 0;
  });

  return candidates[0]?.u ?? null;
}
