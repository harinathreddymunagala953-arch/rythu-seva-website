# Rythu Seva – farmer services and mandi dashboard

**Service area:** Srivella and Allagadda, Nandyal district, Andhra Pradesh  
**Languages:** English and Telugu (translation coverage is being completed)  
**Deployment:** GitHub Pages  
**Shared backend:** Supabase Auth + PostgreSQL with Row Level Security

## Website modules

- Mandi price dashboard for paddy, Bengal gram, jowar and maize, using a periodically refreshed cached report.
- Market and crop filters, minimum/modal/maximum prices, variety, grade, market and arrival date.
- Farmer-to-buyer crop listings, admin approval, buyer offers and farmer accept/reject actions.
- Harvester owner registration and approval, customer booking requests, and an admin panel to confirm, complete or cancel bookings.
- Separate Rythu Seva procurement: farmer request, admin approval, physical inspection, purchase confirmation and inventory batch creation.
- UPI QR payment collection for accepted crop offers and confirmed harvester bookings, with customer UTR submission and admin verification before marking paid. Payments go to the Rythu Seva UPI ID; the operator must settle the farmer/harvester share. Procurement farmer payouts remain separately tracked by admin.
- Rythu Seva inventory pricing/publication and customer resale requests with stock reservation and cancellation return.
- Admin review panels and decision history.
- Public-pilot database guardrails for approved-listing offers, active-machine bookings and valid resale order transitions.
- Plain-language privacy notice and service terms at `legal.html`.
- Responsive desktop/mobile layout and English/Telugu language toggle.
- The Find Farm Workers section is intentionally excluded.

## Shared backend status

The website is connected to the Supabase project through `supabase-client.js` and `supabase-app.js`. Browser code uses only the Supabase publishable key; database permissions are enforced with RLS and admin-only database functions.

The following workflows have been exercised during setup: account registration, crop listing submission and approval, buyer offer submission and farmer acceptance, harvester registration and approval, booking submission, procurement approval/rejection, inspection, purchase confirmation and inventory creation. The latest source now includes an admin harvester-booking review panel; its status updates require the pending security-hardening migration. The purchased crop payment status was visible as Pending. The admin harvester-booking panel was tested for confirmation and customer-side status visibility. Full customer resale lifecycle (request, confirm, fulfil, cancel/stock restoration), the new UPI QR payment and admin verification workflow, and negative authorization tests still require a final controlled test.

## Live mandi data

- Collector: `scripts/refresh_mandi.py`
- Schedule: GitHub Actions every three hours; it can also be manually triggered.
- Cached output: `data/mandi.json`
- The website reads the cached JSON file, avoiding browser-side API/CORS dependency.
- The collector currently uses an AGMARKNET-derived third-party API endpoint. It is **not** a direct official government API integration.
- Only returned records are shown. Missing crop reports are not replaced with made-up prices.
- Feed availability and coverage can vary by crop and market. Verify the arrival date, market, quality, moisture, weighment, deductions and transport before selling.

## Important limitations before a public launch

- Phone OTP is not configured; account sign-in currently uses email and password.
- UPI QR is provided for accepted crop offers and confirmed harvester bookings, but there is no payment-gateway integration or automatic bank confirmation. Admin must verify the actual credit before marking paid. Funds are collected centrally by Rythu Seva and the operator is responsible for paying the farmer/harvester. Procurement farmer payouts are still recorded separately.
- Notifications, verified customer contact exchange, dispute handling, document/image uploads and full operational support are not complete.
- Marketplace reference rates are illustrative, not live mandi prices or guaranteed purchase offers.
- The current GitHub Pages + Supabase setup is a pilot foundation, not a claim of production readiness. Before public launch, apply migrations `202612260005_public_pilot_guardrails.sql` and `202612260006_upi_qr_payments.sql`, complete negative authorization and resale stock tests, mobile/browser testing, publish operator contact details, configure backups/monitoring, review retention and abuse controls, and obtain local business/legal review. The legal page is a plain-language starting point, not legal advice. Review Supabase quotas and costs as usage grows.

Never put a Supabase service-role/secret key, database password, access token or recovery code in browser code or GitHub. The publishable key is designed for browser use only when RLS is correctly configured.

## Run locally

Serve the repository folder through a local static HTTP server (rather than opening `index.html` with a `file://` URL), so the cached mandi JSON and JavaScript files load correctly.

## Repository and deployment

- Repository: https://github.com/harinathreddymunagala953-arch/rythu-seva-website
- GitHub Pages URL: https://harinathreddymunagala953-arch.github.io/rythu-seva-website/
- Validation workflow checks the inline website script, Supabase browser scripts, mandi collector syntax and cached feed structure.
