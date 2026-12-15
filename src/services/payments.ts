import type { Order, PaymentMethod } from '../types.ts'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase.ts'

/**
 * Online payment architecture (Payme / Click).
 *
 *  browser ──place_order RPC──▶ Supabase (order: pending_payment)
 *  browser ──invoke create-payment──▶ Edge Function (holds merchant keys, signs request)
 *          ◀── redirect_url ── provider hosted checkout
 *  provider ──merchant API callback──▶ payment-webhook Edge Function ──▶ order: confirmed
 *
 * Merchant credentials never reach the browser. This client never marks an order as paid:
 * only the provider callback, verified server-side, can do that.
 */

export type OnlineProvider = Extract<PaymentMethod, 'payme' | 'click'>

export interface OnlinePaymentStatus {
  available: boolean
  reason: string | null
}

export function onlinePaymentStatus(): OnlinePaymentStatus {
  if (!isSupabaseConfigured)
    return { available: false, reason: 'Online payments need the Supabase backend, which is not connected in this deployment.' }
  if (import.meta.env.VITE_ONLINE_PAYMENTS !== 'enabled')
    return { available: false, reason: 'Payme / Click merchant accounts are not connected yet. Pay with cash or card on delivery.' }
  return { available: true, reason: null }
}

export async function startOnlinePayment(order: Order, provider: OnlineProvider): Promise<string> {
  const status = onlinePaymentStatus()
  if (!status.available) throw new Error(status.reason ?? 'Online payments unavailable')
  const sb = await getSupabase()
  const { data, error } = await sb!.functions.invoke<{ redirect_url: string }>('create-payment', {
    body: { order_id: order.id, provider, return_url: `${location.origin}/order/${order.id}` },
  })
  if (error || !data?.redirect_url) throw new Error(error?.message ?? 'Payment provider did not return a checkout URL')
  return data.redirect_url
}
