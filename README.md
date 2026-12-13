# KK's Library

A React app for browsing a shared book catalogue, tracking personal reading,
managing lists, and checking books out. The database is Supabase.

## Start with a fresh database

Create a **new Supabase project** for this baseline. Do not restore a backup,
copy rows, or reuse the original project's project URL or credentials. The
original project is left untouched. The schema creates an empty catalogue; no
book or user data is seeded.

1. In the new project's SQL Editor, run
   [`.github/workflows/supabase/schema.sql`](.github/workflows/supabase/schema.sql).
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` from the new project's API settings.
   Never put a `service_role` or secret key in this frontend app.
3. Users can choose **Create a new account** on the app's sign-in screen and
   register with an email and password (at least 6 characters). The database
   trigger creates each user's profile with the `member` role. If email
   confirmation is enabled, add `https://bbleechh.github.io/kk-library/` to
   Supabase Authentication's allowed redirect URLs.
4. To designate an administrator, promote that account's profile in the SQL
   Editor after the user has registered:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'admin@example.com'
   );
   ```

5. Install dependencies and run the app:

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
readable title candidates with their source image and a confidence marker; it
is a review/import aid and has not been loaded into the database.

## Build and lint

```sh
npm run build
npm run lint
```
