-- Rythu Seva initial Supabase schema
-- Run this in Supabase SQL Editor after creating the project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  village text,
  preferred_language text not null default 'te' check (preferred_language in ('te','en')),
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.crop_listings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references auth.users(id) on delete cascade,
  crop text not null check (crop in ('Paddy','Bengal gram','Jowar','Maize')),
  variety text,
  quantity numeric(12,2) not null check (quantity > 0),
  unit text not null default 'Quintal',
  expected_price numeric(12,2) check (expected_price is null or expected_price > 0),
  village text not null,
  mandal text not null check (mandal in ('Srivella','Allagadda')),
  notes text,
  status text not null default 'pending' check (status in ('pending','approved','sold','closed','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.buyer_offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.crop_listings(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  offer_price numeric(12,2) not null check (offer_price > 0),
  quantity numeric(12,2) not null check (quantity > 0),
  message text,
  status text not null default 'submitted' check (status in ('submitted','accepted','rejected','withdrawn')),
  created_at timestamptz not null default now()
);

create table if not exists public.harvester_machines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null,
  machine_name text not null,
  crops text[] not null default '{}',
  village text not null,
  mandal text not null check (mandal in ('Srivella','Allagadda')),
  rate_per_acre numeric(12,2) check (rate_per_acre is null or rate_per_acre > 0),
  contact_phone text,
  status text not null default 'pending' check (status in ('pending','active','inactive','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.harvester_bookings (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references public.harvester_machines(id),
  farmer_id uuid not null references auth.users(id) on delete cascade,
  crop text not null,
  acres numeric(10,2) not null check (acres > 0),
  village text not null,
  requested_date date,
  notes text,
  status text not null default 'requested' check (status in ('requested','confirmed','completed','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.procurement_requests (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references auth.users(id) on delete cascade,
  crop text not null check (crop in ('Paddy','Bengal gram','Jowar','Maize')),
  quantity numeric(12,2) not null check (quantity > 0),
  unit text not null default 'Quintal',
  village text not null,
  mandal text not null check (mandal in ('Srivella','Allagadda')),
  expected_price numeric(12,2),
  notes text,
  inspection_notes text,
  final_weight numeric(12,2),
  final_rate numeric(12,2),
  status text not null default 'submitted' check (status in ('submitted','inspection_scheduled','approved','purchased','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_batches (
  id uuid primary key default gen_random_uuid(),
  procurement_id uuid not null unique references public.procurement_requests(id),
  crop text not null,
  quantity_available numeric(12,2) not null check (quantity_available >= 0),
  unit text not null default 'Quintal',
  purchase_rate numeric(12,2) not null check (purchase_rate > 0),
  storage_location text,
  created_at timestamptz not null default now()
);

create table if not exists public.resale_orders (
  id uuid primary key default gen_random_uuid(),
  inventory_id uuid not null references public.inventory_batches(id),
  customer_id uuid not null references auth.users(id) on delete cascade,
  quantity numeric(12,2) not null check (quantity > 0),
  sale_rate numeric(12,2) not null check (sale_rate > 0),
  status text not null default 'requested' check (status in ('requested','confirmed','fulfilled','cancelled')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

alter table public.profiles enable row level security;
alter table public.crop_listings enable row level security;
alter table public.buyer_offers enable row level security;
alter table public.harvester_machines enable row level security;
alter table public.harvester_bookings enable row level security;
alter table public.procurement_requests enable row level security;
alter table public.inventory_batches enable row level security;
alter table public.resale_orders enable row level security;

create policy "profiles read own or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');
create policy "profiles insert own customer" on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'customer');

create policy "approved listings public read" on public.crop_listings for select to anon, authenticated using (status = 'approved' or farmer_id = auth.uid() or public.is_admin());
create policy "farmers create listings" on public.crop_listings for insert to authenticated with check (farmer_id = auth.uid() and status = 'pending');
create policy "farmers update own pending listings" on public.crop_listings for update to authenticated using (farmer_id = auth.uid() and status = 'pending') with check (farmer_id = auth.uid() and status = 'pending');
create policy "admin manage listings" on public.crop_listings for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "buyers read own offers or admin" on public.buyer_offers for select to authenticated using (buyer_id = auth.uid() or public.is_admin() or exists (select 1 from public.crop_listings l where l.id = listing_id and l.farmer_id = auth.uid()));
create policy "buyers submit offers" on public.buyer_offers for insert to authenticated with check (buyer_id = auth.uid() and status = 'submitted');
create policy "admin manage offers" on public.buyer_offers for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "active machines public read" on public.harvester_machines for select to anon, authenticated using (status = 'active' or owner_id = auth.uid() or public.is_admin());
create policy "owners register machine" on public.harvester_machines for insert to authenticated with check (owner_id = auth.uid() and status = 'pending');
create policy "admin manage machines" on public.harvester_machines for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "booking parties read" on public.harvester_bookings for select to authenticated using (farmer_id = auth.uid() or public.is_admin() or exists (select 1 from public.harvester_machines m where m.id = machine_id and m.owner_id = auth.uid()));
create policy "farmers request booking" on public.harvester_bookings for insert to authenticated with check (farmer_id = auth.uid() and status = 'requested');
create policy "admin manage bookings" on public.harvester_bookings for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "farmers read own procurement" on public.procurement_requests for select to authenticated using (farmer_id = auth.uid() or public.is_admin());
create policy "farmers submit procurement" on public.procurement_requests for insert to authenticated with check (farmer_id = auth.uid() and status = 'submitted');
create policy "admin manage procurement" on public.procurement_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "inventory visible to authenticated" on public.inventory_batches for select to authenticated using (true);
create policy "admin manage inventory" on public.inventory_batches for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "customers read own resale" on public.resale_orders for select to authenticated using (customer_id = auth.uid() or public.is_admin());
create policy "customers request resale" on public.resale_orders for insert to authenticated with check (customer_id = auth.uid() and status = 'requested');
create policy "admin manage resale" on public.resale_orders for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.crop_listings, public.harvester_machines to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.crop_listings to authenticated;
grant select, insert on public.buyer_offers to authenticated;
grant select, insert on public.harvester_machines to authenticated;
grant select, insert on public.harvester_bookings to authenticated;
grant select, insert on public.procurement_requests to authenticated;
grant select on public.inventory_batches to authenticated;
grant select, insert on public.resale_orders to authenticated;
