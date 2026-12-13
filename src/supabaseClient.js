import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY?.trim();

const missingVars = [];
if (!supabaseUrl) missingVars.push('VITE_SUPABASE_URL');
if (!supabaseKey) missingVars.push('VITE_SUPABASE_KEY');

export const isSupabaseConfigured = missingVars.length === 0;
export const supabaseConfigError = isSupabaseConfigured
  ? null
  : `Missing required environment variable${missingVars.length > 1 ? 's' : ''}: ${missingVars.join(', ')}. Copy .env.example to .env and configure your Supabase project credentials.`;

if (!isSupabaseConfigured) {
  console.error(`[HireHive Config] ${supabaseConfigError}`);
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
