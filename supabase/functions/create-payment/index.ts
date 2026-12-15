// Supabase Edge Function: create-payment
// Builds a hosted-checkout URL for Payme or Click for an order in `pending_payment`.
// Merchant credentials live only here (Edge Function secrets), never in the browser.
//
//   supabase secrets set PAYME_MERCHANT_ID=...            # Payme Business
//   supabase secrets set CLICK_SERVICE_ID=... CLICK_MERCHANT_ID=...
//   supabase functions deploy create-payment
//
// Verify the URL formats below against the providers' current merchant documentation
// before going live — they are provider-controlled and can change.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  let body: { order_id?: string; provider?: string; return_url?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }
  const { order_id, provider, return_url } = body
  if (!order_id || (provider !== 'payme' && provider !== 'click')) return json({ error: 'order_id and provider are required' }, 400)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: order, error } = await sb.from('orders').select('id, status, payment, total_uzs').eq('id', order_id).single()
  if (error || !order) return json({ error: 'Order not found' }, 404)
  if (order.status !== 'pending_payment' || order.payment !== provider) return json({ error: 'Order is not awaiting this payment' }, 409)

  // Only allow redirects back to our own site
  const allowedOrigin = Deno.env.get('SITE_URL')
  const back = return_url && allowedOrigin && return_url.startsWith(allowedOrigin) ? return_url : allowedOrigin ?? ''

  if (provider === 'payme') {
    const merchant = Deno.env.get('PAYME_MERCHANT_ID')
    if (!merchant) return json({ error: 'Payme is not configured' }, 501)
    const amountTiyin = order.total_uzs * 100 // Payme amounts are in tiyin
    const params = `m=${merchant};ac.order_id=${order.id};a=${amountTiyin}${back ? `;c=${back}` : ''}`
    return json({ redirect_url: `https://checkout.paycom.uz/${btoa(params)}` })
  }

  const serviceId = Deno.env.get('CLICK_SERVICE_ID')
  const merchantId = Deno.env.get('CLICK_MERCHANT_ID')
  if (!serviceId || !merchantId) return json({ error: 'Click is not configured' }, 501)
  const url = new URL('https://my.click.uz/services/pay')
  url.searchParams.set('service_id', serviceId)
  url.searchParams.set('merchant_id', merchantId)
  url.searchParams.set('amount', String(order.total_uzs))
  url.searchParams.set('transaction_param', order.id)
  if (back) url.searchParams.set('return_url', back)
  return json({ redirect_url: url.toString() })
})
