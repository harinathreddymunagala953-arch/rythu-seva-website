-- Record farmer payment only after the real payment has been completed.
create or replace function public.admin_mark_procurement_paid(
  p_request_id uuid,
  p_payment_reference text
) returns public.procurement_requests
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.procurement_requests;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if nullif(trim(p_payment_reference),'') is null then
    raise exception 'Enter a payment reference or cash receipt number';
  end if;
  update public.procurement_requests
  set payment_status = 'paid',
      payment_reference = trim(p_payment_reference),
      updated_at = now()
  where id = p_request_id
    and status = 'purchased'
    and payment_status = 'pending'
  returning * into v_row;
  if not found then raise exception 'Only purchased requests with pending payment can be marked paid'; end if;
  return v_row;
end;
$$;

revoke all on function public.admin_mark_procurement_paid(uuid,text) from public, anon;
grant execute on function public.admin_mark_procurement_paid(uuid,text) to authenticated;
