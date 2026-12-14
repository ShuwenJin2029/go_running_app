import type { ShoeUsage } from "@go/shared";

const LABEL = { fresh: "Good", worn: "Getting worn", retire: "Retire" } as const;
const ICON = { fresh: "●", worn: "▲", retire: "■" } as const;

/** Wear progress toward the retire distance; status shown with icon + word, never color alone. */
export function WearBar({ usage }: { usage: ShoeUsage }) {
  const pct = Math.min(100, Math.round(usage.wearFraction * 100));
  return (
    <div className="viz-root">
      <div
        className="h-2 w-full rounded-full"
        style={{ background: "var(--track)" }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${pct}% of retire distance`}
      >
        <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: `var(--status-${usage.wear})` }} />
      </div>
      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        <span style={{ color: `var(--status-${usage.wear})` }} aria-hidden>
          {ICON[usage.wear]}
        </span>{" "}
        {LABEL[usage.wear]} · {pct}%
      </p>
    </div>
  );
}
