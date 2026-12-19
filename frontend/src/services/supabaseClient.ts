import { createClient, SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || "").trim();
const SUPABASE_ANON_KEY = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || "").trim();

const hasValidUrl = /^https?:\/\/.+/.test(SUPABASE_URL);

function createSafeClient(): SupabaseClient | null {
  if (!hasValidUrl || !SUPABASE_ANON_KEY) return null;
  try {
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  } catch (err) {
    console.warn("[Melodra] Supabase init skipped:", err);
    return null;
  }
}

export const supabase: SupabaseClient | null = createSafeClient();
export const isSupabaseConfigured = Boolean(supabase);
