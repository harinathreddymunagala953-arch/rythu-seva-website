# Rythu Seva – local agriculture services pilot

**Service area:** Srivella and Allagadda, Nandyal district, Andhra Pradesh  
**Languages:** English and Telugu toggle  
**Website:** https://harinathreddymunagala953-arch.github.io/rythu-seva-website/  
**Hosting:** GitHub Pages  
**Backend:** Supabase Auth + PostgreSQL with Row Level Security

Rythu Seva is a limited-area pilot connecting farmers, crop buyers and harvester owners. It is not yet a production-certified payment or logistics platform. Start with a small group, manually coordinate each transaction, and expand only after operational checks.

## Website sections

1. **Home** – entry point and links to services.
2. **Live mandi prices** – cached AGMARKNET-derived reported wholesale prices for Nandyal district/nearby markets, with source, arrival date, variety, grade and min/modal/max rates. Feed refresh is scheduled every three hours. This is a third-party derived feed, not a direct official government API; crop/market coverage varies. Missing records are not invented.
3. **Harvester booking** – owners register machines; admin approves them; farmers request bookings; admin confirms/completes/cancels.
4. **Crop marketplace** – farmers submit listings; admin approves; buyers submit offers; farmers accept/reject. The actual deal, quality, transport and payment must be coordinated by the parties.
5. **Sell to Rythu Seva** – farmer submits a procurement request; admin reviews, inspects, records final weight/rate, confirms purchase and tracks farmer payment. A request is not a purchase.
6. **My activity** – signed-in users see their own listings, offers, bookings and procurement records.
7. **Admin dashboard** – listing/machine/booking/procurement review, payment verification, farmer payment tracking and the private crop-trading ledger.
8. **Privacy and service terms** – available from the footer.

The **Crop Trading & Profit Management** admin panel records two buying approaches: buyer confirmed before purchase, or buy/store/sell later. It tracks lots, stock, sales, expenses and estimated/realised trading profit. Use buyer-first purchases initially to reduce stock and price risk. It is an accounting aid, not a guarantee of profit.

The resale/inventory-to-customer module remains outside the current pilot workflow; do not use it until separately reviewed and explicitly reopened. Find Farm Workers is intentionally excluded.

## Payments – important

- UPI QR collection is available for accepted crop offers and confirmed harvester bookings.
- Receiver UPI ID: `9640621373@ybl`.
- A customer may submit a UTR, but that only creates a pending-verification record.
- Admin must check the actual bank/UPI credit before marking the payment paid.
- There is no payment gateway, automatic bank confirmation, split settlement or automatic farmer/harvester payout.
- Money received centrally must be reconciled and paid to the farmer/harvester separately. Keep a transaction ledger and receipt.
- Procurement farmer payments are tracked separately by admin after actual payout.
- Never ask a user for their UPI PIN, OTP, bank password or recovery code.

## Mandi feed

- Collector: `scripts/refresh_mandi.py`
- Schedule: `.github/workflows/refresh-mandi.yml`, every three hours.
- Cached file: `data/mandi.json`
- Source: AGMARKNET-derived third-party service documented in the collector.
- The UI shows only returned records. A crop missing from the feed is unavailable, not zero-priced.
- Check market, arrival date, grade, moisture, quality, weighment, deductions and transport before using a reported price in a deal.

## Database setup

Migration SQL is stored under `supabase/migrations/`. For a **fresh** Supabase project, apply all 12 migrations in filename order:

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

For the **existing Rythu Seva project**, the owner has applied migration 007 after the earlier migrations. Do not rerun migrations that have already been applied. See [SUPABASE_SETUP.md](SUPABASE_SETUP.md) for admin setup and safe maintenance notes.

Only the Supabase publishable/anon key belongs in browser code. Never commit a service-role key, database password, access token or recovery code.

## Pilot test status and remaining controls

Core flows previously exercised include account creation/sign-in, crop listing submission and admin approval, buyer offer submission and farmer response, harvester registration/approval/booking, procurement approval/rejection, inspection, purchase confirmation, inventory creation and farmer payment-status tracking. The UPI UTR test was submitted as a test reference and must remain pending unless a matching real credit is verified. The crop-trading SQL migration was applied successfully and the JavaScript passed CI syntax validation; run a small, clearly labelled test record before using it for a real purchase.

Before accepting real transactions, the operator should complete a controlled test with separate farmer, buyer, harvester-owner and admin accounts; confirm authorization boundaries; verify UPI receipt and manual settlement; test phone/email support; check backups and retention; and review mobile/browser behavior. The current repository CI checks structure and JavaScript/Python syntax; it is not a full browser end-to-end or security certification.

## Revenue model and operational guide

See [PILOT_DEMO_AND_PROFIT_GUIDE.md](PILOT_DEMO_AND_PROFIT_GUIDE.md) for the recommended demo, transaction workflows, sample revenue calculations and risk controls. All example amounts are illustrations, not promised earnings or active charges. Do not charge a commission until it is clearly disclosed and agreed by the parties.

## Local development

Serve this folder with a local static HTTP server rather than opening `index.html` through `file://`, so JavaScript modules and cached mandi JSON load correctly.

## Safety and launch limitations

The GitHub Pages + Supabase configuration is a pilot foundation, not unlimited or production-certified. Review Supabase quotas/pricing as use grows. Obtain local legal/accounting advice before broad commercial launch. The privacy page is a plain-language pilot notice, not a substitute for professional legal review.
