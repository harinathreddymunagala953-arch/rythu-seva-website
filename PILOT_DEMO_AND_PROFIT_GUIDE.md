# Rythu Seva – pilot demo and profit guide

## 1. What the product does

Rythu Seva is a local coordination platform for Srivella and Allagadda. It brings together:
- farmers who want to list a crop or request a direct purchase;
- buyers who want to discover crops and make offers;
- harvester owners who want to list machinery and receive bookings;
- the Rythu Seva operator/admin who reviews requests, coordinates transactions and maintains records.

The website is live, but this is a controlled pilot. It does not guarantee crop quality, delivery, machine availability, buyer payment or profit.

## 2. Recommended 15-minute demo

Use separate test accounts and clearly marked test data. Do not use a real UPI transfer during a demo.

### A. Home and mandi (2 minutes)
1. Open the website and show the English/Telugu toggle.
2. Explain the service area and the three main services.
3. Open Live mandi prices. Show market, crop, min/modal/max price, grade and arrival date.
4. Explain that the feed is AGMARKNET-derived through a third-party service and may not return every crop each day. Never present a missing crop as a zero price or invent a quote.

### B. Farmer lists a crop (3 minutes)
1. Sign in with a farmer test account.
2. Open Crop marketplace → List your crop.
3. Submit a small test listing with a clear village, quantity and asking price.
4. Sign out and sign in as admin.
5. Open Admin → Shared crop listing review and approve the test listing.
6. Return as a buyer test account; show the approved listing and submit a test offer.
7. Return as farmer; open My activity → Offers received and accept/reject the test offer.
8. Explain that acceptance is not proof of payment or completed delivery; the parties must confirm logistics and settlement.

### C. Harvester booking (3 minutes)
1. Sign in as a harvester-owner test account and register a test machine.
2. As admin, approve the machine.
3. As a farmer test account, request a booking with crop, acres, location and date.
4. As admin, confirm the booking; show the customer status in My activity.
5. Explain that the machine owner and farmer must confirm availability, final price, field access and completion.

### D. Rythu Seva procurement (3 minutes)
1. As a farmer test account, submit a test procurement request.
2. As admin, review it, inspect quality/moisture/weight and enter the final agreed weight/rate.
3. Confirm purchase only if this is a real purchase; for demo, use a test record and do not transfer money.
4. Show Purchased Crops & Farmer Payments and explain that farmer payment is marked paid only after actual settlement.

### E. Admin crop trading ledger (4 minutes)
1. Open Admin → Crop Trading & Profit Management.
2. Choose **Buy and store, sell later** for a demo record; use a farmer called “DEMO ONLY”, a small quantity and notes “TEST – no real purchase”.
3. Save the test lot, then record a partial sale against it using a test buyer and sample sale rate.
4. Show remaining stock, expenses, expected profit and realised profit.
5. Delete/void the test record only if a safe admin correction path exists; otherwise keep it visibly labelled TEST and exclude it from real accounts. Do not mix demo numbers into business books.
6. Explain the safer real-world method: buyer-first purchase where the buyer, quantity, quality and sale rate are agreed before the farmer is paid.

## 3. How Rythu Seva can earn money

Start with one transparent revenue stream. Do not try to charge farmers, buyers and machinery owners all at once.

### Model 1 – Successful transaction facilitation fee (recommended first)
For a direct crop deal or harvester booking, agree a small fee with the paying side before the transaction. Example only:
- crop deal value: 20 quintals × ₹2,500 = ₹50,000;
- illustrative 1% service fee = ₹500;
- if 10 similar deals complete in a month, gross service-fee revenue = ₹5,000.

For harvester booking:
- 5 acres × ₹2,200/acre = ₹11,000 booking value;
- illustrative 3% coordination fee = ₹330.
These are sample calculations, not current website charges. Disclose the fee and obtain agreement before confirming the booking. Record the total, fee, amount due to the service provider and settlement reference.

### Model 2 – Rythu Seva crop trading margin (higher risk)
Rythu Seva buys from a farmer and resells to a confirmed buyer. Example:
- buy 20 quintals × ₹2,400 = ₹48,000;
- sell 20 quintals × ₹2,600 = ₹52,000;
- gross spread = ₹4,000;
- transport/loading/storage/market costs = ₹1,500;
- estimated operating profit before overheads, tax, financing and losses = ₹2,500.

The real formula is:

**Net trading profit = sale receipts − farmer purchase cost − transport − loading/unloading − storage − market fees − quality/weight loss − other direct costs.**

Use buyer-first purchasing initially. Buy-and-store can lose money if prices fall, quality deteriorates, moisture/weight changes, storage is poor or a buyer does not materialise. Never buy stock based only on a hoped-for price rise. The admin ledger helps record numbers; it does not validate market demand or guarantee profit.

### Model 3 – Machinery owner lead/booking fee
Once bookings are happening reliably, charge a disclosed coordination fee per completed booking or a monthly listing subscription. Start with a small per-completed-booking fee rather than charging owners before they receive customers.

### Model 4 – Paid services later
Possible later services include quality/moisture testing coordination, weighment/transport coordination, verified buyer introductions and premium market reports. Offer these only when the service can actually be delivered and priced transparently.

## 4. What the website does not currently automate

- No online payment gateway, automatic bank reconciliation or split payout.
- UPI QR/UTR collection is manual: customer pays to 9640621373@ybl, submits the UTR, and admin checks the actual credit.
- The operator must manually settle the farmer or harvester-owner amount and maintain receipts.
- No automatic buyer matching, delivery/transport tracking, weighbridge integration or quality certification.
- Mandi prices are indicative reported wholesale data, not guaranteed local farm-gate purchase prices.
- Customer resale of stored inventory is outside the current pilot and should remain unused until separately reopened and tested.

## 5. Daily operator routine

1. Check the mandi feed date and source; note missing crops.
2. Review new crop listings and harvester registrations.
3. Approve only verified submissions.
4. Contact both sides to confirm price, quantity, quality, location, timing and transport.
5. For payments, compare UTR and amount with actual bank/UPI credit before marking paid.
6. Record farmer/harvester payouts separately with date and reference.
7. For Rythu Seva trading, record every purchase, sale, direct expense and stock balance.
8. At day end, reconcile pending offers, bookings, payment references and stock.

## 6. Pilot launch plan

**Week 1:** onboard 5–10 known farmers, 2–3 buyers and 1–2 harvester owners. Do not advertise broadly. Use phone/WhatsApp support and personally supervise each deal.

**Week 2:** aim to complete a few genuine listings/offers/bookings. Record how long each transaction takes, where users get confused and whether both sides are satisfied.

**After 2 weeks:** review completed transaction count, gross transaction value, service-fee revenue, actual net trading profit, failed deals, payment delays and complaints. Expand only if the numbers and service quality justify it.

Keep separate records for:
- platform service-fee revenue;
- crop trading profit/loss;
- money collected on behalf of farmers/harvester owners;
- amounts still payable to each party;
- operating expenses.

Money collected for a farmer or machine owner is not Rythu Seva profit. Only the agreed fee or actual net trading margin belongs in revenue/profit calculations.

## 7. Before broad public launch

Complete role-based security checks, end-to-end tests on phones, payment reconciliation, backup/restore checks, customer support and grievance handling, data retention/deletion procedures, legal/accounting review and a review of Supabase quotas/costs. The current GitHub Actions checks validate code structure and syntax; they do not certify the whole service.
