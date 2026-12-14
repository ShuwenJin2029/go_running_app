"use client";

import Link from "next/link";
import {
  addDays,
  daysBetween,
  isRun,
  shoeUsage,
  weekDays,
  weekStart,
  weeklyMileage,
  type PlannedWorkout,
} from "@go/shared";
import { AuthGate } from "@/components/auth-gate";
import { WeeklyChart } from "@/components/weekly-chart";
import { HISTORY_WEEKS, useAppData, type AppData } from "@/lib/use-app-data";
import { dayLabel, dist, hms, shoeName } from "@/lib/format";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <AuthGate>{() => <Dashboard />}</AuthGate>
    </main>
  );
}

function Dashboard() {
  const { data, error } = useAppData();
  if (error) return <p className="text-red-600">Couldn&apos;t load your data: {error}</p>;
  if (!data) return <p className="text-zinc-500">Loading…</p>;
  return <DashboardView data={data} />;
}

const FUTURE_WEEKS = 4;

function DashboardView({ data }: { data: AppData }) {
  const { today, unit, plan, workouts, activities, shoes } = data;
  const thisWeek = weekStart(today);
  const from = addDays(thisWeek, -7 * (Math.min(12, HISTORY_WEEKS) - 1));
  const to = addDays(thisWeek, 7 * FUTURE_WEEKS);

  // Fill every week in range so empty weeks still show.
  const totals = new Map(
    weeklyMileage(
      activities,
      workouts.filter((w) => w.date >= from && w.date < to),
    ).map((w) => [w.weekStart, w]),
  );
  const weeks = [];
  for (let d = from; d < to; d = addDays(d, 7)) weeks.push(totals.get(d) ?? { weekStart: d, actualM: 0, plannedM: 0, runs: 0 });

  const days = weekDays(today, workouts, activities);
  const weekActual = days.reduce((s, d) => s + d.runs.reduce((a, r) => a + r.distanceM, 0), 0);
  const weekPlanned = days.reduce((s, d) => s + d.workouts.reduce((a, w) => a + (w.plannedDistanceM ?? 0), 0), 0);

  const alerts = shoes
    .filter((s) => s.status === "active")
    .map((s) => shoeUsage(s, activities))
    .filter((u) => u.wear !== "fresh");
  const unassigned = activities.filter((a) => isRun(a) && !a.shoeId && a.startLocal >= addDays(today, -14)).length;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{plan?.name ?? "No training plan yet"}</h1>
          {plan?.raceDate ? (
            <p className="text-zinc-600 dark:text-zinc-400">
              Race day {dayLabel(plan.raceDate)}
              {plan.goalTimeS ? ` · goal ${hms(plan.goalTimeS)}` : ""}
            </p>
          ) : (
            <p className="text-zinc-600 dark:text-zinc-400">
              <Link className="underline" href="/import">
                Import your plan
              </Link>{" "}
              to track it here.
            </p>
          )}
        </div>
        {plan?.raceDate && (
          <div className="text-right">
            <div className="text-4xl font-semibold tabular-nums">{Math.max(0, daysBetween(today, plan.raceDate))}</div>
            <div className="text-sm text-zinc-500">days to go</div>
          </div>
        )}
      </section>

      {(alerts.length > 0 || unassigned > 0) && (
        <section className="flex flex-col gap-1 rounded-lg border p-4 text-sm">
          {alerts.map((u) => (
            <p key={u.shoe.id}>
              {u.wear === "retire" ? "■ Time to retire" : "▲ Getting worn:"} <b>{shoeName(u.shoe)}</b> at {dist(u.totalM, unit, 0)} of{" "}
              {dist(u.shoe.retireAtM, unit, 0)}.{" "}
              <Link className="underline" href="/shoes">
                Shoes
              </Link>
            </p>
          ))}
          {unassigned > 0 && (
            <p>
              {unassigned} run{unassigned === 1 ? "" : "s"} from the last 2 weeks without a shoe.{" "}
              <Link className="underline" href="/runs">
                Assign shoes
              </Link>
            </p>
          )}
        </section>
      )}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">This week</h2>
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {dist(weekActual, unit)} of {dist(weekPlanned, unit)} planned
          </span>
        </div>
        <ul className="divide-y rounded-lg border">
          {days.map((d) => (
            <li key={d.date} className={`flex gap-4 px-4 py-2 text-sm ${d.date === today ? "bg-zinc-50 dark:bg-zinc-900" : ""}`}>
              <span className="w-28 shrink-0 text-zinc-500">{dayLabel(d.date)}</span>
              <span className="flex-1">
                {d.workouts.length ? d.workouts.map((w: PlannedWorkout) => w.title).join(" + ") : <span className="text-zinc-400">—</span>}
              </span>
              <span className="w-40 shrink-0 text-right text-zinc-600 dark:text-zinc-400">
                {d.runs.length ? d.runs.map((r) => dist(r.distanceM, unit)).join(", ") : d.date < today ? "no run" : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Weekly mileage</h2>
        <WeeklyChart weeks={weeks} unit={unit} currentWeek={thisWeek} />
      </section>
    </div>
  );
}
