-- UPI QR payment collection for accepted crop offers and confirmed harvester bookings.
create table if not exists public.payment_records (
  id uuid primary key default gen_random_uuid(),
  payment_type text not null check (payment_type in ('crop_purchase','harvester_booking')),
  reference_id uuid not null,
  payer_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  upi_id text not null default '9640621373@ybl',
  utr text not null,
  status text not null default 'pending_verification'
    check (status in ('pending_verification','paid','rejected')),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid references auth.users(id),
  unique(payment_type, reference_id, payer_id)
);

alter table public.payment_records enable row level security;
drop policy if exists "payer or admin read payment records" on public.payment_records;
create policy "payer or admin read payment records"
on public.payment_records for select to authenticated
using (payer_id = auth.uid() or public.is_admin());
grant select on public.payment_records to authenticated;
revoke insert, update, delete on public.payment_records from anon, authenticated;

create unique index if not exists payment_records_utr_unique on public.payment_records (upper(utr));

create or replace function public.submit_upi_payment(
  p_payment_type text,
  p_reference_id uuid,
  p_utr text
) returns public.payment_records
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_amount numeric(12,2);
  v_row public.payment_records%rowtype;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if nullif(trim(p_utr),'') is null or length(trim(p_utr)) < 6 then
    raise exception 'Enter a valid UPI transaction reference / UTR.';
  end if;

  if p_payment_type = 'crop_purchase' then
    select o.offer_price * o.quantity into v_amount
    from public.buyer_offers o
    where o.id = p_reference_id and o.buyer_id = v_user and o.status = 'accepted';
  elsif p_payment_type = 'harvester_booking' then
    select m.rate_per_acre * b.acres into v_amount
    from public.harvester_bookings b
    join public.harvester_machines m on m.id = b.machine_id
    where b.id = p_reference_id and b.farmer_id = v_user and b.status = 'confirmed';
  else
    raise exception 'Unsupported payment type.';
  end if;

  if v_amount is null or v_amount <= 0 then
    raise exception 'Payment is available only for an accepted crop offer or confirmed booking with a valid amount.';
  end if;

  if exists (select 1 from public.payment_records where payment_type = p_payment_type and reference_id = p_reference_id and payer_id = v_user and status = 'paid') then
    raise exception 'This payment has already been verified as paid.';
  end if;

  insert into public.payment_records(payment_type,reference_id,payer_id,amount,utr,status)
  values(p_payment_type,p_reference_id,v_user,v_amount,trim(p_utr),'pending_verification')
  on conflict(payment_type,reference_id,payer_id) do update
    set utr = excluded.utr,
        amount = excluded.amount,
        status = 'pending_verification',
        verified_at = null,
        verified_by = null
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.admin_review_upi_payment(
  p_payment_id uuid,
  p_status text
) returns public.payment_records
language plpgsql security definer set search_path = public
as $$
declare v_row public.payment_records%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  if p_status not in ('paid','rejected') then raise exception 'Choose paid or rejected.'; end if;
  update public.payment_records
  set status = p_status,
      verified_at = now(),
      verified_by = auth.uid()
  where id = p_payment_id and status = 'pending_verification'
  returning * into v_row;
  if not found then raise exception 'Payment not found or already reviewed.'; end if;
  return v_row;
end;
$$;

revoke all on function public.submit_upi_payment(text,uuid,text) from public, anon;
grant execute on function public.submit_upi_payment(text,uuid,text) to authenticated;
revoke all on function public.admin_review_upi_payment(uuid,text) from public, anon;
grant execute on function public.admin_review_upi_payment(uuid,text) to authenticated;
