-- Public-pilot guardrails: prevent offers on unapproved/self-owned listings,
-- prevent bookings against unapproved/self-owned machines, and enforce resale transitions.

drop policy if exists "buyers submit offers" on public.buyer_offers;
create policy "buyers submit offers on approved listings"
on public.buyer_offers
for insert
to authenticated
with check (
  buyer_id = auth.uid()
  and status = 'submitted'
  and exists (
    select 1
    from public.crop_listings l
    where l.id = listing_id
      and l.status = 'approved'
      and l.farmer_id <> auth.uid()
  )
);

drop policy if exists "farmers request booking" on public.harvester_bookings;
create policy "farmers request active machine bookings"
on public.harvester_bookings
for insert
to authenticated
with check (
  farmer_id = auth.uid()
  and status = 'requested'
  and exists (
    select 1
    from public.harvester_machines m
    where m.id = machine_id
      and m.status = 'active'
      and m.owner_id <> auth.uid()
  )
);

create or replace function public.admin_update_resale_order_status(p_order_id uuid, p_status text)
returns public.resale_orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.resale_orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.';
  end if;
  if p_status is null or p_status not in ('confirmed', 'fulfilled', 'cancelled') then
    raise exception 'Invalid resale order status.';
  end if;

  select * into v_order
  from public.resale_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Resale order not found.';
  end if;

  if v_order.status = 'requested' and p_status not in ('confirmed', 'cancelled') then
    raise exception 'A requested order can only be confirmed or cancelled.';
  elsif v_order.status = 'confirmed' and p_status not in ('fulfilled', 'cancelled') then
    raise exception 'A confirmed order can only be fulfilled or cancelled.';
  else
    if v_order.status not in ('requested', 'confirmed') then
      raise exception 'This order is already closed.';
    end if;
  end if;

  if p_status = 'cancelled' then
    update public.inventory_batches
    set quantity_available = quantity_available + v_order.quantity
    where id = v_order.inventory_id;
  end if;

  update public.resale_orders
  set status = p_status
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.admin_update_resale_order_status(uuid,text) from public, anon;
grant execute on function public.admin_update_resale_order_status(uuid,text) to authenticated;
