"use client";

import { useState } from "react";
import { assignShoe, formatPace, isRun, suggestShoe, workoutForRun, type Activity } from "@go/shared";
import { AuthGate } from "@/components/auth-gate";
import { supabase } from "@/lib/supabase";
import { useAppData, type AppData } from "@/lib/use-app-data";
import { dayLabel, dist, hms, shoeName } from "@/lib/format";

export default function RunsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Runs</h1>
      <AuthGate>{() => <Runs />}</AuthGate>
    </main>
  );
}

function Runs() {
  const { data, error, reload } = useAppData();
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  if (error) return <p className="text-red-600">Couldn&apos;t load your runs: {error}</p>;
  if (!data) return <p className="text-zinc-500">Loading…</p>;

  const runs = data.activities
    .filter(isRun)
    .filter((a) => !onlyUnassigned || !a.shoeId)
    .sort((a, b) => b.startLocal.localeCompare(a.startLocal))
    .slice(0, 60);

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} />
        Only runs without a shoe
      </label>
      {runs.length === 0 && <p className="text-zinc-500">No runs yet. Import or sync from Garmin on the Import page.</p>}
      <ul className="divide-y rounded-lg border">
        {runs.map((r) => (
          <RunRow key={r.id} run={r} data={data} onChange={reload} />
        ))}
      </ul>
    </div>
  );
}

function RunRow({ run, data, onChange }: { run: Activity; data: AppData; onChange: () => Promise<void> }) {
  const { unit, shoes, workouts, activities } = data;
  const [busy, setBusy] = useState(false);
  const planned = workoutForRun(run, workouts);
  // Suggest only among runs before this one, so the rotation reflects that day.
  const suggestion = !run.shoeId
    ? suggestShoe(planned?.workoutType && planned.workoutType !== "rest" ? planned.workoutType : "easy", shoes, activities.filter((a) => a.startLocal < run.startLocal))
    : null;

  async function set(shoeId: string | null) {
    setBusy(true);
    try {
      await assignShoe(supabase!, run.id, shoeId);
      await onChange();
    } finally {
      setBusy(false);
    }
  }

  const selectable = shoes.filter((s) => s.status === "active" || s.id === run.shoeId);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
      <div className="w-32 shrink-0">
        <div>{dayLabel(run.startLocal.slice(0, 10))}</div>
        <div className="text-xs text-zinc-500">{run.startLocal.slice(11, 16)}</div>
      </div>
      <div className="min-w-40 flex-1">
        <div className="font-medium">
          {dist(run.distanceM, unit)} · {hms(run.durationS)} · {formatPace(run.distanceM, run.durationS, unit)}/{unit}
        </div>
        <div className="text-xs text-zinc-500">
          {run.name ?? run.activityType}
          {planned ? ` · plan: ${planned.title}` : ""}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {suggestion && (
          <button className="rounded border px-2 py-1 text-xs disabled:opacity-50" disabled={busy} onClick={() => set(suggestion.shoe.id)}>
            Use {shoeName(suggestion.shoe)}
          </button>
        )}
        <select
          className="rounded border px-2 py-1 disabled:opacity-50"
          disabled={busy}
          value={run.shoeId ?? ""}
          onChange={(e) => set(e.target.value || null)}
          aria-label="Shoe for this run"
        >
          <option value="">No shoe</option>
          {selectable.map((s) => (
            <option key={s.id} value={s.id}>
              {shoeName(s)}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}
