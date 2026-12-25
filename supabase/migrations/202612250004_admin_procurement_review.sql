-- Allow admins to review and update procurement request status.
-- Row-level security still restricts updates to public.is_admin().
grant update on public.procurement_requests to authenticated;
