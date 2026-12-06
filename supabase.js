import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

if (!window.supabase || SUPABASE_URL.includes("YOUR-PROJECT") || SUPABASE_ANON_KEY.includes("YOUR_")) {
  console.warn("Заполните SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js");
}
export const supabase = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
