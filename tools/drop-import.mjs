import { createClient } from '@supabase/supabase-js'
import { watch } from 'node:fs'
import { mkdir, readFile, rename, stat } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { IMPORTABLE_BOOK_FIELDS, LIBRARY_COLUMNS, TABLE_BY_LIBRARY } from '../src/librarySchema.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DROP_ROOT = path.join(ROOT, 'drop-folder')
const INBOX = path.join(DROP_ROOT, 'incoming')
const MANIFEST = path.join(INBOX, 'manifest.json')
const CONFIG_FILE = path.join(ROOT, '.env.drop-import.local')
const MAX_MANIFEST_BYTES = 1024 * 1024
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_PDF_BYTES = 50 * 1024 * 1024

const TEXT_FIELDS = new Set([
  'book_title', 'book_author', 'book_summary', 'chapter_count_source',
  'isbn', 'isbn13', 'asin', 'date_pub', 'date_started', 'book_read_at',
  'goodreads_date_added', 'format', 'cover_file_name', 'cover_url',
  'estimated_value_source', 'estimated_value_checked_at', 'book_notes',
])
const INTEGER_FIELDS = new Set(['goodreads_row', 'chapter_count', 'pages'])
const NUMBER_FIELDS = new Set([
  'avg_rating', 'book_current_value', 'estimated_value_min', 'estimated_value_max',
])
const DATE_FIELDS = new Set([
  'date_pub', 'date_started', 'book_read_at', 'goodreads_date_added',
  'chapter_count_checked_at', 'estimated_value_checked_at',
])
const IMAGE_TYPES = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
])

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function validateDate(value, field) {
  const parsed = new Date(`${value}T00:00:00Z`)
  assert(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value,
    `${field} must be a YYYY-MM-DD date or null.`
  )
}

export function validateManifestEntry(entry, index = 0) {
  const label = `books[${index}]`
  assert(entry && typeof entry === 'object' && !Array.isArray(entry), `${label} must be an object.`)
  const permitted = new Set([...IMPORTABLE_BOOK_FIELDS, 'cover_file', 'pdf_file'])
  for (const key of Object.keys(entry)) {
    assert(permitted.has(key), `${label} has unsupported field "${key}".`)
  }
  assert(typeof entry.book_title === 'string' && entry.book_title.trim(), `${label}.book_title is required.`)

  const normalized = { ...entry, book_title: entry.book_title.trim() }
  for (const field of TEXT_FIELDS) {
    if (field in entry && entry[field] !== null) {
      assert(typeof entry[field] === 'string', `${label}.${field} must be text or null.`)
      normalized[field] = entry[field].trim() || null
    }
  }
  for (const field of INTEGER_FIELDS) {
    if (field in entry && entry[field] !== null) {
      assert(Number.isInteger(entry[field]), `${label}.${field} must be a whole number or null.`)
      assert(entry[field] >= (field === 'goodreads_row' || field === 'pages' ? 1 : 0),
        `${label}.${field} is outside the allowed range.`)
    }
  }
  for (const field of NUMBER_FIELDS) {
    if (field in entry && entry[field] !== null) {
      assert(typeof entry[field] === 'number' && Number.isFinite(entry[field]),
        `${label}.${field} must be a number or null.`)
      if (field.startsWith('estimated_value_'))
        assert(entry[field] >= 0, `${label}.${field} cannot be negative.`)
      if (field === 'avg_rating')
        assert(entry[field] >= 0 && entry[field] <= 5, `${label}.avg_rating must be from 0 to 5.`)
    }
  }
  for (const field of DATE_FIELDS) {
    if (field in entry && entry[field] !== null) validateDate(entry[field], `${label}.${field}`)
  }
  if ('shelves' in entry) {
    assert(Array.isArray(entry.shelves) && entry.shelves.every((item) => typeof item === 'string'),
      `${label}.shelves must be an array of strings.`)
  }
  if ('chapter_notes' in entry) {
    assert(entry.chapter_notes && typeof entry.chapter_notes === 'object' &&
      !Array.isArray(entry.chapter_notes), `${label}.chapter_notes must be an object keyed by chapter.`)
  }
  if ('status' in entry) {
    assert(['unread', 'reading', 'read'].includes(entry.status),
      `${label}.status must be unread, reading, or read.`)
  }
  if ('my_rating' in entry && entry.my_rating !== null) {
    assert(Number.isInteger(entry.my_rating) && entry.my_rating >= 1 && entry.my_rating <= 5,
      `${label}.my_rating must be an integer from 1 to 5 or null.`)
  }
  if ('estimated_value_min' in entry && 'estimated_value_max' in entry &&
      entry.estimated_value_min !== null && entry.estimated_value_max !== null) {
    assert(entry.estimated_value_max >= entry.estimated_value_min,
      `${label}.estimated_value_max must be at least estimated_value_min.`)
  }
  for (const field of ['cover_file', 'pdf_file']) {
    if (field in entry && entry[field] !== null) {
      assert(typeof entry[field] === 'string' && entry[field].length > 0,
        `${label}.${field} must be a filename or null.`)
      assert(!/[\\/]/.test(entry[field]) && entry[field] !== '.' && entry[field] !== '..',
        `${label}.${field} must name a file directly inside the drop folder.`)
    }
  }
  return normalized
}

