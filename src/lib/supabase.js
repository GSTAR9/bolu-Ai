import { createClient } from '@supabase/supabase-js';

// Keys come from environment variables (.env locally, Cloudflare Pages in prod).
// Only use the public anon/publishable key here — NEVER the service_role key.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
