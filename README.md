# Rythu Seva – free local demo (v0.2)

## Included
- English/Telugu language toggle (core interface; some dynamic labels remain English)
- Harvester directory, machine registration and booking-request capture
- Direct farmer-to-buyer crop listings and buyer offer capture
- Rythu Seva procurement requests, inspection status, purchase confirmation and inventory batches
- Business resale from confirmed inventory, with stock deduction
- Admin demo dashboard, reference-rate editing, JSON export and reset
- Responsive layout for desktop and mobile

## Run locally
Open `index.html` in a modern browser. No installation is required.

## Important limitations
This is a browser-only prototype. Data is saved in localStorage on the current browser/device. It does not provide shared multi-user data, real login/OTP, server-side database, real notifications, live market prices, image upload, verified UPI/cash payments, or secure role-based access. Do not enter real personal, bank, or payment details. Demo reference prices and sample records are not live or official prices.

## Free GitHub Pages publishing
1. Create a public GitHub repository.
2. Upload `index.html` and `README.md` to the repository root.
3. Open Settings → Pages.
4. Select Deploy from a branch, branch `main`, folder `/ (root)`, then Save.
5. GitHub will show the public website URL after deployment.

A production multi-user system needs a backend API, hosted database, authentication, file storage, access controls, backups and payment-provider integration. These may introduce costs; keep them disabled until you decide to proceed.
