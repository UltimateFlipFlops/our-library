# Local book drop folder

The local importer keeps dropped files and account credentials out of Git.
Install Node.js 20 or newer, run `npm install` once, and create `.env.drop-import.local`
in the repository root with the Supabase project URL, publishable key, and the
library owner's sign-in credentials:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_EMAIL=your-account@example.com
SUPABASE_PASSWORD=your-password
LIBRARY_KEY=kats
```

Use the account's own password and set `LIBRARY_KEY` to its assigned value,
`kats` or `kass`. Never use a `service_role` or secret key. The importer
checks that the signed-in profile is assigned to the selected library.

Put image/PDF files directly in `drop-folder/incoming`, then create
`manifest.json` there **last**. Each record requires a title. Other listed
database fields are optional; omitted fields stay unchanged on existing
records. A JSON `null` explicitly clears a field. Asset paths must be
filenames in the incoming folder:

```json
{
  "books": [
    {
      "book_title": "Example Book",
      "book_author": "A. Writer",
      "isbn13": "9781234567890",
      "pages": 240,
      "chapter_count": 12,
      "cover_file": "example-cover.jpg",
      "pdf_file": "example-book.pdf"
    }
  ]
}
```

Start `npm run import:watch` to watch for `manifest.json`, or use
`npm run import:once` to process the current manifest once. Both commands show
the records to add/update and require `y` confirmation before writing. Books
match by Goodreads row ID, ISBN-13, ISBN, then exact title and author; ambiguous
matches stop the import. After a successful import, the manifest is moved to
`drop-folder/processed`. Remove or replace the files in `incoming` before the
next drop. On errors, fix the manifest/files and save the manifest again to
retry.

Cover images (JPG, PNG, WebP; up to 15 MB) are uploaded to the public
`library-covers` bucket. PDFs (up to 50 MB) go to the private `library-pdfs`
bucket and are accessible only to their owner through a short-lived signed
link in the book details. PDFs are stored as private reading files; the
manifest supplies the book metadata rather than extracting text from PDFs.
Import writes data to Supabase directly; it does not commit to Git or trigger
a website deployment.

Apply the current `kats-library-schema.sql` migration before first use to add
the PDF path, storage buckets, and owner-scoped storage policies. The app's
selected-column list and the importable-field list are shared in
`src/librarySchema.js`; keep that contract in sync with both SQL schemas when
adding or removing library columns.
