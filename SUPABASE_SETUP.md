# Supabase setup and maintenance for Rythu Seva

## Existing project

- Website: https://harinathreddymunagala953-arch.github.io/rythu-seva-website/
- Supabase project URL and publishable key are configured in `supabase-client.js`.
- Browser code must contain only the publishable/anon key. Never put a service-role/secret key, database password, access token or recovery code in GitHub or browser JavaScript.

## Migration files

For a **fresh** Supabase project, apply every SQL file in `supabase/migrations/` in filename order:

1. `202612250001_initial_schema.sql`
2. `202612250002_auth_profile_trigger.sql`
3. `202612250003_farmer_offer_responses.sql`
4. `202612250004_admin_procurement_review.sql`
5. `202612250005_harvester_admin_review.sql`
6. `202612260001_procurement_inspection_purchase.sql`
7. `202612260002_payment_tracking_and_inspection_guard.sql`
8. `202612260003_inventory_resale_workflow.sql`
9. `202612260004_security_hardening.sql`
10. `202612260005_public_pilot_guardrails.sql`
11. `202612260006_upi_qr_payments.sql`
12. `202612260007_crop_trading_profit_management.sql`

**Existing Rythu Seva project:** the earlier migrations were applied during setup. The owner has now also applied migration 007 successfully. Do not rerun any migration already applied; in particular, do not paste all 12 files into the existing project again. The SQL files are the source-controlled migration record; manually running SQL in the Supabase SQL Editor does not automatically populate Supabase CLI migration history.

Migration 007 creates the private admin crop-trading lots/sales ledger and the sale-recording RPC. It is separate from the farmer procurement and inventory workflows.

## Authentication and admin role

- Email/password authentication is configured. Phone OTP is not configured.
- Confirm the GitHub Pages URL is listed under Supabase Authentication → URL Configuration → Site URL and Redirect URLs:
  `https://harinathreddymunagala953-arch.github.io/rythu-seva-website/`
- Register the intended owner/admin account on the website.
- In Supabase Authentication → Users, copy that account's UUID.
- Assign the admin role only to the trusted owner account in SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = 'REPLACE-WITH-AUTH-USER-UUID';
```

Do not share admin credentials or grant admin to ordinary users.

## Payment operations

- UPI receiver: `9640621373@ybl`.
- The QR/UPI flow is available for accepted crop offers and confirmed harvester bookings.
- UTR submission is not proof of payment. Check the actual bank/UPI credit, amount, payer and reference before an admin marks it paid.
- Funds are received centrally. The operator must manually pay the farmer/harvester share and retain a receipt/ledger entry. There is no automatic split or payout.
- Procurement farmer payment status is separately updated only after actual payment.
- Never request or store a UPI PIN, OTP or bank password.

## Mandi data

The scheduled GitHub Action refreshes `data/mandi.json` every three hours using an AGMARKNET-derived third-party API. It is not a direct official government API connection. If the provider returns only some crops/markets, the website must show only those records; never fill missing prices with estimates and label them live.

## Safe pilot operating rules

1. Start with a small number of known farmers, buyers and harvester owners in Srivella and Allagadda.
2. Use separate test accounts for farmer, buyer, harvester owner and admin roles.
3. Verify RLS by confirming ordinary accounts cannot read admin records, private payment records or another user's activity.
4. Approve crop listings and harvester machines only after checking details.
5. Confirm crop quality, moisture, weight, rate, transport and payment terms before a deal.
6. For Rythu Seva trading, prefer a confirmed buyer before purchasing. Enter real lots only after an actual purchase; use obvious TEST notes for training entries.
7. Reconcile every UPI credit and every manual farmer/harvester payout. Never mark a test UTR paid.
8. Keep the resale-to-customer module out of the pilot until its full lifecycle is separately reviewed and tested.
9. Review backups, retention, abuse handling, customer support, mobile layout and Supabase quotas before broad public promotion.

See `PILOT_DEMO_AND_PROFIT_GUIDE.md` for the demo walkthrough and illustrative business model.
