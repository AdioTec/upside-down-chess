import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// The project URL and publishable key are public by design: they ship to every browser, and the
// database only allows what its security rules and functions allow. Env vars override them (e.g. for a dev project).
// Never put a service_role / secret key here.
const DEFAULT_URL = 'https://ufeuucrpatfaefpidibl.supabase.co'
const DEFAULT_KEY = 'sb_publishable_XS91icbFg92Qjjaof-nGdQ_1tQDF4mH'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const onlineEnabled = supabase !== null
