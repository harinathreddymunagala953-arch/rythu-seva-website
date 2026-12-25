-- Procurement inspection and purchase confirmation workflow.
alter table public.procurement_requests
  add column if not exists moisture_percent numeric(5,2) check (moisture_percent is null or moisture_percent between 0 and 100),
  add column if not exists quality_grade text,
  add column if not exists inspected_at timestamptz,
  add column if not exists payment_status text not null default 'not_due'
    check (payment_status in ('not_due','pending','paid')),
  add column if not exists payment_reference text;

create or replace function public.admin_record_procurement_inspection(
  p_request_id uuid,
  p_final_weight numeric,
  p_moisture_percent numeric,
  p_quality_grade text,
  p_inspection_notes text
) returns public.procurement_requests
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.procurement_requests;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_final_weight is null or p_final_weight <= 0 then raise exception 'Enter a valid inspected weight'; end if;
  if p_moisture_percent is not null and (p_moisture_percent < 0 or p_moisture_percent > 100) then
    raise exception 'Moisture must be between 0 and 100';
  end if;
  update public.procurement_requests
  set final_weight = p_final_weight,
      moisture_percent = p_moisture_percent,
      quality_grade = nullif(trim(p_quality_grade),''),
      inspection_notes = nullif(trim(p_inspection_notes),''),
      inspected_at = now(),
      updated_at = now()
  where id = p_request_id and status = 'approved'
  returning * into v_row;
  if not found then raise exception 'Request not found or not approved for inspection'; end if;
  return v_row;
end;
$$;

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
  set final_weight = p_final_weight,
      final_rate = p_final_rate,
      status = 'purchased',
      payment_status = 'pending',
      updated_at = now()
  where id = p_request_id and status = 'approved'
  returning * into v_req;
  if not found then raise exception 'Request must be approved and not already purchased'; end if;
  insert into public.inventory_batches
    (procurement_id,crop,quantity_available,unit,purchase_rate,storage_location)
  values
    (v_req.id,v_req.crop,p_final_weight,v_req.unit,p_final_rate,nullif(trim(p_storage_location),''))
  returning * into v_batch;
  return v_batch;
end;
$$;

revoke all on function public.admin_record_procurement_inspection(uuid,numeric,numeric,text,text) from public, anon;
revoke all on function public.admin_confirm_procurement_purchase(uuid,numeric,numeric,text) from public, anon;
grant execute on function public.admin_record_procurement_inspection(uuid,numeric,numeric,text,text) to authenticated;
grant execute on function public.admin_confirm_procurement_purchase(uuid,numeric,numeric,text) to authenticated;
