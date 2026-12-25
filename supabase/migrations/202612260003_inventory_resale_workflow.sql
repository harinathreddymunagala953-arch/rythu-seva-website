-- Enable staff-priced resale of procured inventory with stock-safe customer orders.
alter table public.inventory_batches
  add column if not exists sale_rate numeric(12,2) check (sale_rate is null or sale_rate > 0),
  add column if not exists sale_enabled boolean not null default false;

grant update on public.inventory_batches to authenticated;
revoke insert on public.resale_orders from authenticated;
grant select on public.resale_orders to authenticated;

create or replace function public.customer_request_resale(p_inventory_id uuid, p_quantity numeric)
returns public.resale_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_stock public.inventory_batches%rowtype;
  v_order public.resale_orders%rowtype;
begin
  if v_user is null then raise exception 'Please sign in before placing a resale request.'; end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a valid quantity.'; end if;

  select * into v_stock
  from public.inventory_batches
  where id = p_inventory_id
  for update;

  if not found then raise exception 'Inventory batch not found.'; end if;
  if not v_stock.sale_enabled or v_stock.sale_rate is null then raise exception 'This crop is not currently available for sale.'; end if;
  if p_quantity > v_stock.quantity_available then raise exception 'Requested quantity exceeds available stock.'; end if;

  update public.inventory_batches
  set quantity_available = quantity_available - p_quantity
  where id = p_inventory_id;

  insert into public.resale_orders(inventory_id,customer_id,quantity,sale_rate,status)
  values(p_inventory_id,v_user,p_quantity,v_stock.sale_rate,'requested')
  returning * into v_order;

  return v_order;
end;
$$;

create or replace function public.admin_update_resale_order_status(p_order_id uuid, p_status text)
returns public.resale_orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.resale_orders%rowtype;
begin
  if not public.is_admin() then raise exception 'Administrator access required.'; end if;
  if p_status not in ('confirmed','fulfilled','cancelled') then raise exception 'Invalid resale order status.'; end if;

  select * into v_order from public.resale_orders where id = p_order_id for update;
  if not found then raise exception 'Resale order not found.'; end if;
  if v_order.status in ('fulfilled','cancelled') then raise exception 'This order is already closed.'; end if;

  if p_status = 'cancelled' then
    update public.inventory_batches
    set quantity_available = quantity_available + v_order.quantity
    where id = v_order.inventory_id;
  end if;

  update public.resale_orders set status = p_status where id = p_order_id
  returning * into v_order;
  return v_order;
end;
$$;

revoke all on function public.customer_request_resale(uuid,numeric) from public, anon;
grant execute on function public.customer_request_resale(uuid,numeric) to authenticated;
revoke all on function public.admin_update_resale_order_status(uuid,text) from public, anon;
grant execute on function public.admin_update_resale_order_status(uuid,text) to authenticated;
