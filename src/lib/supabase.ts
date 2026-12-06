import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function jwtRole(key: string): string | null {
  const part = key.split(".")[1];
  if (!part) return null;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(padded)) as { role?: string };
    return json.role ?? null;
  } catch {
    return null;
  }
}

const serviceRoleInBrowser = Boolean(anonKey) && jwtRole(anonKey) === "service_role";

export const isConfigured = Boolean(url && anonKey && !serviceRoleInBrowser);

export const supabase: SupabaseClient | null = isConfigured
  ? createClient(url, anonKey)
  : null;
