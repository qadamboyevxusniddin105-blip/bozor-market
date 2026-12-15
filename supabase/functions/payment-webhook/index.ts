// Supabase Edge Function: payment-webhook  — NOT IMPLEMENTED (intentionally)
//
// This is the only component allowed to mark an order as paid. It must implement the
// provider's merchant API and verify every request before touching the database:
//
//  Payme (JSON-RPC 2.0, Basic auth with the merchant key):
//    CheckPerformTransaction → order exists, status = pending_payment, amount matches (tiyin)
//    CreateTransaction       → store provider transaction id in orders.payment_provider_ref
//    PerformTransaction      → set orders.status = 'confirmed'
//    CancelTransaction       → set orders.status = 'cancelled', restore stock
//    CheckTransaction / GetStatement
//
//  Click (Prepare / Complete with MD5 sign_string verification using the secret key):
//    Prepare  → validate order & amount
//    Complete → set status 'confirmed' (or 'cancelled' on error < 0)
//
// It is left unimplemented because it can only be built and tested with real merchant
// credentials and the providers' sandbox. Until then the app keeps online payment
// disabled (VITE_ONLINE_PAYMENTS is not "enabled") and offers cash / card on delivery.
Deno.serve(() =>
  new Response(JSON.stringify({ error: 'Payment webhook not implemented' }), {
    status: 501,
    headers: { 'Content-Type': 'application/json' },
  }),
)
