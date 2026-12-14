import { describe, expect, it } from "vitest";
import {
  classifyWorkout,
  fromGarminApi,
  localToUtcIso,
  parseCsv,
  parseGarminActivitiesCsv,
  parsePlanSheetCsv,
  parseShoesCsv,
  SHOES_CSV_TEMPLATE,
} from "./index";
import { metersTo } from "../units";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, CRLF and BOM", () => {
    expect(parseCsv('﻿a,"b,c","say ""hi"""\r\n1,2,3\r\n')).toEqual([
      ["a", "b,c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });
});

describe("localToUtcIso", () => {
  it("applies the zone offset, including DST", () => {
    expect(localToUtcIso("2026-12-13 07:00:00", "America/Los_Angeles")).toBe("2026-12-13T15:00:00.000Z");
    expect(localToUtcIso("2026-07-01 07:00:00", "America/Los_Angeles")).toBe("2026-07-01T14:00:00.000Z");
    expect(localToUtcIso("2027-08-29 06:30:00", "Australia/Sydney")).toBe("2027-08-28T20:30:00.000Z");
  });
});

const GARMIN_CSV = `Activity Type,Date,Favorite,Title,Distance,Calories,Time,Avg HR,Max HR,Avg Pace,Total Ascent
Running,2026-12-13 07:01:02,false,"San Jose - Rec 3",4.01,"1,050",00:55:00,132,148,13:43,85
Treadmill Running,2026-12-11 18:00:00,false,Treadmill,3.00,300,00:40:00.5,128,140,13:20,--
Pool Swim,2026-12-10 06:00:00,false,Swim,"1,500",400,00:35:00,120,150,--,--
Running,not a date,false,Broken,1,1,00:01:00,--,--,--,--
`;

describe("parseGarminActivitiesCsv", () => {
  const { items, skipped } = parseGarminActivitiesCsv(GARMIN_CSV, { unit: "mi", timeZone: "America/Los_Angeles" });

  it("parses runs with units, local start key and UTC time", () => {
    expect(items).toHaveLength(3);
    const run = items[0]!;
    expect(run.activityType).toBe("running");
    expect(run.startLocal).toBe("2026-12-13 07:01:02");
    expect(run.externalId).toBe("local:2026-12-13 07:01:02");
    expect(run.startTime).toBe("2026-12-13T15:01:02.000Z");
    expect(metersTo("mi", run.distanceM)).toBeCloseTo(4.01);
    expect(run.durationS).toBe(3300);
    expect(run.avgHr).toBe(132);
    expect(run.elevationGainM).toBeCloseTo(85 * 0.3048);
    expect(items[1]!.activityType).toBe("treadmill_running");
    expect(items[1]!.elevationGainM).toBeNull();
  });

  it("zeroes swim distance and reports bad rows", () => {
    expect(items[2]!.distanceM).toBe(0);
    expect(skipped).toEqual([{ row: 4, message: 'Unrecognized date "not a date"' }]);
  });

  it("rejects files that are not Garmin exports", () => {
    const r = parseGarminActivitiesCsv("foo,bar\n1,2\n", { unit: "mi", timeZone: "UTC" });
    expect(r.items).toHaveLength(0);
    expect(r.skipped[0]!.message).toMatch(/Garmin Connect/);
  });
});

describe("fromGarminApi", () => {
  it("maps a SummarizedActivityDTO", () => {
    const a = fromGarminApi({
      activityId: 123,
      activityName: "Easy",
      startTimeLocal: "2026-12-13 07:01:02",
      startTimeGMT: "2026-12-13 15:01:02",
      activityType: { typeKey: "running" },
      distance: 6437.4,
      duration: 3300.5,
      averageHR: 131.6,
    });
    expect(a).toMatchObject({
      source: "garmin_api",
      externalId: "123",
      startTime: "2026-12-13T15:01:02.000Z",
      startLocal: "2026-12-13 07:01:02",
      activityType: "running",
      avgHr: 132,
    });
  });
});

describe("parseShoesCsv", () => {
  it("parses the template", () => {
    const { items, skipped } = parseShoesCsv(SHOES_CSV_TEMPLATE, "mi");
    expect(skipped).toHaveLength(0);
    expect(items[0]).toMatchObject({ brand: "Nike", model: "Pegasus 41", roles: ["daily", "easy"], status: "active" });
    expect(metersTo("mi", items[0]!.startingDistanceM)).toBeCloseTo(312);
    expect(metersTo("mi", items[0]!.retireAtM)).toBeCloseTo(500);
  });

  it("requires brand and model and defaults roles", () => {
    const { items, skipped } = parseShoesCsv("Brand,Model,Roles\nHoka,Clifton 10,\n,Nope,race\n", "km");
    expect(items[0]!.roles).toEqual(["daily"]);
    expect(skipped).toEqual([{ row: 2, message: "brand and model are required" }]);
  });
});

describe("classifyWorkout", () => {
  it.each([
    ["Rest", "rest", null],
    ["Walk 30–45 min or easy bike", "rest", null],
    ["Rec 3 (only if legs feel normal)", "recovery", 3],
    ["GA 5 w/ 6 x 20 s strides", "general_aerobic", 5],
    ["LR 16 w/ last 4 @ MP", "long", 16],
    ["MLR 11", "medium_long", 11],
    ["R 5: 8 x 200 @ R, 200 jog", "intervals", 5],
    ["VO2 8: 5 x 1000 @ 5K pace, 400 jog", "intervals", 8],
    ["LT 7: 3 x 1.5 mi @ T, 2 min jog", "threshold", 7],
    ["Sub-T 10: 2 x 4 km @ sub-T, 2 min jog", "tempo", 10],
    ["MP/T 8: 3 x 2 km between MP and T, 2 min jog", "tempo", 8],
    ["MP 9: 6 @ MP", "marathon_pace", 9],
    ["Hills 8: 8 x 3 min uphill (3–5%) @ T effort, jog down", "threshold", 8],
    ["5K TIME TRIAL (6 w/ WU/CD)", "race", 6],
    ["SF 2ND HALF MARATHON (16 w/ WU/CD)", "race", 16],
    ["SYDNEY MARATHON", "race", 26.2188],
  ])("%s", (text, type, distance) => {
    expect(classifyWorkout(text)).toEqual({ type, distance });
  });
});

const PLAN_CSV = `Goal Marathon:,3:25:00,Enter time as H:MM:SS
Goal Pace:,7:49,Per mile
Race Date:,8/29/2027,"Sydney Marathon, 6:30 am (North Sydney to Opera House)"
,,,
Week,Days Out,Date,Day,Plan,Strength,Actual,Dist (mi),Total Time,Avg Pace,Seg Time,Seg Dist (mi),Seg Pace,Wkly Total (Plan),Actual Wkly Total (time/ dist),Notes
Week 38: Recovery 1,265,7-Dec,M,Rest,,,,,,,,,,,"Post-CIM: walk, sleep"
,264,8-Dec,T,Rest / walk 30 min
,259,13-Dec,Su,Rec 3 (optional),,,4,0:55:00
Week 36: Recovery 3,251,21-Dec,M,Rest,Strength A (lower + core),,,,,,,,,,Restart strength
,250,22-Dec,T,GA 5 w/ 6 x 20 s strides
,0,29-Aug,Su,SYDNEY MARATHON
`;

describe("parsePlanSheetCsv", () => {
  const { items, skipped } = parsePlanSheetCsv(PLAN_CSV);
  const plan = items[0]!;

  it("reads race info", () => {
    expect(skipped).toHaveLength(0);
    expect(plan).toMatchObject({ name: "Sydney Marathon 2027", raceName: "Sydney Marathon", raceDate: "2027-08-29", goalTimeS: 12300 });
  });

  it("derives dates from Days Out and keeps week, strength and notes", () => {
    expect(plan.workouts.map((w) => w.date)).toEqual([
      "2026-12-07", "2026-12-08", "2026-12-13", "2026-12-21", "2026-12-22", "2027-08-29",
    ]);
    expect(plan.workouts[0]!.description).toBe("Week 38: Recovery 1\nNotes: Post-CIM: walk, sleep");
    expect(plan.workouts[3]!.description).toBe("Week 36: Recovery 3\nStrength: Strength A (lower + core)\nNotes: Restart strength");
    expect(plan.workouts[1]!.description).toBeNull();
    expect(metersTo("mi", plan.workouts[4]!.plannedDistanceM!)).toBeCloseTo(5);
    expect(plan.workouts[5]!.workoutType).toBe("race");
  });

  it("errors without a race date", () => {
    expect(parsePlanSheetCsv("a,b\n").skipped[0]!.message).toMatch(/Race Date/);
  });
});
