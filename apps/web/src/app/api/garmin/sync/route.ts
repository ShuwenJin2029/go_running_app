import { fetchGarminActivities } from "@/lib/garmin";
import { saveActivities } from "@/lib/db";
import { supabaseForUser } from "@/lib/supabase";

/**
 * POST /api/garmin/sync  { "startDate"?: "YYYY-MM-DD", "endDate"?: "YYYY-MM-DD" }
 * Header: Authorization: Bearer <Supabase access token>
 *
 * Pulls activities with the owner's Garmin Personal API key. The personal key can
 * only read its owner's data, so this is limited to GARMIN_OWNER_USER_ID until the
 * app has Garmin Connect Developer Program (business) access.
 */
export async function POST(request: Request) {
  const apiKey = process.env.GARMIN_PERSONAL_API_KEY;
  const ownerId = process.env.GARMIN_OWNER_USER_ID;
  if (!apiKey || !ownerId) {
    return Response.json({ error: "Garmin sync is not configured on this server." }, { status: 501 });
  }

  const jwt = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!jwt) return Response.json({ error: "Sign in first." }, { status: 401 });

  const db = supabaseForUser(jwt);
  const { data: auth, error: authError } = await db.auth.getUser(jwt);
  if (authError || !auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (auth.user.id !== ownerId) {
    return Response.json({ error: "Garmin sync is only enabled for the app owner for now." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { startDate?: string; endDate?: string };
  const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const today = new Date().toISOString().slice(0, 10);
  const endDate = isDate(body.endDate) ? body.endDate : today;
  let startDate = body.startDate;
  if (!isDate(startDate)) {
    // Default: from the latest activity we already have (or 30 days back).
    const { data: latest } = await db
      .from("activities")
      .select("start_local")
      .order("start_local", { ascending: false })
      .limit(1)
      .maybeSingle();
    const fallback = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    startDate = latest?.start_local ? String(latest.start_local).slice(0, 10) : fallback;
  }

  try {
    const activities = await fetchGarminActivities(apiKey, startDate, endDate);
    const saved = await saveActivities(db, auth.user.id, activities, { overwrite: true });
    return Response.json({ startDate, endDate, fetched: activities.length, saved });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
