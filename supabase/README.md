# RJ HUB Printing — Supabase & PostgreSQL Architecture (Phase 2)

> **Status:** Apply the migrations in `migrations/` to the Supabase project used by the backend before deploying schema-dependent changes.

## Database Tables (`migrations/0001_initial_schema.sql` plus subsequent migrations)
1. `admin_profiles` — Maps authenticated Supabase Auth users (`auth.users.id`) to administrator roles.
2. `customers` — Stores customer records created from completed orders, links completed order history, and tracks whether a log summary is archived (`0018_archive_order_logs_without_deleting_history.sql`).
3. `services` — Active catalog of the six RJ HUB Printing offerings.
4. `inquiries` — Customer order requests and separate General Inquiry conversations, with independent status and a persistent first-completion timestamp (`0018_archive_order_logs_without_deleting_history.sql`). Reopening or messaging about a completed order keeps it in the customer's completed history.
5. `responses` — Saved administrator replies linked to `inquiries` and `admin_profiles`.

## Required Environment Variables (Phase 2)
- `VITE_SUPABASE_URL` — Public Supabase project URL (frontend)
- `VITE_SUPABASE_ANON_KEY` — Public anon key (frontend; never use service-role key here)
- `SUPABASE_SERVICE_ROLE_KEY` — Server-side only (`backend/` / Vercel env)
