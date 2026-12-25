-- Secure farmer payment tracking and enforce inspection before purchase.
create or replace function public.admin_confirm_procurement_purchase(
  p_request_id uuid,
  p_final_weight numeric,
  p_final_rate numeric,
  p_storage_location text
) returns public.inventory_batches
language plpgsql
security definer
set search_path = public
as $$
declare v_req public.procurement_requests; v_batch public.inventory_batches;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_final_weight is null or p_final_weight <= 0 then raise exception 'Enter a valid final weight'; end if;
  if p_final_rate is null or p_final_rate <= 0 then raise exception 'Enter a valid agreed purchase rate'; end if;
  update public.procurement_requests
  set final_weight = p_final_weight, final_rate = p_final_rate,
      status = 'purchased', payment_status = 'pending', updated_at = now()
  where id = p_request_id and status = 'approved' and inspected_at is not null;
  if not found then raise exception 'Request must be approved and inspected before purchase'; end if;
  select * into v_req from public.procurement_requests where id = p_request_id;
  insert into public.inventory_batches
    (procurement_id,crop,quantity_available,unit,purchase_rate,storage_location)
  values
    (v_req.id,v_req.crop,p_final_weight,v_req.unit,p_final_rate,nullif(trim(p_storage_location),''))
  returning * into v_batch;
  return v_batch;
end;
$$;

create or replace function public.admin_mark_procurement_paid(
  p_request_id uuid, p_payment_reference text
) returns public.procurement_requests
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.procurement_requests;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if nullif(trim(p_payment_reference),'') is null then
    raise exception 'Enter a UPI/bank transaction reference or cash receipt number';
  end if;
  update public.procurement_requests
  set payment_status = 'paid', payment_reference = trim(p_payment_reference), updated_at = now()
  where id = p_request_id and status = 'purchased' and payment_status = 'pending'
  returning * into v_row;
  if not found then raise exception 'Only a purchased request with pending payment can be marked paid'; end if;
  return v_row;
end;
$$;

revoke all on function public.admin_confirm_procurement_purchase(uuid,numeric,numeric,text) from public, anon;
revoke all on function public.admin_mark_procurement_paid(uuid,text) from public, anon;
grant execute on function public.admin_confirm_procurement_purchase(uuid,numeric,numeric,text) to authenticated;
grant execute on function public.admin_mark_procurement_paid(uuid,text) to authenticated;
