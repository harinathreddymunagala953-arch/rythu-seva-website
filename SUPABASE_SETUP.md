# Supabase setup for Rythu Seva

This repository now includes the first shared-database schema at:
`supabase/migrations/202612250001_initial_schema.sql`.

## 1. Create the free project
1. Open https://supabase.com/dashboard and sign in.
2. Create a new project named `rythu-seva`.
3. Choose a strong database password and save it privately.
4. Select a nearby region if available. Wait until the project reports that it is ready.

Free-tier quotas and availability are controlled by Supabase and may change. A free project is suitable for a pilot, not a promise of unlimited production capacity.

## 2. Create the database tables and security policies
1. In the Supabase project, open **SQL Editor** → **New query**.
2. Open this repository file: `supabase/migrations/202612250001_initial_schema.sql`.
3. Copy its full contents into the SQL Editor and run it.
4. Confirm the tables and Row Level Security (RLS) policies were created.

## 3. Enable sign-in
1. Open **Authentication** → **Providers** → **Email**.
2. Enable Email provider.
3. Keep email confirmation enabled for a real customer launch.
4. Under **Authentication** → **URL Configuration**, add the deployed GitHub Pages URL to Site URL and Redirect URLs:
   `https://harinathreddymunagala953-arch.github.io/rythu-seva-website/`

Phone OTP is not configured in this first database migration. Do not promise phone-based login until an SMS provider and verification flow are configured and tested.

## 4. Create the first admin safely
1. Register the intended admin account through Supabase Auth.
2. In **Authentication** → **Users**, copy that account's UUID.
3. In SQL Editor, run the following after replacing the UUID with the actual account ID:

```sql
update public.profiles
set role = 'admin'
where id = 'REPLACE-WITH-AUTH-USER-UUID';
```

Only do this for a trusted owner/admin account. Do not expose admin credentials.

## 5. Send the public browser credentials for integration
Open **Project Settings** → **API** (or **Data API**, depending on dashboard layout). Provide only:
- Project URL
- Publishable key (or legacy anon public key)

These are intended for browser use when RLS is correctly configured. **Never share the service_role / secret key, database password, access token, or recovery codes.** Do not put any secret key in GitHub or website JavaScript.

## Important launch gate
The schema is committed, but it is not active until it is run inside your Supabase project. The existing website still uses browser-local demo storage until the frontend is connected to this project and tested. Do not accept real customer transactions yet.

Before inviting customers, test with two separate accounts/devices:
- Farmer creates a listing; buyer can see approved listing and submit an offer.
- Farmer sees offers for their own listing; unrelated users cannot read private records.
- Harvester owner registers a machine; admin approves it; farmer submits a booking.
- Farmer submits procurement; admin records inspection and purchase; inventory is created only after purchase confirmation.
- Customer requests resale from available inventory.
- Admin-only actions are denied to ordinary customer accounts.

Also configure backups, privacy notice/consent, data retention, abuse controls, operational support and any legal/business requirements before a public commercial launch.
