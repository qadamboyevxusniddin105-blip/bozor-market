import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** True when the deployment has Supabase credentials. Otherwise the app runs on the bundled catalog. */
export const isSupabaseConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT'))

let client: Promise<SupabaseClient | null> | null = null

/** Lazily loads supabase-js so it never weighs on the first paint. */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return Promise.resolve(null)
  if (!client) {
    client = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(url!, key!, {
        // keep shoppers signed in between visits; codes are typed in, so no magic-link URL parsing
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'bozor-auth' },
      }),
    )
  }
  return client
}
