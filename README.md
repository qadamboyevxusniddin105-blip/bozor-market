# Bozor Market — 3D supermarket

<img src="public/xusniddin-logo.png" alt="Xusniddin logo" width="28" align="absmiddle" /> **Xusniddin tomonidan yaratilgan** (created by Xusniddin)

A walk-through 3D grocery store. Customers enter at the front door, walk the aisles in first person, pick products off the shelves, fill a cart and place a delivery order — priced in Uzbek so'm.

![Bozor Market](public/hero.jpg)

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build → dist/
```

Runs with **no backend**: the bundled catalog (136 products) is used and orders are saved in the browser. Add Supabase (below) for a real catalog, stock and orders.

## What's inside

| Area | Details |
| --- | --- |
| **Store** | 40 × 32 m hall: 7 double-sided gondolas with end caps, back-wall glass-door fridges (dairy and chilled drinks), deli counter, bakery wall + tandir-non tables, angled produce tables + vegetable wall, promo pallets, 6 checkout lanes with impulse racks, customer service desk, shopping carts, glazed entrance with street outside |
| **Products** | ~25 k (Low) to ~56 k (High) individual items, generated from a planogram: each product gets facings, stacking and depth rows that fit its shelf. Packaging (cans, PET and glass bottles, cartons, chip bags, jars, tubs, trays, loaves, produce…) is built procedurally; labels, price tags and signs are drawn on canvas |
| **Rendering** | One instanced mesh per product per 7 m cell (frustum + distance culling), fixtures merged into one draw call per material, one atlas for every price tag, PBR materials with reflections from a light-former environment, shadow-mapped key light. *High* adds N8AO ambient occlusion, bloom, SMAA and vignette |
| **Navigation** | WASD / arrows, Shift to run, pointer-lock mouse look (falls back to drag-to-look), circle-vs-box collision, head bob, live minimap (click to walk there). Mobile: joystick + swipe to look + tap to pick |
| **Interaction** | Crosshair (or cursor) hover highlights the exact item and shows name + price. Click → details panel (packshot, price, stock, barcode, description, quantity, Add to cart). **E** quick-adds, **C** opens the cart. Search and category chips fly you to the shelf and highlight the facing |
| **Cart** | Zustand + `persist` (survives refresh). Quantities clamp to stock; weighed goods step by 0.5 kg. Drawer in the store and a full cart page |
| **Shopping cart** | You push a wire cart in first person. It turns with you, rolls with a little lag and stops you at shelves. Everything you add flies off the shelf into it (up to 60 items shown) |
| **Kassa** | 6 checkout lanes, each with a seated cashier (Dilnoza, Jasur, Madina, Sardor, Nilufar, Bekzod) who looks at you when you queue. Roll into a lane, press **Pay**: the cart is unloaded onto the belt, the cashier scans, then the checkout page opens |
| **Receipt** | After the order, a thermal-style receipt feeds out of the printer — stamped **DEMO** at the top (not a fiscal receipt), with the till and cashier, items, totals and payment |
| **Checkout** | Contact, Tashkent district + address, courier / express / pickup, cash / card on delivery, Payme / Click. Live validation, server-side re-pricing when Supabase is connected, order confirmation page |

### Controls

| Desktop | Mobile |
| --- | --- |
| `W A S D` walk, `Shift` faster | Left joystick |
| Mouse look (click the store to lock, `Esc` to release) or drag | Drag anywhere |
| Click a product — details | Tap a product |
| `E` add the product you're looking at | **Add** button |
| `C` cart · `Esc` close panels | Cart button |
| In a checkout lane: `Space` or **Pay** — unload the cart | **Pay** button |

Graphics quality (Low / Medium / High) is in the ⓘ panel and is chosen automatically on first visit (Low on touch devices).

## Supabase

1. Create a project, open the SQL editor and run `supabase/schema.sql`, then `supabase/seed.sql`
   (regenerate it from the catalog with `npm run seed:sql`).
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Then products load from the `products` table (falling back to the bundled catalog if the request fails) and orders go through `place_order`, which:

- ignores client prices and re-prices every line from the database,
- merges duplicate lines, validates quantities (whole pieces, 0.5 kg steps), name, phone and address,
- locks product rows, checks and decrements stock in one transaction,
- computes the delivery fee server-side (keep it in sync with `src/lib/pricing.ts`).

RLS: products are public read-only; `orders` / `order_items` have no client access at all — they are only reachable through `place_order` and `get_order` (lookup by the order's unguessable UUID).

The schema was executed against PostgreSQL 16 during development: happy path, re-pricing, stock decrement, free-delivery threshold, every validation error and the permission rules were checked.

### Accounts (sign-up with an e-mail code)

`/auth` signs shoppers up without a password: they enter their e-mail (Gmail or any other), Supabase Auth mails a one-time code, they type it in, then add first name, last name and phone (`profiles` table, RLS: each user reads and writes only their own row). The store and checkout require an account when Supabase is configured; checkout is prefilled from the profile. Without Supabase the page says sign-up isn't connected and the store stays open to guests.

To turn it on:

1. Run `supabase/schema.sql` (it creates `profiles` and its policies).
2. **Authentication → Providers → Email**: enabled. **Authentication → Email Templates → Magic Link**: put the code in the mail, e.g. `<h2>Bozor Market</h2><p>Tasdiqlash kodingiz: <b>{{ .Token }}</b></p>` — without `{{ .Token }}` Supabase sends a link instead of a code.
3. **Authentication → SMTP Settings**: add your own SMTP (Resend, Brevo, Gmail with an app password…). Supabase's built-in mailer only delivers to the project's team members and a few messages an hour, so real shoppers would not receive codes.
4. GitHub → repo **Settings → Secrets and variables → Actions**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings → API). The next deploy picks them up.

### Online payments (Payme / Click)

```
browser ── place_order ──▶ Postgres (order = pending_payment)
browser ── create-payment ──▶ Edge Function (merchant keys) ──▶ hosted checkout URL
provider ── merchant callbacks ──▶ payment-webhook ──▶ order = confirmed
```

- `supabase/functions/create-payment` builds the Payme / Click checkout URL server-side.
- `supabase/functions/payment-webhook` is a **deliberate 501 stub** that documents the Payme JSON-RPC and Click Prepare/Complete methods it must implement.
- The browser never marks anything as paid. Online options stay **disabled** in the UI until `VITE_ONLINE_PAYMENTS=enabled` is set, which you should only do after the webhook is implemented and tested in the providers' sandbox.

## Project structure

```
src/
  data/catalog.ts          products (UZS prices, EAN-13 barcodes, packaging specs), categories, store info
  three/layout.ts          procedural store: fixtures, planograms, colliders, pick boxes, anchors, ray picking
  three/geometries.ts      unit-size packaging geometries with label/body material slots
  three/materials.ts       product label textures, floor/wood/pegboard textures, signs, price-tag atlas
  lib/packArt.ts           2D packaging artwork shared by 3D labels and UI packshots
  lib/packshot.ts          product images rendered from the packaging spec
  components/scene/*       R3F scene: building, fixtures, products, tags, signs, carts, player, effects
  components/hud/*         in-store UI: top bar, search, categories, product panel, cart drawer, minimap…
  pages/*                  main menu, store, cart, checkout, order confirmation
  services/*               products, orders, payments (Supabase or local)
  store/*                  Zustand stores (catalog, cart, UI)
supabase/                  schema, seed, edge functions
```

## Limitations

- **Product images are rendered, not photographed.** No licensed product photos are bundled, so each product gets a packshot drawn from its packaging spec. Set `image_url` in the database to use real photos in the UI (the 3D labels stay procedural).
- **Brand packaging is "inspired by" only**: brand colours and names, no logos or trademarked artwork.
- **Online payment is architecture only** (see above) — it can't be completed without merchant accounts.
- **Without Supabase, orders stay in the browser** and the UI says so on the checkout and confirmation pages.
- Performance was profiled only with software WebGL (no GPU in the build environment): memory is stable, but real frame rates on phones should be checked on devices. Use *Low* quality on older phones.
