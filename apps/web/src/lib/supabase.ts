import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Browser client. Session is persisted in localStorage by supabase-js. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

/** Server-side client that acts as the user who sent `accessToken`, so RLS applies. */
export function supabaseForUser(accessToken: string): SupabaseClient {
  if (!url || !anonKey) throw new Error("Supabase env vars are not set");
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
