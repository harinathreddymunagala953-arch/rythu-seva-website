-- Security and permission hardening for the shared marketplace.
-- Customers may read only stock explicitly published for resale.
-- Administrators retain access through the existing admin inventory policy.
drop policy if exists "inventory visible to authenticated" on public.inventory_batches;

create policy "customers read published inventory or admins"
on public.inventory_batches
for select
to authenticated
using (sale_enabled = true or public.is_admin());

-- The admin-only RLS policy controls who may change booking status.
-- This grant makes the intended approval action available to authenticated admins.
grant update (status) on public.harvester_bookings to authenticated;
