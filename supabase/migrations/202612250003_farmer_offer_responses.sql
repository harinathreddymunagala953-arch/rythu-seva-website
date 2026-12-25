-- Allow only the farmer who owns the listed crop to accept or reject an offer.
-- Buyers retain insert/read access but cannot change offer status.
create policy "farmers respond to offers on own listings"
on public.buyer_offers
for update
to authenticated
using (
  exists (
    select 1
    from public.crop_listings l
    where l.id = listing_id
      and l.farmer_id = auth.uid()
  )
)
with check (
  status in ('accepted', 'rejected')
  and exists (
    select 1
    from public.crop_listings l
    where l.id = listing_id
      and l.farmer_id = auth.uid()
  )
);

grant update (status) on public.buyer_offers to authenticated;
