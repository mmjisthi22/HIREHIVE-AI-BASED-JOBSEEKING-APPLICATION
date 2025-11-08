import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY

// Debugging (remove later)
console.log("Supabase URL:", supabaseUrl)
console.log("Supabase Key:", supabaseKey ? "Loaded ✅" : "Missing ❌")

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  }
})