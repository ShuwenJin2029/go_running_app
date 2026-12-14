import "server-only";
import { fromGarminApi, type GarminActivitySummary, type ImportedActivity } from "@pj/shared";

// Garmin Connect Personal API: https://developer.garmin.com/gc-developer-program/personal/personal-api
const BASE_URL = "https://personal.connectapi.garmin.com";
const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
const SEARCH_PATH = "/activitylist-service/activities/search/activities";
const PAGE_SIZE = 100;

let cached: { token: string; expiresAt: number } | null = null;

function jwtExpiry(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? payload.exp * 1000 : Date.now() + 60 * 60 * 1000;
  } catch {
    return Date.now() + 60 * 60 * 1000;
  }
}

/** Exchange the personal API key for a bearer token (valid up to 24 h), cached in memory. */
async function accessToken(apiKey: string, force = false): Promise<string> {
  if (!force && cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const res = await fetch(BASE_URL + TOKEN_PATH, {
    method: "POST",
    headers: { Authorization: `ApiKey ${apiKey}` },
  });
  if (!res.ok) throw new Error(`Garmin token exchange failed (HTTP ${res.status})`);
  const token = (await res.text()).trim();
  cached = { token, expiresAt: jwtExpiry(token) };
  return token;
}

async function garminGet(apiKey: string, path: string): Promise<unknown> {
  let token = await accessToken(apiKey);
  let res = await fetch(BASE_URL + path, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (res.status === 401) {
    token = await accessToken(apiKey, true);
    res = await fetch(BASE_URL + path, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  }
  if (res.status === 429) throw new Error("Garmin rate limit hit; try again later");
  if (!res.ok) throw new Error(`Garmin request failed (HTTP ${res.status})`);
  return res.json();
}

/** All activities whose local start date is within [startDate, endDate] (YYYY-MM-DD). */
export async function fetchGarminActivities(
  apiKey: string,
  startDate: string,
  endDate: string,
): Promise<ImportedActivity[]> {
  const out: ImportedActivity[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const qs = new URLSearchParams({ startDate, endDate, start: String(start), limit: String(PAGE_SIZE) });
    const page = (await garminGet(apiKey, `${SEARCH_PATH}?${qs}`)) as GarminActivitySummary[];
    out.push(...page.map(fromGarminApi));
    if (page.length < PAGE_SIZE) break;
  }
  return out;
}
