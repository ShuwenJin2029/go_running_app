"use client";

import { useState } from "react";
import { metersTo, type DistanceUnit, type WeekTotals } from "@go/shared";

const W = 720;
const H = 220;
const PAD = { top: 16, right: 12, bottom: 28, left: 36 };
const BAR_MAX = 24;

function niceMax(v: number): number {
  if (v <= 0) return 10;
  const step = v > 60 ? 20 : v > 30 ? 10 : 5;
  return Math.ceil(v / step) * step;
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/**
 * Weekly actual distance (columns) against the plan (dashed target tick per week).
 * Hover a week for the exact numbers; the table below carries the same data.
 */
export function WeeklyChart({ weeks, unit, currentWeek }: { weeks: WeekTotals[]; unit: DistanceUnit; currentWeek: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = weeks.map((w) => ({ ...w, actual: metersTo(unit, w.actualM), planned: metersTo(unit, w.plannedM) }));
  const max = niceMax(Math.max(0, ...rows.map((r) => Math.max(r.actual, r.planned))));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, rows.length);
  const barW = Math.min(BAR_MAX, band * 0.6);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const hovered = hover != null ? rows[hover] : null;

  return (
    <div className="viz-root relative">
      <div className="mb-2 flex gap-4 text-xs text-zinc-600 dark:text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ background: "var(--series-1)" }} /> Actual
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="16" height="4" aria-hidden>
            <line x1="0" y1="2" x2="16" y2="2" stroke="var(--text-secondary)" strokeWidth="1.5" strokeDasharray="6 4" />
          </svg>{" "}
          Plan
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Weekly ${unit}, actual versus plan`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-secondary)">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cx = PAD.left + band * i + band / 2;
          const h = (r.actual / max) * plotH;
          const top = y(r.actual);
          const radius = Math.min(4, h);
          const isCurrent = r.weekStart === currentWeek;
          return (
            <g key={r.weekStart} onMouseEnter={() => setHover(i)}>
              {/* Hit target: the whole band. */}
              <rect x={PAD.left + band * i} y={PAD.top} width={band} height={plotH} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${cx - barW / 2},${PAD.top + plotH} V${top + radius} Q${cx - barW / 2},${top} ${cx - barW / 2 + radius},${top} H${cx + barW / 2 - radius} Q${cx + barW / 2},${top} ${cx + barW / 2},${top + radius} V${PAD.top + plotH} Z`}
                  fill="var(--series-1)"
                  opacity={hover == null || hover === i ? 1 : 0.55}
                />
              )}
              {r.planned > 0 && (
                <line
                  x1={cx - barW / 2 - 6}
                  x2={cx + barW / 2 + 6}
                  y1={y(r.planned)}
                  y2={y(r.planned)}
                  stroke="var(--text-secondary)"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
              )}
              {(i % 2 === 0 || isCurrent) && (
                <text x={cx} y={H - 10} textAnchor="middle" fontSize="10" fill="var(--text-secondary)" fontWeight={isCurrent ? 700 : 400}>
                  {isCurrent ? "This wk" : shortDate(r.weekStart)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hovered && (
        <div className="pointer-events-none absolute right-2 top-0 rounded border bg-white px-3 py-2 text-xs shadow-sm dark:bg-zinc-900">
          <div className="font-medium">Week of {shortDate(hovered.weekStart)}</div>
          <div>
            Actual {hovered.actual.toFixed(1)} {unit} · {hovered.runs} runs
          </div>
          <div>
            Plan {hovered.planned.toFixed(1)} {unit}
            {hovered.planned > 0 && ` · ${Math.round((hovered.actual / hovered.planned) * 100)}%`}
          </div>
        </div>
      )}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-zinc-500">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-zinc-500">
              <th className="py-1">Week of</th>
              <th>Actual ({unit})</th>
              <th>Plan ({unit})</th>
              <th>Runs</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.weekStart} className="border-t">
                <td className="py-1">{r.weekStart}</td>
                <td>{r.actual.toFixed(1)}</td>
                <td>{r.planned ? r.planned.toFixed(1) : "–"}</td>
                <td>{r.runs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
