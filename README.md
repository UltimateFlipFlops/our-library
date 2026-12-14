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
2. Run [`.github/workflows/supabase/kats-library-schema.sql`](.github/workflows/supabase/kats-library-schema.sql)
   to create or upgrade the account-isolated `kats_library` and `kass_library`
   tables. The migration adds Goodreads and book-feature fields, the private
   upcoming-releases table, private PDF storage, cover storage, and their RLS
   policies. Rerun after pulling schema updates; it is safe to rerun.
3. Run [`.github/workflows/supabase/seed-book-titles.sql`](.github/workflows/supabase/seed-book-titles.sql)
   to add the initial inventory. It skips existing title/author matches and
   can also be run against the current database without duplicating migrated
   rows.
4. Run [`.github/workflows/supabase/seed-kats-library.sql`](.github/workflows/supabase/seed-kats-library.sql)
   to import the 203 rows from the Goodreads workbook into Kats's private
   table. Replace `KATS_ACCOUNT_EMAIL` with the exact email for Kats's existing
   Supabase Auth account. The separate `kass_library` table is not populated
   by this script.
5. Run [`.github/workflows/supabase/assign-library-owners.sql`](.github/workflows/supabase/assign-library-owners.sql)
   after replacing `KASS_ACCOUNT_EMAIL` and `KATS_ACCOUNT_EMAIL` with their
   distinct Supabase Auth emails. It assigns each profile to its own library
   (creating profile rows if needed) and adds the original 48 photo-derived
   titles to KK's private library. It does not remove those titles from the
   shared catalogue or modify Kat's 203-row Goodreads import.
6. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` from the connected project's API settings.
   Never put a `service_role` or secret key in this frontend app.
7. Users can choose **Create a new account** on the app's sign-in screen and
   register with an email and password (at least 6 characters). The database
   trigger creates each user's profile with the `member` role. If email
   confirmation is enabled, add `https://bbleechh.github.io/kk-library/` to
   Supabase Authentication's allowed redirect URLs.
8. To designate an administrator, promote that account's profile in the SQL
   Editor after the user has registered:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users where email = 'admin@example.com'
   );
   ```

9. Install dependencies and run the app:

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

To enable cover lookup, enable the Google Books API in Google Cloud Console,
create an API key, and restrict it to the Google Books API and the app's HTTP
referrers (`https://bbleechh.github.io/*` and `http://localhost:5173/*` for
local development). Set `VITE_GOOGLE_BOOKS_API_KEY` in `.env.local` for local
use and as a repository Actions variable for GitHub Pages builds. This browser
key is visible in the built app, so keep its API and referrer restrictions.
In a book's details, choose **Find cover with Google Books**, review the
matching results, and click **Use this cover**. The app stores the selected
Google Books thumbnail URL; it does not download or copy the image into Git.

To apply the selected Google Books covers to KK's original 48 records, run
[`apply-kass-google-books-covers.sql`](.github/workflows/supabase/apply-kass-google-books-covers.sql)
in the Supabase SQL Editor. It updates only `cover_url` in `kass_library`;
it does not change Kat's library or the shared catalogue. The script aborts
unless all 48 title/author pairs match exactly. Google returned thumbnail-size
images for these books, and the selected cover may still be a different
edition, so review the results in the app after applying.

## Book images and imports

The Goodreads export import script maps the main worksheet's headers to the
same semantic fields in `kats_library`: title, author, ISBN/ISBN-13, ASIN,
pages, average rating, publication date, shelves, started/read/added dates,
and format. Read status is initialized from the `Shelves` values.

The matching covers are in [`public/covers/kats/`](public/covers/kats/). Each
cover's basename is exactly its crosswalk `New File Name`; row-number folders
preserve all editions where that name repeats. The cover images are upscaled
4× with gentle contrast and sharpening to improve display clarity; the original
versions remain available in Git history. The seed SQL stores absolute GitHub
Pages image URLs, so deploy the repository assets before expecting covers to
load in the app. **My library** reads only the table selected by the
signed-in user's `profiles.library_key` (`kats_library` for Kat or
`kass_library` for KK), with row-level security still restricting rows to that
user. **Shared catalogue** remains visible to both accounts.

## Personal book features

Each user can add books to their assigned personal library, record a chapter
count and source, and keep notes by chapter. Chapter notes are stored as a JSON
object keyed by chapter number on the book row. Book-value estimates are
editable ranges with a source URL and checked date; the **Book values** tab
filters by format, shelf, and reading status and sums the complete saved ranges
by format, shelf, or status. Estimates are edition- and condition-dependent,
so no unsupported market values or chapter counts are prefilled.

The **Upcoming releases** tab stores a user's expected books, including order
date, retailer, release date, special-edition flag, ISBN, and notes. These
records live in a separate table with per-user row-level security.

## Local drop-folder importer

The local watcher in [`drop-folder/README.md`](drop-folder/README.md) imports
book metadata plus cover images and private PDFs into the signed-in user's
assigned library. It previews changes and requires confirmation; it never
commits personal files to Git or triggers a website deployment. Apply the
latest Supabase migration before using it. The app and importer share their
library column contract in `src/librarySchema.js`; keep it aligned with both
SQL schema files whenever library columns change.

## Build and lint

```sh
npm run build
npm run lint
```
