"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useState } from "react";
import {
  formatDistance,
  parseGarminActivitiesCsv,
  parsePlanSheetCsv,
  parseShoesCsv,
  SHOES_CSV_TEMPLATE,
  type DistanceUnit,
  type ImportIssue,
} from "@pj/shared";
import { AuthGate } from "@/components/auth-gate";
import { saveActivities, savePlan, saveShoes } from "@/lib/db";
import { supabase } from "@/lib/supabase";

export default function ImportPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/" className="text-sm text-zinc-500 underline">
        ← Home
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Import your data</h1>
      <AuthGate>{(session) => <Importers session={session} />}</AuthGate>
    </main>
  );
}

function Importers({ session }: { session: Session }) {
  const [unit, setUnit] = useState<DistanceUnit>("mi");
  const userId = session.user.id;

  return (
    <div className="flex flex-col gap-8">
      <label className="flex items-center gap-2 text-sm">
        Distance unit in your files:
        <select className="rounded border px-2 py-1" value={unit} onChange={(e) => setUnit(e.target.value as DistanceUnit)}>
          <option value="mi">miles</option>
          <option value="km">kilometers</option>
        </select>
      </label>

      <GarminSync session={session} />

      <CsvImporter
        title="Garmin activities (CSV)"
        help={
          <>
            In Garmin Connect on the web, open Activities → All Activities, scroll to load the range you want, then
            click <b>Export CSV</b>.
          </>
        }
        parse={(text) => {
          const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const r = parseGarminActivitiesCsv(text, { unit, timeZone });
          return {
            count: r.items.length,
            preview: r.items.slice(0, 5).map((a) => `${a.startLocal} · ${a.activityType} · ${formatDistance(a.distanceM, unit)}`),
            skipped: r.skipped,
            save: () => saveActivities(supabase!, userId, r.items, { overwrite: false }),
          };
        }}
      />

      <CsvImporter
        title="Shoes (CSV)"
        help={
          <>
            Garmin doesn&apos;t export gear, so copy your shoes from Garmin Connect → Gear into{" "}
            <a
              className="underline"
              download="shoes-template.csv"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(SHOES_CSV_TEMPLATE)}`}
            >
              this template
            </a>
            . Roles: daily, easy, long, tempo, race, trail.
          </>
        }
        parse={(text) => {
          const r = parseShoesCsv(text, unit);
          return {
            count: r.items.length,
            preview: r.items.map(
              (s) => `${s.brand} ${s.model}${s.nickname ? ` (${s.nickname})` : ""} · ${formatDistance(s.startingDistanceM, unit, 0)} · ${s.roles.join(", ")}`,
            ),
            skipped: r.skipped,
            save: () => saveShoes(supabase!, userId, r.items),
          };
        }}
      />

      <CsvImporter
        title="Training plan (Google Sheet → CSV)"
        help={
          <>
            Open the plan sheet, select the <b>Plan</b> tab, then File → Download → Comma-separated values (.csv).
            Re-importing replaces the plan.
          </>
        }
        parse={(text) => {
          const r = parsePlanSheetCsv(text, unit);
          const plan = r.items[0];
          return {
            count: plan?.workouts.length ?? 0,
            preview: plan
              ? [
                  `${plan.name} · race ${plan.raceDate}`,
                  ...plan.workouts.slice(0, 5).map((w) => `${w.date} · ${w.workoutType} · ${w.title}`),
                ]
              : [],
            skipped: r.skipped,
            save: () => (plan ? savePlan(supabase!, userId, plan) : Promise.resolve(0)),
          };
        }}
      />
    </div>
  );
}

interface Parsed {
  count: number;
  preview: string[];
  skipped: ImportIssue[];
  save: () => Promise<number>;
}

function CsvImporter({ title, help, parse }: { title: string; help: React.ReactNode; parse: (text: string) => Parsed }) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <section className="rounded-lg border p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">{help}</p>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          setStatus(null);
          setParsed(file ? parse(await file.text()) : null);
        }}
      />
      {parsed && (
        <div className="mt-4 text-sm">
          <p>
            <b>{parsed.count}</b> ready to import
            {parsed.skipped.length > 0 && <>, {parsed.skipped.length} skipped</>}.
          </p>
          <ul className="my-2 list-disc pl-5 text-zinc-600 dark:text-zinc-400">
            {parsed.preview.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {parsed.skipped.slice(0, 5).map((s) => (
            <p key={s.row} className="text-amber-700">
              Row {s.row}: {s.message}
            </p>
          ))}
          <button
            className="mt-2 rounded bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
            disabled={busy || parsed.count === 0}
            onClick={async () => {
              setBusy(true);
              try {
                const n = await parsed.save();
                setStatus(`Saved ${n}.`);
              } catch (err) {
                setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
              } finally {
                setBusy(false);
              }
            }}
          >
            Import
          </button>
          {status && <p className="mt-2">{status}</p>}
        </div>
      )}
    </section>
  );
}

function GarminSync({ session }: { session: Session }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="rounded-lg border p-5">
      <h2 className="text-lg font-semibold">Sync from Garmin</h2>
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
        Pulls new activities with your Garmin Personal API key (set on the server). Starts from your latest imported
        run, or the last 30 days.
      </p>
      <button
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setStatus(null);
          const res = await fetch("/api/garmin/sync", {
            method: "POST",
            headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
            body: "{}",
          });
          const json = await res.json().catch(() => ({}));
          setBusy(false);
          setStatus(
            res.ok ? `Fetched ${json.fetched} activities (${json.startDate} to ${json.endDate}), saved ${json.saved}.` : `Failed: ${json.error ?? res.status}`,
          );
        }}
      >
        Sync now
      </button>
      {status && <p className="mt-2 text-sm">{status}</p>}
    </section>
  );
}
