-- Allow administrators to approve or reject pending harvester registrations.
-- The existing "admin manage machines" RLS policy restricts these updates to admins.
grant update (status) on public.harvester_machines to authenticated;