export function validateManifest(data) {
  assert(data && typeof data === 'object' && Array.isArray(data.books),
    'manifest.json must contain a books array.')
  assert(data.books.length > 0, 'manifest.json has no books to import.')
  const books = data.books.map(validateManifestEntry)
  const seen = new Set()
  for (const book of books) {
    const identity = book.goodreads_row
      ? `goodreads:${book.goodreads_row}`
      : book.isbn13 || book.isbn
        ? `isbn:${book.isbn13 || book.isbn}`
        : `title:${book.book_title.toLocaleLowerCase()}|${(book.book_author || '').toLocaleLowerCase()}`
    assert(!seen.has(identity), `manifest.json contains a duplicate book identity: ${identity}.`)
    seen.add(identity)
  }
  return books
}

function readConfigFile(contents) {
  const values = {}
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)
    if (!match || match[1].startsWith('#')) continue
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2')
    values[match[1]] = value
  }
  return values
}

async function loadConfig() {
  let fileConfig = {}
  try {
    fileConfig = readConfigFile(await readFile(CONFIG_FILE, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const config = {
    url: process.env.SUPABASE_URL || fileConfig.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY || fileConfig.SUPABASE_PUBLISHABLE_KEY,
    email: process.env.SUPABASE_EMAIL || fileConfig.SUPABASE_EMAIL,
    password: process.env.SUPABASE_PASSWORD || fileConfig.SUPABASE_PASSWORD,
    libraryKey: process.env.LIBRARY_KEY || fileConfig.LIBRARY_KEY,
  }
  for (const [field, value] of Object.entries(config)) {
    assert(value, `Missing ${field}. Set it in .env.drop-import.local or the environment.`)
  }
  assert(TABLE_BY_LIBRARY[config.libraryKey], 'LIBRARY_KEY must be "kass" or "kats".')
  return config
}

function mimeTypeForImage(fileName) {
  return IMAGE_TYPES.get(path.extname(fileName).toLowerCase())
}

function validateFileSignature(buffer, mimeType, fileName) {
  if (mimeType) {
    const valid = mimeType === 'image/png'
      ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : mimeType === 'image/jpeg'
        ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
        : buffer.toString('ascii', 0, 4) === 'RIFF' &&
          buffer.toString('ascii', 8, 12) === 'WEBP'
    assert(valid, `${fileName} does not match its image extension.`)
  } else {
    assert(buffer.toString('ascii', 0, 5) === '%PDF-', `${fileName} is not a PDF.`)
  }
}

async function readAsset(fileName, kind) {
  assert(!/[\\/]/.test(fileName) && fileName !== '.' && fileName !== '..',
    `${fileName} must be directly inside drop-folder/incoming.`)
  const fullPath = path.join(INBOX, fileName)
  const details = await stat(fullPath)
  const imageType = kind === 'cover' ? mimeTypeForImage(fileName) : null
  assert(kind !== 'cover' || imageType, `${fileName} must be a JPG, PNG, or WebP image.`)
  assert(kind !== 'pdf' || path.extname(fileName).toLowerCase() === '.pdf',
    `${fileName} must have a .pdf extension.`)
  assert(details.size <= (kind === 'cover' ? MAX_IMAGE_BYTES : MAX_PDF_BYTES),
    `${fileName} exceeds the ${kind === 'cover' ? '15 MB image' : '50 MB PDF'} limit.`)
  const buffer = await readFile(fullPath)
  validateFileSignature(buffer, imageType, fileName)
  return { buffer, contentType: imageType || 'application/pdf', extension: path.extname(fileName).toLowerCase() }
}

async function findMatchingBook(supabase, table, userId, book) {
  const matches = new Map()
  const lookup = async (field, value) => {
    if (value === undefined || value === null || value === '') return
    const { data, error } = await supabase.from(table)
      .select(LIBRARY_COLUMNS)
      .eq('user_id', userId)
      .eq(field, value)
      .limit(2)
    if (error) throw new Error(`Couldn't look up ${field} "${value}": ${error.message}`)
    assert(data.length < 2, `More than one existing book matches ${field} "${value}".`)
    if (data.length === 1) matches.set(data[0].book_id, data[0])
  }
  await lookup('goodreads_row', book.goodreads_row)
  await lookup('isbn13', book.isbn13)
  await lookup('isbn', book.isbn)

  if (matches.size === 0) {
    let query = supabase.from(table).select(LIBRARY_COLUMNS).eq('user_id', userId)
      .eq('book_title', book.book_title)
    query = book.book_author
      ? query.eq('book_author', book.book_author)
      : query.is('book_author', null)
    const { data, error } = await query.limit(2)
    if (error) throw new Error(`Couldn't match "${book.book_title}": ${error.message}`)
    assert(data.length < 2,
      `More than one existing book matches "${book.book_title}". Add an ISBN or Goodreads row ID to disambiguate.`)
    if (data.length === 1) matches.set(data[0].book_id, data[0])
  }
  assert(matches.size < 2,
    `"${book.book_title}" matches different existing records by Goodreads row ID/ISBN. Resolve the identifiers before importing.`)
  return matches.values().next().value || null
}

function getAssetFile(entry, field) {
  return entry[field] || null
}

async function createClientForImport(config) {
  const client = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: authData, error: authError } = await client.auth.signInWithPassword({
    email: config.email,
    password: config.password,
  })
  if (authError) throw new Error(`Supabase sign-in failed: ${authError.message}`)
  const user = authData.user
  const { data: profile, error: profileError } = await client.from('profiles')
    .select('library_key')
    .eq('id', user.id)
    .single()
  if (profileError) throw new Error(`Couldn't read your library profile: ${profileError.message}`)
  assert(profile.library_key === config.libraryKey,
    `This account is assigned to "${profile.library_key}", not "${config.libraryKey}".`)
  const table = TABLE_BY_LIBRARY[config.libraryKey]
  const { error: schemaError } = await client.from(table).select(LIBRARY_COLUMNS).limit(0)
  if (schemaError) {
    throw new Error(`Library schema is not ready for importing: ${schemaError.message}. Apply the latest kats-library-schema.sql migration first.`)
  }
  return { client, user, table }
}

async function uploadAsset(client, bucket, objectPath, asset) {
  const { error } = await client.storage.from(bucket).upload(objectPath, asset.buffer, {
    contentType: asset.contentType,
    upsert: true,
    cacheControl: '3600',
  })
  if (error) throw new Error(`Storage upload failed for ${objectPath}: ${error.message}`)
}

async function saveImportedBook(client, table, user, entry, existing) {
  const fields = Object.fromEntries(
    IMPORTABLE_BOOK_FIELDS
      .filter((field) => Object.hasOwn(entry, field))
      .map((field) => [field, entry[field]])
  )
  let book = existing
  if (book) {
    if (Object.keys(fields).length) {
      const { data, error } = await client.from(table).update(fields)
        .eq('book_id', book.book_id)
        .eq('user_id', user.id)
        .select(LIBRARY_COLUMNS)
        .single()
      if (error) throw new Error(`Couldn't update "${entry.book_title}": ${error.message}`)
      book = data
    }
  } else {
    const { data, error } = await client.from(table).insert({
      user_id: user.id,
      status: 'unread',
      shelves: [],
      ...fields,
    }).select(LIBRARY_COLUMNS).single()
    if (error) throw new Error(`Couldn't add "${entry.book_title}": ${error.message}`)
    book = data
  }

  if (entry.cover_file) {
    const asset = await readAsset(entry.cover_file, 'cover')
    const objectPath = `${user.id}/${book.book_id}/cover${asset.extension}`
    await uploadAsset(client, 'library-covers', objectPath, asset)
    const coverUrl = client.storage.from('library-covers').getPublicUrl(objectPath).data.publicUrl
    const { data, error } = await client.from(table).update({
      cover_file_name: entry.cover_file,
      cover_url: coverUrl,
    }).eq('book_id', book.book_id).eq('user_id', user.id).select(LIBRARY_COLUMNS).single()
    if (error) throw new Error(`Cover uploaded, but couldn't save its URL for "${entry.book_title}": ${error.message}`)
    book = data
  }
  if (entry.pdf_file) {
    const asset = await readAsset(entry.pdf_file, 'pdf')
    const objectPath = `${user.id}/${book.book_id}/book.pdf`
    await uploadAsset(client, 'library-pdfs', objectPath, asset)
    const { data, error } = await client.from(table).update({
      book_pdf_path: objectPath,
    }).eq('book_id', book.book_id).eq('user_id', user.id).select(LIBRARY_COLUMNS).single()
    if (error) throw new Error(`PDF uploaded, but couldn't save its path for "${entry.book_title}": ${error.message}`)
    book = data
  }
  return book
}

async function confirmImport(plan) {
  console.table(plan.map(({ entry, existing }) => ({
    action: existing ? 'update' : 'add',
    title: entry.book_title,
    author: entry.book_author || '',
    cover: getAssetFile(entry, 'cover_file') || '',
    pdf: getAssetFile(entry, 'pdf_file') || '',
  })))
  const rl = createInterface({ input: stdin, output: stdout })
  try {
    return (await rl.question('Apply these changes to Supabase? [y/N] ')).trim().toLowerCase() === 'y'
  } finally {
    rl.close()
  }
}

async function processManifest() {
  const details = await stat(MANIFEST)
  assert(details.size <= MAX_MANIFEST_BYTES, 'manifest.json exceeds the 1 MB limit.')
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'))
  const books = validateManifest(manifest)
  const config = await loadConfig()
  const { client, user, table } = await createClientForImport(config)

  for (const entry of books) {
    if (entry.cover_file) await readAsset(entry.cover_file, 'cover')
    if (entry.pdf_file) await readAsset(entry.pdf_file, 'pdf')
  }
  const plan = []
  const matchedIds = new Set()
  for (const entry of books) {
    const existing = await findMatchingBook(client, table, user.id, entry)
    if (existing) {
      assert(!matchedIds.has(existing.book_id),
        `Multiple manifest entries match "${existing.book_title}".`)
      matchedIds.add(existing.book_id)
    }
    plan.push({ entry, existing })
  }
  const additions = plan.filter((item) => !item.existing).length
  console.log(`Signed in as ${user.email}; importing into ${table}.`)
  console.log(`${additions} new book(s), ${plan.length - additions} update(s).`)
  if (!(await confirmImport(plan))) {
    console.log('Import cancelled; nothing was written.')
    return false
  }
  for (const { entry, existing } of plan) {
    const book = await saveImportedBook(client, table, user, entry, existing)
    console.log(`Imported "${book.book_title}" (book_id ${book.book_id}).`)
  }
  const processedFolder = path.join(DROP_ROOT, 'processed')
  await mkdir(processedFolder, { recursive: true })
  const archivedManifest = path.join(processedFolder, `manifest-${new Date().toISOString().replaceAll(':', '-')}.json`)
  await rename(MANIFEST, archivedManifest)
  console.log(`Import complete. Manifest archived to ${path.relative(ROOT, archivedManifest)}.`)
  return true
}

async function start() {
  await mkdir(INBOX, { recursive: true })
  await mkdir(path.join(DROP_ROOT, 'processed'), { recursive: true })
  const watchMode = process.argv.includes('--watch')
  if (!watchMode) {
    await processManifest()
    return
  }
  let running = false
  let lastSignature = ''
  let debounce
  const scan = async () => {
    if (running) return
    let current
    try {
      const details = await stat(MANIFEST)
      current = `${details.size}:${details.mtimeMs}`
    } catch (error) {
      if (error.code === 'ENOENT') return
      throw error
    }
    if (current === lastSignature) return
    running = true
    try {
      const processed = await processManifest()
      if (processed) lastSignature = ''
      else lastSignature = current
    } catch (error) {
      lastSignature = current
      console.error(`Import not completed: ${error.message}`)
    } finally {
      running = false
    }
  }
  const watcher = watch(INBOX, (eventType, fileName) => {
    if (fileName && fileName.toString() !== 'manifest.json') return
    clearTimeout(debounce)
    debounce = setTimeout(() => scan().catch((error) =>
      console.error(`Watcher error: ${error.message}`)), 400)
  })
  console.log(`Watching ${path.relative(ROOT, INBOX)} for manifest.json. Add assets first and manifest last. Press Ctrl+C to stop.`)
  await scan()
  process.on('SIGINT', () => {
    clearTimeout(debounce)
    watcher.close()
    process.exit(0)
  })
}

const isMain = process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  start().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
