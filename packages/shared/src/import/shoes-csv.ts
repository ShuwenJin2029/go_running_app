import type { DistanceUnit, Shoe, ShoeRole } from "../types";
import { toMeters } from "../units";
import { DEFAULT_RETIRE_AT_M } from "../shoes";
import { parseCsvObjects, parseNumber } from "./csv";
import type { ImportResult } from "./result";

const ROLES: ShoeRole[] = ["daily", "easy", "long", "tempo", "race", "trail"];

/** Header row for the shoe import template. Distances use the unit chosen at import. */
export const SHOES_CSV_TEMPLATE =
  "brand,model,nickname,roles,current_distance,retire_at,purchased_on,status\n" +
  'Nike,Pegasus 41,Peggy,"daily,easy",312,500,2026-06-01,active\n';

export type ImportedShoe = Omit<Shoe, "id">;

export function parseShoesCsv(text: string, unit: DistanceUnit): ImportResult<ImportedShoe> {
  const rows = parseCsvObjects(text);
  const items: ImportedShoe[] = [];
  const skipped: ImportResult<ImportedShoe>["skipped"] = [];

  rows.forEach((raw, i) => {
    const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v]));
    const row = i + 1;
    const brand = r["brand"] ?? "";
    const model = r["model"] ?? "";
    if (!brand || !model) return skipped.push({ row, message: "brand and model are required" });

    const roles = (r["roles"] ?? "")
      .split(/[,;/|]/)
      .map((x) => x.trim().toLowerCase())
      .filter((x): x is ShoeRole => (ROLES as string[]).includes(x));

    const current = parseNumber(r["current_distance"]) ?? 0;
    const retire = parseNumber(r["retire_at"]);
    const status = (r["status"] ?? "").toLowerCase() === "retired" ? "retired" : "active";

    items.push({
      brand,
      model,
      nickname: r["nickname"] || null,
      roles: roles.length ? roles : ["daily"],
      status,
      startingDistanceM: toMeters(unit, current),
      retireAtM: retire ? toMeters(unit, retire) : DEFAULT_RETIRE_AT_M,
      purchasedOn: /^\d{4}-\d{2}-\d{2}$/.test(r["purchased_on"] ?? "") ? r["purchased_on"]! : null,
    });
  });

  return { items, skipped };
}
