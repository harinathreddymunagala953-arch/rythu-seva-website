# Rythu Seva – farmer services and mandi dashboard

**Service area:** Srivella and Allagadda, Nandyal district, Andhra Pradesh  
**Languages:** English and Telugu (translation coverage is still being completed)

## Current website modules

- Live mandi price dashboard for paddy, Bengal gram, jowar and maize, using the latest available cached report.
- Market and crop filters, minimum/modal/maximum price, variety, grade, market and arrival date.
- Harvester directory, machine registration and booking requests.
- Direct farmer-to-buyer crop listings and buyer offers.
- Separate Rythu Seva procurement request, inspection/purchase status, inventory and resale demo.
- Admin demo page, reference-rate editor, JSON export and reset.
- Responsive layout for desktop and mobile.
- The Find Farm Workers section is intentionally excluded.

## Live mandi data refresh

- Collector: `scripts/refresh_mandi.py`
- Schedule: GitHub Actions every three hours; can also be manually triggered.
- Cached output: `data/mandi.json`
- Website reads the cached JSON file, avoiding browser-side API/CORS dependency.
- The collector currently uses an AGMARKNET-derived third-party API endpoint. It is not a direct official government API integration.
- Only returned records are shown. Missing crop reports are not replaced with made-up prices.
- Feed availability and coverage can vary by crop and market. For example, Bengal gram may have no matching report in a particular refresh.


## Supabase backend foundation (in progress)

- Initial PostgreSQL schema and row-level security: `supabase/migrations/202612250001_initial_schema.sql`.
- Auth-user profile creation trigger: `supabase/migrations/202612250002_auth_profile_trigger.sql`.
- Setup, admin bootstrap and safe key handling: `SUPABASE_SETUP.md`.
- The schema is committed to GitHub but has **not** been applied to a live Supabase project yet.
- The website frontend has **not** yet been connected to Supabase. Existing customer workflows remain local-browser demo workflows until integration and two-account tests pass.
- Do not put a Supabase service-role/secret key in browser code or GitHub.

## Run locally

Open `index.html` in a modern browser. No installation is required. For the mandi JSON fetch to work locally, serve the folder through a local static HTTP server (rather than opening the file with a `file://` URL).

## Important prototype limitations

Harvester bookings, farmer listings, buyer offers, procurement, inventory and resale are browser-only demo records stored in localStorage on the current device. They are **not shared between farmers or devices**. The admin screen has no real authentication or role-based security. There is no real OTP, backend database, server-side booking workflow, notification delivery, verified UPI/cash payment, or production image upload.

Do not enter real personal, bank or payment details. Marketplace reference rates are illustrative demo values and must not be treated as live mandi prices.

A production multi-user service needs a backend API, hosted database, authentication, access controls, backups, privacy/security review and payment-provider integration if payments are enabled. Those may introduce costs; keep them disabled until approved.

## Repository and deployment

- Repository: https://github.com/harinathreddymunagala953-arch/rythu-seva-website
- GitHub Pages URL: https://harinathreddymunagala953-arch.github.io/rythu-seva-website/
