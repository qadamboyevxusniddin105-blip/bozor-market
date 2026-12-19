-- ─────────────────────────────────────────────────────────────────────────────
-- Bozor Market — Supabase schema
-- Run in the Supabase SQL editor (or `supabase db push`), then run seed.sql.
-- ─────────────────────────────────────────────────────────────────────────────
create extension if not exists pgcrypto;

-- Products ─────────────────────────────────────────────────────────────────────
create table if not exists public.products (
  id          text primary key,
  name        text not null,
  brand       text not null,
  category    text not null check (category in ('drinks','water','juices','dairy','snacks','sweets','bakery','fruits','vegetables','meat','grocery','household')),
  price_uzs   integer not null check (price_uzs >= 0),
  unit        text not null default 'pcs' check (unit in ('pcs','kg')),
  volume      text not null,
  image_url   text,
  description text not null default '',
  stock       numeric(10,1) not null default 0 check (stock >= 0),
  barcode     text not null unique check (barcode ~ '^[0-9]{13}$'),
  pack        jsonb not null,          -- packaging spec used to build the 3D model
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category) where is_active;

-- Orders ───────────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  number              text not null unique,
  status              text not null default 'received' check (status in ('received','pending_payment','confirmed','cancelled')),
  customer            jsonb not null,  -- { fullName, phone, email }
  address             jsonb,           -- { district, street, apartment, comment } or null for pickup
  delivery            text not null check (delivery in ('standard','express','pickup')),
  payment             text not null check (payment in ('cash','card_on_delivery','payme','click')),
  subtotal_uzs        integer not null default 0,
  delivery_fee_uzs    integer not null default 0,
  total_uzs           integer not null default 0,
  payment_provider_ref text,           -- provider transaction id, written by the payment webhook only
  created_at          timestamptz not null default now()
);

create table if not exists public.order_items (
  order_id   uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  name       text not null,
  price_uzs  integer not null,
  qty        numeric(10,1) not null check (qty > 0),
  unit       text not null,
  primary key (order_id, product_id)
);

-- Row level security ───────────────────────────────────────────────────────────
-- Products are publicly readable. Orders are never touched directly by clients:
-- they are created and read only through the SECURITY DEFINER functions below.
alter table public.products    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

-- explicit privileges (Supabase grants broad defaults to anon/authenticated; narrow them)
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
revoke insert, update, delete on public.products from anon, authenticated;
revoke all on public.orders, public.order_items from anon, authenticated;

drop policy if exists "products are readable" on public.products;
create policy "products are readable" on public.products for select to anon, authenticated using (is_active);

-- get_order: read one order by its unguessable UUID (capability link) ──────────
create or replace function public.get_order(p_id uuid)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'status', o.status, 'created_at', o.created_at,
    'customer', o.customer, 'address', o.address, 'delivery', o.delivery, 'payment', o.payment,
    'subtotal_uzs', o.subtotal_uzs, 'delivery_fee_uzs', o.delivery_fee_uzs, 'total_uzs', o.total_uzs,
    'lines', coalesce((select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'name', i.name, 'price_uzs', i.price_uzs, 'qty', i.qty, 'unit', i.unit) order by i.name)
                       from public.order_items i where i.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o where o.id = p_id;
$$;

