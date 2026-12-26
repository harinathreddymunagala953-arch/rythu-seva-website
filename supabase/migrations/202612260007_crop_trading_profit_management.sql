-- Private admin crop trading ledger for Rythu Seva.
-- Supports buyer-first procurement and buy/store/sell lots.
create table if not exists public.crop_trade_lots (
  id uuid primary key default gen_random_uuid(),
  buying_mode text not null check (buying_mode in ('buyer_first','stock_and_sell')),
  crop text not null check (crop in ('Paddy','Bengal gram','Jowar','Maize')),
  quantity numeric(12,2) not null check (quantity > 0),
  quantity_sold numeric(12,2) not null default 0 check (quantity_sold >= 0 and quantity_sold <= quantity),
  remaining_quantity numeric(12,2) generated always as (quantity - quantity_sold) stored,
  farmer_name text not null,
  farmer_phone text,
  buyer_name text,
  buyer_phone text,
  buyer_confirmed boolean not null default false,
  purchase_rate numeric(12,2) not null check (purchase_rate > 0),
  expected_sale_rate numeric(12,2) not null check (expected_sale_rate > 0),
  sale_value_total numeric(14,2) not null default 0 check (sale_value_total >= 0),
  transport_cost numeric(12,2) not null default 0 check (transport_cost >= 0),
  loading_cost numeric(12,2) not null default 0 check (loading_cost >= 0),
  storage_cost numeric(12,2) not null default 0 check (storage_cost >= 0),
  other_cost numeric(12,2) not null default 0 check (other_cost >= 0),
  total_expenses numeric(12,2) generated always as (transport_cost + loading_cost + storage_cost + other_cost) stored,
  expected_profit numeric(14,2) generated always as ((quantity * (expected_sale_rate - purchase_rate)) - (transport_cost + loading_cost + storage_cost + other_cost)) stored,
  actual_profit numeric(14,2) generated always as (
    sale_value_total - (purchase_rate * quantity_sold) -
    ((transport_cost + loading_cost + storage_cost + other_cost) * quantity_sold / quantity)
  ) stored,
  purchase_date date not null default current_date,
  storage_location text,
  status text not null default 'purchased' check (status in ('purchased','partially_sold','sold')),
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint buyer_first_requires_confirmed_buyer check (
    buying_mode <> 'buyer_first' or
    (buyer_confirmed = true and nullif(trim(buyer_name),'') is not null)
  )
);

create table if not exists public.crop_trade_sales (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null references public.crop_trade_lots(id) on delete cascade,
  quantity numeric(12,2) not null check (quantity > 0),
  sale_rate numeric(12,2) not null check (sale_rate > 0),
  sale_amount numeric(14,2) generated always as (quantity * sale_rate) stored,
  buyer_name text,
  sale_date date not null default current_date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.crop_trade_lots enable row level security;
alter table public.crop_trade_sales enable row level security;

drop policy if exists "admin manage crop trade lots" on public.crop_trade_lots;
create policy "admin manage crop trade lots" on public.crop_trade_lots
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin read crop trade sales" on public.crop_trade_sales;
create policy "admin read crop trade sales" on public.crop_trade_sales
for select to authenticated using (public.is_admin());

grant select, insert, update on public.crop_trade_lots to authenticated;
grant select on public.crop_trade_sales to authenticated;

create or replace function public.admin_record_crop_trade_sale(
  p_trade_id uuid,
  p_quantity numeric,
  p_sale_rate numeric,
  p_buyer_name text default null,
  p_sale_date date default current_date
) returns public.crop_trade_sales
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lot public.crop_trade_lots%rowtype;
  v_sale public.crop_trade_sales%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a valid sale quantity.'; end if;
  if p_sale_rate is null or p_sale_rate <= 0 then raise exception 'Enter a valid selling rate.'; end if;

  select * into v_lot from public.crop_trade_lots where id = p_trade_id for update;
  if not found then raise exception 'Crop purchase record not found.'; end if;
  if p_quantity > v_lot.remaining_quantity then raise exception 'Sale quantity exceeds remaining stock.'; end if;

  insert into public.crop_trade_sales(trade_id,quantity,sale_rate,buyer_name,sale_date,created_by)
  values(p_trade_id,p_quantity,p_sale_rate,nullif(trim(p_buyer_name),''),coalesce(p_sale_date,current_date),auth.uid())
  returning * into v_sale;

  update public.crop_trade_lots
  set quantity_sold = quantity_sold + p_quantity,
      sale_value_total = sale_value_total + (p_quantity * p_sale_rate),
      status = case when quantity_sold + p_quantity >= quantity then 'sold' else 'partially_sold' end,
      updated_at = now()
  where id = p_trade_id;

  return v_sale;
end;
$$;

revoke all on function public.admin_record_crop_trade_sale(uuid,numeric,numeric,text,date) from public, anon;
grant execute on function public.admin_record_crop_trade_sale(uuid,numeric,numeric,text,date) to authenticated;
