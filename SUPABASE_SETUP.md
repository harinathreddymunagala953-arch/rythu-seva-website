# Supabase setup and maintenance for Rythu Seva

The Rythu Seva website is already connected to its Supabase project. This guide records the setup and migration order for maintenance or a fresh environment.

## Existing project

- Website: https://harinathreddymunagala953-arch.github.io/rythu-seva-website/
- Supabase project URL is configured in `supabase-client.js`.
- Browser code must contain only the Supabase publishable key (or legacy anon key).
- Never put a service-role/secret key, database password, access token or recovery code in GitHub or browser JavaScript.

## Migration files

The repository stores the database SQL under `supabase/migrations/`. For a **fresh** Supabase project, run the files in this order in SQL Editor:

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

**For the existing project:** the first eight migrations were previously run during setup. The security-hardening migration (step 9) and public-pilot guardrails migration (step 10) must both be applied to the existing project if not already run. The security-hardening migration restricts customer inventory reads to published stock and grants booking status updates under admin-only RLS. The public-pilot guardrails restrict buyer offers to approved listings, prevent self-offers and bookings against inactive/self-owned machines, and enforce safe resale order transitions. The UPI payment migration adds payment references and admin verification for accepted crop offers and confirmed harvester bookings. For the existing project, run migration 11 once in Supabase SQL Editor after the previous migrations; do not rerun migrations already applied.

Do not rerun earlier non-idempotent migrations on the existing database. The migration files are the source-controlled SQL record; applying them manually in SQL Editor does not automatically populate the Supabase CLI migration history.

## Authentication

- Email/password sign-in and registration are configured in the website.
- Email confirmation behavior is controlled in Supabase Authentication → Providers → Email.
- The deployed website URL must be listed under Authentication → URL Configuration → Site URL and Redirect URLs:
  `https://harinathreddymunagala953-arch.github.io/rythu-seva-website/`
- Phone OTP is not configured yet.

## First admin account

1. Register the intended admin account through the website.
2. In Supabase Authentication → Users, copy that account's UUID.
3. In SQL Editor, assign the admin role only to the trusted owner account:

```sql
update public.profiles
set role = 'admin'
where id = 'REPLACE-WITH-AUTH-USER-UUID';
```

Do not share admin credentials. Ordinary customer accounts must never be assigned the admin role.

## Current workflow and launch limitations

The shared database workflows cover crop listings/offers, harvester registration/bookings, procurement inspection/purchase, farmer payment-status recording, inventory and customer resale requests. UPI QR payment collection is available for accepted buyer offers and confirmed harvester bookings: the customer scans the QR, submits the UTR, and an admin verifies the actual bank/UPI credit before marking it paid. This is not an automatic payment gateway; the operator receives the funds at UPI ID 9640621373@ybl and must settle amounts owed to farmers or harvester owners. Procurement farmer payments remain a separate admin-recorded payout workflow.

Before a public launch, test with separate farmer, buyer, harvester-owner and admin accounts. Confirm that ordinary customers cannot access admin actions or unpublished inventory, and that customers can read only their own private records. Also test resale stock reservation and cancellation, payment records, mobile layouts, privacy notice/consent, backups, retention, abuse controls and operational support.

Review Supabase free-tier quotas and pricing as usage grows. Do not treat this pilot configuration as unlimited or production-certified.
