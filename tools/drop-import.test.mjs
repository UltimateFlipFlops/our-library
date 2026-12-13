import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { IMPORTABLE_BOOK_FIELDS, LIBRARY_COLUMNS } from '../src/librarySchema.js'
import { validateManifest, validateManifestEntry } from './drop-import.mjs'

test('manifest accepts book metadata with optional image and PDF assets', () => {
  const [book] = validateManifest({
    books: [{
      book_title: 'Example Book',
      book_author: 'A. Writer',
      isbn13: '9781234567890',
      pages: 240,
      chapter_count: 12,
      shelves: ['owned'],
      cover_file: 'cover.jpg',
      pdf_file: 'example.pdf',
    }],
  })
  assert.equal(book.book_title, 'Example Book')
  assert.equal(book.cover_file, 'cover.jpg')
  assert.equal(book.pdf_file, 'example.pdf')
})

test('manifest rejects unsupported columns and unsafe asset paths', () => {
  assert.throws(
    () => validateManifestEntry({ book_title: 'Book', user_id: 'other-user' }),
    /unsupported field "user_id"/
  )
  assert.throws(
    () => validateManifestEntry({ book_title: 'Book', cover_file: '..\\outside.jpg' }),
    /directly inside the drop folder/
  )
})

test('manifest validates chapter counts, values, and duplicate identities', () => {
  assert.throws(
    () => validateManifestEntry({ book_title: 'Book', chapter_count: 2.5 }),
    /must be a whole number/
  )
  assert.throws(
    () => validateManifestEntry({
      book_title: 'Book',
      estimated_value_min: 30,
      estimated_value_max: 20,
    }),
    /must be at least/
  )
  assert.throws(
    () => validateManifestEntry({ book_title: 'Book', date_pub: '2026-02-31' }),
    /must be a YYYY-MM-DD date/
  )
  assert.throws(
    () => validateManifest({ books: [
      { book_title: 'Book', isbn13: '9781234567890' },
      { book_title: 'Another title', isbn13: '9781234567890' },
    ] }),
    /duplicate book identity/
  )
})

test('app and importer fields remain represented in both database schemas', async () => {
  const baseSchema = await readFile(new URL('../.github/workflows/supabase/schema.sql', import.meta.url), 'utf8')
  const migration = await readFile(new URL('../.github/workflows/supabase/kats-library-schema.sql', import.meta.url), 'utf8')
  const selectedFields = LIBRARY_COLUMNS.split(',')
  for (const field of IMPORTABLE_BOOK_FIELDS) {
    assert.ok(selectedFields.includes(field), `Importer field ${field} is not selected by the app`)
  }
  for (const field of [...selectedFields, ...IMPORTABLE_BOOK_FIELDS]) {
    assert.ok(baseSchema.includes(field), `Fresh schema is missing ${field}`)
    assert.ok(migration.includes(field), `Migration is missing ${field}`)
  }
  for (const bucket of ['library-covers', 'library-pdfs']) {
    assert.ok(baseSchema.includes(bucket), `Fresh schema is missing the ${bucket} bucket`)
    assert.ok(migration.includes(bucket), `Migration is missing the ${bucket} bucket`)
  }
})
