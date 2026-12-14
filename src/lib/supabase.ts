import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SSO_STORAGE_KEY, ssoCookieStorage } from "./sso-storage";

const url = import.meta.env["VITE_SUPABASE_URL"]?.trim() ?? "";
const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]?.trim() ?? "";

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Cliente Supabase singleton en navegador con SSO entre subdominios *.impulsatunegocio.digital. */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || typeof window === "undefined") return null;
  if (!client) {
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: SSO_STORAGE_KEY,
        storage: ssoCookieStorage,
      },
    });
  }
  return client;
}
