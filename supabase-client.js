// Supabase browser configuration for Rythu Seva.
// The publishable key is designed to be exposed in browser applications.
// Database access must still be protected by Row Level Security (RLS).
// Never place a service_role / secret key in this file.
(function () {
  const SUPABASE_URL = "https://zzkwzrimemjolwrbonno.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_FnPdcEESIJsnCQ6HvcmFVg_QS7PF6Hm";

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase SDK did not load. Check network access and CDN availability.");
    window.rythuSupabase = null;
    return;
  }

  window.rythuSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );
  console.info("Rythu Seva Supabase client initialized.");
})();
