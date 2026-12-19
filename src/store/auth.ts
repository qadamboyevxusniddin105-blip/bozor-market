import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.ts'

/**
 * Shopper accounts with Supabase Auth: e-mail one-time code (no password), then a short profile.
 * Supabase sends the e-mail and checks the code — nothing is generated or verified in the browser.
 */

export interface Profile {
  firstName: string
  lastName: string
  phone: string
  email: string
}

type Status = 'loading' | 'unavailable' | 'signedOut' | 'needsProfile' | 'ready'

interface AuthState {
  status: Status
  email: string | null
  profile: Profile | null
  init: () => Promise<void>
  sendCode: (email: string) => Promise<void>
  verifyCode: (email: string, code: string) => Promise<void>
  saveProfile: (p: Omit<Profile, 'email'>) => Promise<void>
  signOut: () => Promise<void>
}

/** Turns Supabase errors into short Uzbek messages. */
function explain(e: unknown): Error {
  const msg = (e as { message?: string })?.message ?? String(e)
  const code = (e as { code?: string })?.code ?? ''
  if (/expired|invalid|otp_expired|token/i.test(msg + code)) return new Error("Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang.")
  if (/rate|security purposes|over_email_send_rate_limit|after \d+ seconds/i.test(msg + code)) return new Error("Juda tez-tez so'raldi. Bir daqiqadan keyin qayta urinib ko'ring.")
  if (/sending|smtp|email/i.test(msg) && /error|fail/i.test(msg)) return new Error("Xatni yuborib bo'lmadi. Keyinroq urinib ko'ring.")
  if (/fetch|network/i.test(msg)) return new Error("Internet aloqasi yo'q. Tarmoqni tekshiring.")
  return new Error(msg)
}

let unsub: (() => void) | null = null

export const useAuth = create<AuthState>((set, get) => {
  async function loadProfile(session: Session | null) {
    if (!session) {
      set({ status: 'signedOut', email: null, profile: null })
      return
    }
    const sb = (await getSupabase())!
    const email = session.user.email ?? ''
    const { data, error } = await sb.from('profiles').select('first_name,last_name,phone').eq('id', session.user.id).maybeSingle()
    if (error || !data) {
      set({ status: 'needsProfile', email, profile: null })
      return
    }
    set({ status: 'ready', email, profile: { firstName: data.first_name, lastName: data.last_name, phone: data.phone, email } })
  }

  return {
    status: isSupabaseConfigured ? 'loading' : 'unavailable',
    email: null,
    profile: null,

    async init() {
      if (!isSupabaseConfigured || unsub) return
      const sb = (await getSupabase())!
      const { data } = await sb.auth.getSession()
      await loadProfile(data.session)
      const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') set({ status: 'signedOut', email: null, profile: null })
        else if (event === 'SIGNED_IN' && get().status === 'signedOut') void loadProfile(session)
      })
      unsub = () => sub.subscription.unsubscribe()
    },

    async sendCode(email) {
      const sb = await getSupabase()
      if (!sb) throw new Error("Ro'yxatdan o'tish serveri hali ulanmagan.")
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
      if (error) throw explain(error)
    },

    async verifyCode(email, code) {
      const sb = (await getSupabase())!
      const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' })
      if (error) throw explain(error)
      await loadProfile(data.session)
    },

    async saveProfile(p) {
      const sb = (await getSupabase())!
      const { data: u } = await sb.auth.getUser()
      if (!u.user) throw new Error('Sessiya tugagan. Qaytadan kiring.')
      const row = { id: u.user.id, email: u.user.email, first_name: p.firstName.trim(), last_name: p.lastName.trim(), phone: p.phone }
      const { error } = await sb.from('profiles').upsert(row)
      if (error) throw explain(error)
      set({ status: 'ready', profile: { ...p, firstName: row.first_name, lastName: row.last_name, email: u.user.email ?? '' } })
    },

    async signOut() {
      const sb = await getSupabase()
      await sb?.auth.signOut()
      set({ status: 'signedOut', email: null, profile: null })
    },
  }
})
