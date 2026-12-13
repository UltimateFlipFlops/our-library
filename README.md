# KK's Library

A React app for browsing a shared book catalogue, tracking personal reading,
and managing lists. The database is Supabase.

## Start with a fresh database

Use the fresh Supabase project connected to this app, and name the project
`kk_library` in Supabase. Supabase's hosted PostgreSQL database itself remains
named `postgres`; keep the app tables in the `public` schema because the app
queries that schema. Do not restore a backup, copy rows, or reuse the original
project's URL or credentials; that project remains untouched. The schema
creates the schema; the separate, rerunnable inventory seed script supplies the
initial photo-derived title records.

1. In the connected project's SQL Editor, run
   [`.github/workflows/supabase/schema.sql`](.github/workflows/supabase/schema.sql).
   It defines `profiles`, `books`, `user_books`, `lists`, and `list_items`,
   plus the profile trigger, admin helper, and row-level security policies
   used by the app. Apply it once to a fresh database.
   `user_books` keeps per-user reading status, rating, read date, current value,
   and notes.
2. Run [`.github/workflows/supabase/seed-book-titles.sql`](.github/workflows/supabase/seed-book-titles.sql)
   to add the initial inventory. It skips existing title/author matches and
   can also be run against the current database without duplicating migrated
   rows.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` from the connected project's API settings.
   Never put a `service_role` or secret key in this frontend app.
4. Users can choose **Create a new account** on the app's sign-in screen and
   register with an email and password (at least 6 characters). The database
   trigger creates each user's profile with the `member` role. If email
   confirmation is enabled, add `https://bbleechh.github.io/kk-library/` to
   Supabase Authentication's allowed redirect URLs.
5. To designate an administrator, promote that account's profile in the SQL
   Editor after the user has registered:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'admin@example.com'
   );
   ```

6. Install dependencies and run the app:

   ```sh
   npm install
   npm run dev
   ```

`.env.local` is ignored by Git. If the environment variables are missing, the
app displays setup instructions instead of connecting to a preconfigured
database.

For GitHub Pages deployments, add repository Actions variables named
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the repository's
Settings → Secrets and variables → Actions → Variables. The publishable key is
intended for frontend use; database access must be protected by Supabase Row
Level Security policies.

## Shelf photos

Enhanced copies of the four supplied photos are in
[`data/reference-images/enhanced/`](data/reference-images/enhanced/). Originals
were left unchanged. [`data/book-titles.csv`](data/book-titles.csv) contains
48 readable title candidates with their source image and confidence marker.
After promoting an account to admin, open **Import**, choose **Load extracted
shelf titles**, then **Start import**. The importer looks up covers, summaries,
and categories and enriches title-only records already migrated from the
legacy table rather than creating duplicate entries. Review any weak matches
in the import log.

## Build and lint

```sh
npm run build
npm run lint
```
