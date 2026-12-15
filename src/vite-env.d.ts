/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** set to "enabled" once the create-payment edge function and merchant keys are deployed */
  readonly VITE_HASH_ROUTER?: string
  readonly VITE_ONLINE_PAYMENTS?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
