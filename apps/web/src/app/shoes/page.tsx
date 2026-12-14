"use client";

import { useState } from "react";
import {
  DEFAULT_RETIRE_AT_M,
  deleteShoe,
  metersTo,
  saveShoe,
  shoeUsage,
  toMeters,
  type DistanceUnit,
  type Shoe,
  type ShoeInput,
  type ShoeRole,
} from "@go/shared";
import { AuthGate } from "@/components/auth-gate";
import { WearBar } from "@/components/wear-bar";
import { supabase } from "@/lib/supabase";
import { useAppData } from "@/lib/use-app-data";
import { dayLabel, dist, shoeName } from "@/lib/format";

const ROLES: ShoeRole[] = ["daily", "easy", "long", "tempo", "race", "trail"];

export default function ShoesPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Shoes</h1>
      <AuthGate>{() => <Shoes />}</AuthGate>
    </main>
  );
}

function Shoes() {
  const { data, error, reload } = useAppData();
  const [editing, setEditing] = useState<Shoe | "new" | null>(null);
  const [showRetired, setShowRetired] = useState(false);

  if (error) return <p className="text-red-600">Couldn&apos;t load your shoes: {error}</p>;
  if (!data) return <p className="text-zinc-500">Loading…</p>;
  const { unit, shoes, activities } = data;

  const usages = shoes.map((s) => shoeUsage(s, activities));
  const active = usages.filter((u) => u.shoe.status === "active").sort((a, b) => b.wearFraction - a.wearFraction);
  const retired = usages.filter((u) => u.shoe.status === "retired");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {active.length} active · {retired.length} retired
        </p>
        <button className="rounded bg-black px-4 py-2 text-sm text-white dark:bg-white dark:text-black" onClick={() => setEditing("new")}>
          Add shoe
        </button>
      </div>

      {editing && (
        <ShoeForm
          unit={unit}
          shoe={editing === "new" ? null : editing}
          onDone={async (changed) => {
            setEditing(null);
            if (changed) await reload();
          }}
        />
      )}

      {active.length === 0 && <p className="text-zinc-500">No active shoes yet. Add one, or import them on the Import page.</p>}

      <ul className="grid gap-4 sm:grid-cols-2">
        {active.map((u) => (
          <li key={u.shoe.id} className="flex flex-col gap-3 rounded-lg border p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-medium">{shoeName(u.shoe)}</div>
                <div className="text-xs text-zinc-500">{u.shoe.roles.join(" · ")}</div>
              </div>
              <div className="text-right">
                <div className="text-xl font-semibold tabular-nums">{dist(u.totalM, unit, 0)}</div>
                <div className="text-xs text-zinc-500">of {dist(u.shoe.retireAtM, unit, 0)}</div>
              </div>
            </div>
            <WearBar usage={u} />
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>
                {u.runCount} tracked runs{u.lastUsed ? ` · last ${dayLabel(u.lastUsed.slice(0, 10))}` : ""}
              </span>
              <span className="flex gap-3">
                <button className="underline" onClick={() => setEditing(u.shoe)}>
                  Edit
                </button>
                <button
                  className="underline"
                  onClick={async () => {
                    await saveShoe(supabase!, { ...u.shoe, status: "retired" });
                    await reload();
                  }}
                >
                  Retire
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>

      {retired.length > 0 && (
        <section>
          <button className="text-sm text-zinc-500 underline" onClick={() => setShowRetired(!showRetired)}>
            {showRetired ? "Hide" : "Show"} retired shoes
          </button>
          {showRetired && (
            <ul className="mt-3 divide-y rounded-lg border text-sm">
              {retired.map((u) => (
                <li key={u.shoe.id} className="flex items-center justify-between px-4 py-2">
                  <span>{shoeName(u.shoe)}</span>
                  <span className="flex gap-4 text-zinc-500">
                    {dist(u.totalM, unit, 0)}
                    <button
                      className="underline"
                      onClick={async () => {
                        await saveShoe(supabase!, { ...u.shoe, status: "active" });
                        await reload();
                      }}
                    >
                      Reactivate
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function ShoeForm({ unit, shoe, onDone }: { unit: DistanceUnit; shoe: Shoe | null; onDone: (changed: boolean) => void }) {
  const [form, setForm] = useState({
    brand: shoe?.brand ?? "",
    model: shoe?.model ?? "",
    nickname: shoe?.nickname ?? "",
    roles: shoe?.roles ?? (["daily"] as ShoeRole[]),
    starting: shoe ? metersTo(unit, shoe.startingDistanceM).toFixed(0) : "0",
    retireAt: metersTo(unit, shoe?.retireAtM ?? DEFAULT_RETIRE_AT_M).toFixed(0),
    purchasedOn: shoe?.purchasedOn ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const input: ShoeInput & { id?: string } = {
      id: shoe?.id,
      brand: form.brand.trim(),
      model: form.model.trim(),
      nickname: form.nickname.trim() || null,
      roles: form.roles.length ? form.roles : ["daily"],
      status: shoe?.status ?? "active",
      startingDistanceM: toMeters(unit, Number(form.starting) || 0),
      retireAtM: toMeters(unit, Number(form.retireAt) || metersTo(unit, DEFAULT_RETIRE_AT_M)),
      purchasedOn: form.purchasedOn || null,
    };
    try {
      await saveShoe(supabase!, input);
      onDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const input = "rounded border px-3 py-2 text-sm";
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">{shoe ? "Edit shoe" : "Add shoe"}</h2>
      <input className={input} placeholder="Brand" value={form.brand} onChange={set("brand")} required />
      <input className={input} placeholder="Model" value={form.model} onChange={set("model")} required />
      <input className={input} placeholder="Nickname (optional)" value={form.nickname} onChange={set("nickname")} />
      <label className="flex items-center gap-2 text-sm">
        Bought
        <input className={input} type="date" value={form.purchasedOn} onChange={set("purchasedOn")} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        {unit} already on shoe
        <input className={`${input} w-24`} type="number" min="0" value={form.starting} onChange={set("starting")} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        Retire at ({unit})
        <input className={`${input} w-24`} type="number" min="1" value={form.retireAt} onChange={set("retireAt")} />
      </label>
      <fieldset className="flex flex-wrap gap-3 text-sm sm:col-span-2">
        <legend className="mb-1 text-zinc-500">Use for</legend>
        {ROLES.map((r) => (
          <label key={r} className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={form.roles.includes(r)}
              onChange={(e) => setForm({ ...form, roles: e.target.checked ? [...form.roles, r] : form.roles.filter((x) => x !== r) })}
            />
            {r}
          </label>
        ))}
      </fieldset>
      <div className="flex gap-2 sm:col-span-2">
        <button className="rounded bg-black px-4 py-2 text-sm text-white dark:bg-white dark:text-black">Save</button>
        <button type="button" className="rounded border px-4 py-2 text-sm" onClick={() => onDone(false)}>
          Cancel
        </button>
        {shoe && (
          <button
            type="button"
            className="ml-auto text-sm text-red-600 underline"
            onClick={async () => {
              if (!confirm(`Delete ${shoeName(shoe)}? Runs keep their data but lose this shoe.`)) return;
              await deleteShoe(supabase!, shoe.id);
              onDone(true);
            }}
          >
            Delete
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
    </form>
  );
}