-- place_order: validates input, re-prices from the database, checks & decrements
-- stock and computes the delivery fee — all in one transaction. Client prices are ignored.
create or replace function public.place_order(
  p_customer jsonb,
  p_address  jsonb,
  p_delivery text,
  p_payment  text,
  p_items    jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_number   text;
  v_status   text := case when p_payment in ('payme','click') then 'pending_payment' else 'received' end;
  v_subtotal numeric := 0;
  v_fee      integer;
  v_line     record;
  v_product  public.products%rowtype;
begin
  if p_delivery not in ('standard','express','pickup') then raise exception 'Invalid delivery method'; end if;
  if p_payment not in ('cash','card_on_delivery','payme','click') then raise exception 'Invalid payment method'; end if;
  if coalesce(length(trim(p_customer->>'fullName')), 0) < 2 then raise exception 'Please enter your full name'; end if;
  if coalesce(p_customer->>'phone', '') !~ '^\+998 [0-9]{2} [0-9]{3} [0-9]{2} [0-9]{2}$' then raise exception 'Please enter a valid Uzbek phone number'; end if;
  if p_delivery <> 'pickup' and (p_address is null or coalesce(length(trim(p_address->>'street')), 0) < 4 or coalesce(p_address->>'district', '') = '') then
    raise exception 'A delivery address is required';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty'; end if;
  if jsonb_array_length(p_items) > 100 then raise exception 'Too many different products in one order'; end if;

  v_number := 'BZ-' || to_char(now() at time zone 'Asia/Tashkent', 'YYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
  insert into public.orders (id, number, status, customer, address, delivery, payment)
  values (v_order_id, v_number, v_status,
          jsonb_build_object('fullName', trim(p_customer->>'fullName'), 'phone', p_customer->>'phone', 'email', coalesce(p_customer->>'email', '')),
          case when p_delivery = 'pickup' then null else p_address end,
          p_delivery, p_payment);

  -- merge duplicate lines; lock rows in a stable order to avoid deadlocks
  for v_line in
    select e->>'product_id' as product_id, sum((e->>'qty')::numeric) as qty
    from jsonb_array_elements(p_items) e
    group by e->>'product_id'
    order by e->>'product_id'
  loop
    select * into v_product from public.products where id = v_line.product_id and is_active for update;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if v_line.qty is null or v_line.qty <= 0 or v_line.qty > 1000
       or (v_product.unit = 'pcs' and v_line.qty <> floor(v_line.qty))
       or (v_product.unit = 'kg' and (v_line.qty * 2) <> floor(v_line.qty * 2)) then
      raise exception 'Invalid quantity for %', v_product.name;
    end if;
    if v_product.stock < v_line.qty then
      raise exception 'Only % % of % left in stock', trim_scale(v_product.stock), case when v_product.unit = 'kg' then 'kg' else 'pcs' end, v_product.name;
    end if;
    update public.products set stock = stock - v_line.qty, updated_at = now() where id = v_product.id;
    insert into public.order_items (order_id, product_id, name, price_uzs, qty, unit)
    values (v_order_id, v_product.id, v_product.name, v_product.price_uzs, v_line.qty, v_product.unit);
    v_subtotal := v_subtotal + v_product.price_uzs * v_line.qty;
  end loop;

  -- keep in sync with src/lib/pricing.ts
  v_fee := case p_delivery
             when 'pickup'  then 0
             when 'express' then 25000
             else case when v_subtotal >= 300000 then 0 else 15000 end
           end;
  update public.orders
     set subtotal_uzs = round(v_subtotal), delivery_fee_uzs = v_fee, total_uzs = round(v_subtotal) + v_fee
   where id = v_order_id;

  return public.get_order(v_order_id);
end;
$$;

revoke all on function public.place_order(jsonb, jsonb, text, text, jsonb) from public;
revoke all on function public.get_order(uuid) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_order(uuid) to anon, authenticated;

-- ── Shopper accounts ────────────────────────────────────────────────────────
-- Sign-in is Supabase Auth e-mail OTP (6-digit code). The profile is filled in right after the first sign-in.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  first_name text not null check (char_length(trim(first_name)) between 2 and 60),
  last_name  text not null check (char_length(trim(last_name)) between 2 and 60),
  phone      text not null check (phone ~ '^\+998 \d{2} \d{3} \d{2} \d{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- explicit privileges, so this works whether or not the project grants API access to new tables automatically
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;

drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "own profile: insert" on public.profiles;
create policy "own profile: insert" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "own profile: update" on public.profiles;
create policy "own profile: update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.touch_profile() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_profile();
