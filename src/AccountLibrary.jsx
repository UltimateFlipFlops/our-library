import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import { Cover } from './Library'
import {
  displayBookFormat,
  getBookValueRange,
  summarizeBookValues,
} from './bookValues'
import { findGoogleBooksCovers } from './googleBooks'
import { LIBRARY_COLUMNS as COLUMNS, TABLE_BY_LIBRARY } from './librarySchema'
import './Library.css'

async function fetchTable(table) {
  const pageSize = 1000
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(COLUMNS)
      .order('book_id')
      .range(from, from + pageSize - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < pageSize) return rows
  }
}

async function fetchAccountLibrary(libraryKey) {
  const table = TABLE_BY_LIBRARY[libraryKey]
  if (!table) throw new Error('This account has no assigned personal library.')
  return { table, rows: await fetchTable(table) }
}

const normalize = (value) => (value || '').toLocaleLowerCase()

function PersonalDetails({ book, onSave, onClose }) {
  const [chapter, setChapter] = useState('')
  const [pdfLink, setPdfLink] = useState(null)
  const [pdfError, setPdfError] = useState(null)
  const [coverSearch, setCoverSearch] = useState({
    loading: false,
    results: [],
    error: '',
    message: '',
  })
  const [estimate, setEstimate] = useState({
    minimum: book.estimated_value_min ?? '',
    maximum: book.estimated_value_max ?? '',
    source: book.estimated_value_source || '',
    checkedAt: book.estimated_value_checked_at || '',
  })
  const [estimateMessage, setEstimateMessage] = useState('')
  const chapterNotes = book.chapter_notes || {}
  const googleBooksApiKey = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY

  async function searchGoogleBooks() {
    setCoverSearch({ loading: true, results: [], error: '', message: '' })
    try {
      const results = await findGoogleBooksCovers(book, googleBooksApiKey)
      setCoverSearch({
        loading: false,
        results,
        error: results.length ? '' : 'No Google Books covers matched. Try adding an ISBN.',
        message: '',
      })
    } catch (error) {
      setCoverSearch({ loading: false, results: [], error: error.message, message: '' })
    }
  }

  async function selectGoogleBooksCover(result) {
    setCoverSearch((current) => ({ ...current, loading: true, error: '', message: '' }))
    const saved = await onSave(book, { cover_url: result.thumbnail })
    setCoverSearch({
      loading: false,
      results: [],
      error: saved ? '' : 'Could not save this cover.',
      message: saved ? 'Cover updated from Google Books.' : '',
    })
  }

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <Cover
          book={{ title: book.book_title, cover_url: book.cover_url }}
          className="modal-cover"
        />
        <div className="modal-body">
          <h2>{book.book_title}</h2>
          <p className="muted">{book.book_author || 'Unknown author'}</p>
          <p>{book.book_summary || <span className="muted">No summary available</span>}</p>
          <div className="cover-lookup">
            <button
              type="button"
              onClick={searchGoogleBooks}
              disabled={coverSearch.loading || !googleBooksApiKey}
            >
              {!googleBooksApiKey
                ? 'Google Books API key required'
                : coverSearch.loading
                  ? 'Searching...'
                  : book.cover_url ? 'Find a different cover' : 'Find cover with Google Books'}
            </button>
            {!googleBooksApiKey && (
              <p className="muted">
                Add a restricted VITE_GOOGLE_BOOKS_API_KEY to local or GitHub Pages settings to enable cover lookup.
              </p>
            )}
            {coverSearch.error && <p role="alert" className="form-error">{coverSearch.error}</p>}
            {coverSearch.message && <p role="status" className="form-message">{coverSearch.message}</p>}
            {coverSearch.results.length > 0 && (
              <div className="cover-results" aria-label="Google Books cover results">
                {coverSearch.results.map((result) => (
                  <article className="cover-result" key={result.id}>
                    <img src={result.thumbnail} alt="" loading="lazy" />
                    <div>
                      <strong>{result.title}</strong>
                      {result.authors.length > 0 && (
                        <span className="muted">{result.authors.join(', ')}</span>
                      )}
                      {result.publisher && <span className="muted">{result.publisher}</span>}
                      <button
                        type="button"
                        onClick={() => selectGoogleBooksCover(result)}
                        disabled={coverSearch.loading}
                      >
                        Use this cover
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
          {book.book_pdf_path && (
            <div className="shelf-field">
              <button
                type="button"
                onClick={async () => {
                  setPdfLink(null)
                  setPdfError('')
                  const { data, error } = await supabase.storage
                    .from('library-pdfs')
                    .createSignedUrl(book.book_pdf_path, 300)
                  if (error) {
                    setPdfError({
                      path: book.book_pdf_path,
                      message: `Couldn't open this PDF: ${error.message}`,
                    })
                    return
                  }
                  setPdfLink({ path: book.book_pdf_path, url: data.signedUrl })
                }}
              >
                Create secure PDF link
              </button>
              {pdfLink?.path === book.book_pdf_path && (
                <a href={pdfLink.url} target="_blank" rel="noreferrer">
                  Open book PDF
                </a>
              )}
              {pdfError?.path === book.book_pdf_path && (
                <p role="alert" className="form-error">{pdfError.message}</p>
              )}
            </div>
          )}
          <p className="muted">
            {book.chapter_count && <>{book.chapter_count} chapters · </>}
            {book.isbn13 && <>ISBN-13: {book.isbn13} · </>}
            {book.isbn && <>ISBN: {book.isbn} · </>}
            {book.asin && <>ASIN: {book.asin} · </>}
            {book.pages && <>{book.pages} pages · </>}
            {book.format}
          </p>
          <div className="research-links">
            {book.asin && (
              <a
                className="identifier-link"
                href={`https://www.amazon.com/dp/${encodeURIComponent(book.asin)}`}
                target="_blank"
                rel="noreferrer"
              >
                View ASIN
              </a>
            )}
            {book.isbn && (
              <a
                className="identifier-link"
                href={`https://books.google.com/books?vid=ISBN${encodeURIComponent(book.isbn)}`}
                target="_blank"
                rel="noreferrer"
              >
                View ISBN
              </a>
            )}
            {book.isbn13 && (
              <a
                className="identifier-link"
                href={`https://books.google.com/books?vid=ISBN${encodeURIComponent(book.isbn13)}`}
                target="_blank"
                rel="noreferrer"
              >
                View ISBN-13
              </a>
            )}
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(
                `${book.book_title} ${book.book_author || ''} ${book.isbn13 || book.isbn || ''} used book price`
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              Search market value
            </a>
          </div>
          {book.date_pub && <p className="muted">Published {book.date_pub}</p>}
          {book.date_started && <p className="muted">Started {book.date_started}</p>}
          {book.goodreads_date_added && (
            <p className="muted">Added {book.goodreads_date_added}</p>
          )}
          {book.avg_rating && (
            <p className="muted">Goodreads average: ★ {Number(book.avg_rating).toFixed(2)}</p>
          )}
          <label className="shelf-field">
            Chapter count
            <input
              key={`${book.book_id}:${book.chapter_count ?? ''}`}
              type="number"
              min="0"
              step="1"
              defaultValue={book.chapter_count ?? ''}
              placeholder="Not researched"
              onBlur={(event) => {
                const rawValue = event.currentTarget.value
                const value = rawValue === '' ? null : Number(rawValue)
                if (value !== null && (!Number.isInteger(value) || value < 0)) return
                if (value !== book.chapter_count)
                  onSave(book, { chapter_count: value })
              }}
            />
          </label>
          {Number(book.chapter_count) > 0 && (
            <div className="chapter-notes">
              <label className="shelf-field">
                Notes by chapter
                <select
                  value={chapter}
                  onChange={(event) => setChapter(event.target.value)}
                >
                  <option value="">Select a chapter</option>
                  {Array.from({ length: Number(book.chapter_count) }, (_, index) => (
                    <option value={index + 1} key={index + 1}>
                      Chapter {index + 1}
                    </option>
                  ))}
                </select>
              </label>
              {chapter && (
                <label className="shelf-field">
                  Notes for chapter {chapter}
                  <textarea
                    key={`${book.book_id}:${chapter}`}
                    rows={4}
                    defaultValue={chapterNotes[chapter] || ''}
                    onBlur={(event) => {
                      const note = event.currentTarget.value
                      if (note !== (chapterNotes[chapter] || '')) {
                        const nextNotes = { ...chapterNotes }
                        if (note) nextNotes[chapter] = note
                        else delete nextNotes[chapter]
                        onSave(book, { chapter_notes: nextNotes })
                      }
                    }}
                  />
                </label>
              )}
            </div>
          )}
          {book.shelves?.filter((shelf) => shelf.toLocaleLowerCase() !== 'read').length > 0 && (
            <div className="chips">
              {book.shelves
                .filter((shelf) => shelf.toLocaleLowerCase() !== 'read')
                .map((shelf) => (
                <span className="chip" key={shelf}>
                  {shelf}
                </span>
                ))}
            </div>
          )}
          <div className="my-shelf">
            <div className="shelf-label">My reading status</div>
            <div className="segmented">
              {[
                ['unread', 'Not read yet'],
                ['reading', 'Reading'],
                ['read', 'Read'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={book.status === value ? 'active' : ''}
                  onClick={() => onSave(book, { status: value })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="shelf-label" style={{ marginTop: 12 }}>
              My rating
            </div>
            <div className="stars">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  className={rating <= (book.my_rating || 0) ? 'star on' : 'star'}
                  aria-label={`${rating} star${rating > 1 ? 's' : ''}`}
                  onClick={() =>
                    onSave(book, { my_rating: book.my_rating === rating ? null : rating })
                  }
                >
                  ★
                </button>
              ))}
            </div>
            <label className="shelf-field">
              Date read
              <input
                type="date"
                value={book.book_read_at || ''}
                onChange={(event) =>
                  onSave(book, { book_read_at: event.target.value || null })
                }
              />
            </label>
            <label className="shelf-field">
              Current value
              <input
                type="number"
                min="0"
                step="0.01"
                value={book.book_current_value ?? ''}
                onChange={(event) =>
                  onSave(book, {
                    book_current_value:
                      event.target.value === '' ? null : Number(event.target.value),
                  })
                }
              />
            </label>
            <div className="shelf-field">
              <div>Estimated value range</div>
              <div className="estimate-fields">
                <label>
                  Minimum
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={estimate.minimum}
                    onChange={(event) => {
                      setEstimateMessage('')
                      setEstimate((current) => ({ ...current, minimum: event.target.value }))
                    }}
                  />
                </label>
                <label>
                  Maximum
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={estimate.maximum}
                    onChange={(event) => {
                      setEstimateMessage('')
                      setEstimate((current) => ({ ...current, maximum: event.target.value }))
                    }}
                  />
                </label>
              </div>
              <input
                type="url"
                placeholder="Estimate source URL"
                value={estimate.source}
                onChange={(event) => {
                  setEstimateMessage('')
                  setEstimate((current) => ({ ...current, source: event.target.value }))
                }}
              />
              <label>
                Checked on
                <input
                  type="date"
                  value={estimate.checkedAt}
                  onChange={(event) => {
                    setEstimateMessage('')
                    setEstimate((current) => ({ ...current, checkedAt: event.target.value }))
                  }}
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  const minimum = estimate.minimum === '' ? null : Number(estimate.minimum)
                  const maximum = estimate.maximum === '' ? null : Number(estimate.maximum)
                  if (
                    (minimum !== null && minimum < 0) ||
                    (maximum !== null && maximum < 0) ||
                    (minimum !== null && maximum !== null && maximum < minimum)
                  ) {
                    setEstimateMessage('Enter a non-negative range where the maximum is at least the minimum.')
                    return
                  }
                  setEstimateMessage('')
                  const saved = await onSave(book, {
                    estimated_value_min: minimum,
                    estimated_value_max: maximum,
                    estimated_value_source: estimate.source.trim() || null,
                    estimated_value_checked_at: estimate.checkedAt || null,
                  })
                  setEstimateMessage(saved ? 'Value range saved.' : '')
                }}
              >
                Save estimate
              </button>
              {estimateMessage && (
                <span role={estimateMessage === 'Value range saved.' ? 'status' : 'alert'}>
                  {estimateMessage}
                </span>
              )}
            </div>
            <label className="shelf-field">
              My notes
              <textarea
                key={`${book.book_id}:${book.book_notes || ''}`}
                rows={3}
                defaultValue={book.book_notes || ''}
                onBlur={(event) => {
                  if (event.currentTarget.value !== (book.book_notes || ''))
                    onSave(book, { book_notes: event.currentTarget.value })
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}

function AddBookForm({ userId, table, onAdded, onCancel }) {
  const [values, setValues] = useState({
    book_title: '',
    book_author: '',
    isbn: '',
    isbn13: '',
    asin: '',
    pages: '',
    format: '',
    chapter_count: '',
    cover_url: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const payload = {
      user_id: userId,
      book_title: values.book_title.trim(),
      book_author: values.book_author.trim() || null,
      isbn: values.isbn.trim() || null,
      isbn13: values.isbn13.trim() || null,
      asin: values.asin.trim() || null,
      pages: values.pages === '' ? null : Number(values.pages),
      format: values.format.trim() || null,
      chapter_count: values.chapter_count === '' ? null : Number(values.chapter_count),
      cover_url: values.cover_url.trim() || null,
      status: 'unread',
    }
    const { data, error: insertError } = await supabase
      .from(table)
      .insert(payload)
      .select(COLUMNS)
      .single()
    setBusy(false)
    if (insertError) {
      setError(`Couldn't add this book: ${insertError.message}`)
      return
    }
    onAdded(data)
  }

  function field(name, label, options = {}) {
    return (
      <label className="shelf-field" key={name}>
        {label}
        <input
          {...options}
          value={values[name]}
          onChange={(event) =>
            setValues((current) => ({ ...current, [name]: event.target.value }))
          }
        />
      </label>
    )
  }

  return (
    <form className="add-book-form" onSubmit={submit}>
      <h3>Add a book</h3>
      {field('book_title', 'Title', { required: true, maxLength: 300 })}
      {field('book_author', 'Author', { maxLength: 200 })}
      <div className="estimate-fields">
        {field('isbn', 'ISBN', { maxLength: 20 })}
        {field('isbn13', 'ISBN-13', { maxLength: 20 })}
      </div>
      <div className="estimate-fields">
        {field('asin', 'ASIN', { maxLength: 20 })}
        {field('pages', 'Pages', { type: 'number', min: 1, step: 1 })}
      </div>
      <div className="estimate-fields">
        {field('format', 'Format', { maxLength: 80 })}
        {field('chapter_count', 'Chapter count', { type: 'number', min: 0, step: 1 })}
      </div>
      {field('cover_url', 'Cover image URL', { type: 'url' })}
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="form-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Adding...' : 'Add book'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </form>
  )
}

function BookValues({ books, onSelect }) {
  const [format, setFormat] = useState('')
  const [shelf, setShelf] = useState('')
  const [status, setStatus] = useState('')
  const [groupBy, setGroupBy] = useState('format')
  const formats = [...new Set(
    books.map((book) => displayBookFormat(book.format)).filter(Boolean)
  )].sort()
  const shelves = [...new Set(books.flatMap((book) => book.shelves || []))].sort()
  const filtered = books.filter((book) =>
    (!format || displayBookFormat(book.format) === format) &&
    (!shelf || (book.shelves || []).includes(shelf)) &&
    (!status || book.status === status)
  )
  const { groups, total } = summarizeBookValues(filtered, groupBy)
  const formatMoney = (value) => `$${value.toFixed(2)}`

  return (
    <section>
      <h2>Book values</h2>
      <p className="muted">
        Totals sum saved estimate ranges for matching books. Books without a complete range are unvalued; books with multiple shelves appear in each matching shelf group.
      </p>
      <div className="library-toolbar">
        <select value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="">All formats</option>
          {formats.map((item) => (
            <option value={item} key={item}>{displayBookFormat(item)}</option>
          ))}
        </select>
        <select value={shelf} onChange={(event) => setShelf(event.target.value)}>
          <option value="">All shelves</option>
          {shelves.map((item) => <option value={item} key={item}>{item}</option>)}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Any reading status</option>
          <option value="unread">Not read yet</option>
          <option value="reading">Currently reading</option>
          <option value="read">Read</option>
        </select>
        <select value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>
          <option value="format">Group by format</option>
          <option value="shelf">Group by shelf</option>
          <option value="status">Group by reading status</option>
        </select>
      </div>
      <p className="muted">Matching books: {filtered.length}</p>
      {groups.length === 0 ? (
        <p className="muted">No books match these filters.</p>
      ) : (
        <div className="values-grid">
          {groups.map((group) => (
            <article className="value-card" key={group.label}>
              <h3>{group.label}</h3>
              <p>{group.books} books · {group.valued} with numeric values</p>
              <strong>
                {group.valued
                  ? `${formatMoney(group.minimum)}–${formatMoney(group.maximum)}`
                  : 'No estimates yet'}
              </strong>
            </article>
          ))}
        </div>
      )}
      <div className="value-book-list">
        {filtered.map((book) => {
          const range = getBookValueRange(book)
          return (
            <button type="button" key={book.book_id} onClick={() => onSelect(book)}>
              <span>{book.book_title}</span>
              <span>
                {range
                  ? `${formatMoney(range.minimum)}–${formatMoney(range.maximum)}`
                  : 'No estimate'}
              </span>
            </button>
          )
        })}
      </div>
      <article className="value-card value-total">
        <h3>Total estimated value range</h3>
        <p>{total.valued} of {filtered.length} matching books have numeric values.</p>
        <strong>{formatMoney(total.minimum)}–{formatMoney(total.maximum)}</strong>
      </article>
    </section>
  )
}

function UpcomingReleases({ userId }) {
  const [releases, setReleases] = useState([])
  const [values, setValues] = useState({
    book_title: '',
    book_author: '',
    isbn: '',
    date_ordered: '',
    ordered_from: '',
    release_date: '',
    special_edition: false,
    notes: '',
  })
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('account_book_releases')
      .select('release_id, book_title, book_author, isbn, date_ordered, ordered_from, release_date, special_edition, notes')
      .eq('user_id', userId)
      .order('release_date', { ascending: true, nullsFirst: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) setError(`Couldn't load upcoming releases: ${fetchError.message}`)
        else setReleases(data || [])
        setLoaded(true)
      })
    return () => { cancelled = true }
  }, [userId])

  async function addRelease(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const payload = {
      ...values,
      user_id: userId,
      book_title: values.book_title.trim(),
      book_author: values.book_author.trim() || null,
      isbn: values.isbn.trim() || null,
      date_ordered: values.date_ordered || null,
      ordered_from: values.ordered_from.trim() || null,
      release_date: values.release_date || null,
      notes: values.notes.trim() || null,
    }
    const { data, error: insertError } = await supabase
      .from('account_book_releases')
      .insert(payload)
      .select('release_id, book_title, book_author, isbn, date_ordered, ordered_from, release_date, special_edition, notes')
      .single()
    setBusy(false)
    if (insertError) {
      setError(`Couldn't add this release: ${insertError.message}`)
      return
    }
    setReleases((current) =>
      [...current, data].sort((a, b) => (a.release_date || '9999').localeCompare(b.release_date || '9999'))
    )
    setValues({
      book_title: '', book_author: '', isbn: '', date_ordered: '',
      ordered_from: '', release_date: '', special_edition: false, notes: '',
    })
    setShowForm(false)
  }

  async function removeRelease(releaseId) {
    if (!window.confirm('Remove this upcoming release?')) return
    const { error: deleteError } = await supabase
      .from('account_book_releases')
      .delete()
      .eq('release_id', releaseId)
    if (deleteError) {
      setError(`Couldn't remove this release: ${deleteError.message}`)
      return
    }
    setReleases((current) => current.filter((release) => release.release_id !== releaseId))
  }

  function field(name, label, options = {}) {
    return (
      <label className="shelf-field" key={name}>
        {label}
        <input
          {...options}
          value={values[name]}
          onChange={(event) =>
            setValues((current) => ({ ...current, [name]: event.target.value }))
          }
        />
      </label>
    )
  }

  return (
    <section>
      <div className="section-heading">
        <h2>Upcoming releases</h2>
        <button type="button" onClick={() => setShowForm((current) => !current)}>
          {showForm ? 'Cancel' : 'Add release'}
        </button>
      </div>
      {error && <p role="alert" className="form-error">{error}</p>}
      {!loaded && <p className="muted">Loading upcoming releases...</p>}
      {showForm && (
        <form className="add-book-form" onSubmit={addRelease}>
          {field('book_title', 'Title', { required: true, maxLength: 300 })}
          {field('book_author', 'Author', { maxLength: 200 })}
          {field('isbn', 'ISBN', { maxLength: 20 })}
          <div className="estimate-fields">
            {field('date_ordered', 'Date ordered', { type: 'date' })}
            {field('release_date', 'Release date', { type: 'date' })}
          </div>
          {field('ordered_from', 'Ordered from', { maxLength: 200 })}
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={values.special_edition}
              onChange={(event) =>
                setValues((current) => ({ ...current, special_edition: event.target.checked }))
              }
            />
            Special edition
          </label>
          <label className="shelf-field">
            Notes
            <textarea
              rows={3}
              value={values.notes}
              onChange={(event) =>
                setValues((current) => ({ ...current, notes: event.target.value }))
              }
            />
          </label>
          <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save release'}</button>
        </form>
      )}
      {loaded && !error && releases.length === 0 ? (
        <p className="muted">No upcoming releases added yet.</p>
      ) : loaded && releases.length > 0 ? (
        <div className="release-list">
          {releases.map((release) => (
            <article className="release-card" key={release.release_id}>
              <div>
                <h3>{release.book_title}</h3>
                {release.book_author && <p className="muted">{release.book_author}</p>}
                <p>
                  {release.release_date ? `Release ${release.release_date}` : 'Release date unknown'}
                  {release.date_ordered ? ` · Ordered ${release.date_ordered}` : ''}
                  {release.ordered_from ? ` · From ${release.ordered_from}` : ''}
                </p>
                {release.special_edition && <span className="chip">Special edition</span>}
                {release.isbn && <p className="muted">ISBN: {release.isbn}</p>}
                {release.notes && <p>{release.notes}</p>}
              </div>
              <button type="button" onClick={() => removeRelease(release.release_id)}>Remove</button>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  )
}

export default function AccountLibrary({ libraryKey, userId }) {
  const [table, setTable] = useState('')
  const [books, setBooks] = useState([])
  const [loadedAccount, setLoadedAccount] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState('')
  const [format, setFormat] = useState('')
  const [status, setStatus] = useState('')
  const [ratingMin, setRatingMin] = useState('')
  const [sort, setSort] = useState('title')
  const [selected, setSelected] = useState(null)
  const [section, setSection] = useState('books')
  const [addingBook, setAddingBook] = useState(false)
  const accountKey = `${userId}:${libraryKey}`
  const loading = Boolean(libraryKey) && loadedAccount !== accountKey

  useEffect(() => {
    let cancelled = false
    if (!libraryKey) return
    fetchAccountLibrary(libraryKey)
      .then((result) => {
        if (cancelled) return
        setTable(result.table)
        setBooks(result.rows)
        setSelected(null)
        setError('')
        setLoadedAccount(accountKey)
      })
      .catch((cause) => {
        if (cancelled) return
        setError(cause.message)
        setLoadedAccount(accountKey)
      })
    return () => {
      cancelled = true
    }
  }, [accountKey, libraryKey])

  const shelves = useMemo(
    () => [...new Set(books.flatMap((book) => book.shelves || []))].sort(),
    [books]
  )
  const formats = useMemo(
    () => [...new Set(books.map((book) => book.format).filter(Boolean))].sort(),
    [books]
  )
  const shown = useMemo(() => {
    const term = normalize(query.trim())
    const minimum = Number(ratingMin) || 0
    const filtered = books.filter((book) => {
      const searchable = normalize(
        `${book.book_title} ${book.book_author || ''} ${book.isbn || ''} ${book.isbn13 || ''} ${book.asin || ''}`
      )
      if (term && !searchable.includes(term)) return false
      if (shelf && !(book.shelves || []).includes(shelf)) return false
      if (format && book.format !== format) return false
      if (status && book.status !== status) return false
      if (minimum && Number(book.avg_rating || 0) < minimum) return false
      return true
    })
    const sorters = {
      title: (a, b) => a.book_title.localeCompare(b.book_title),
      author: (a, b) => (a.book_author || '').localeCompare(b.book_author || ''),
      rating: (a, b) => Number(b.avg_rating || 0) - Number(a.avg_rating || 0),
      added: (a, b) =>
        (b.goodreads_date_added || '').localeCompare(a.goodreads_date_added || ''),
    }
    return filtered.sort(sorters[sort])
  }, [books, query, shelf, format, status, ratingMin, sort])

  async function saveBook(book, changes) {
    setNotice('')
    const previous = book
    const optimistic = { ...book, ...changes }
    setBooks((current) =>
      current.map((item) => (item.book_id === book.book_id ? optimistic : item))
    )
    setSelected((current) =>
      current?.book_id === book.book_id ? optimistic : current
    )
    const { data, error: saveError } = await supabase
      .from(table)
      .update(changes)
      .eq('book_id', book.book_id)
      .select(COLUMNS)
      .maybeSingle()
    if (saveError || !data) {
      setBooks((current) =>
        current.map((item) => (item.book_id === book.book_id ? previous : item))
      )
      setSelected((current) =>
        current?.book_id === book.book_id ? previous : current
      )
      setNotice(
        `Couldn't save this book${saveError ? `: ${saveError.message}` : ': no row was updated.'}`
      )
      return false
    }
    setBooks((current) =>
      current.map((item) => (item.book_id === book.book_id ? data : item))
    )
    setSelected((current) => (current?.book_id === book.book_id ? data : current))
    return true
  }

  const hasFilters = query || shelf || format || status || ratingMin

  if (!libraryKey) {
    return (
      <p className="muted" style={{ textAlign: 'center' }}>
        This account has not been assigned a personal library yet.
      </p>
    )
  }
  if (loading) return <p>Loading your personal library...</p>
  if (error) return <p style={{ color: 'tomato', textAlign: 'center' }}>{error}</p>

  return (
    <div>
      <h2 style={{ textAlign: 'center' }}>
        {libraryKey === 'kats' ? "Kat's Library" : "KK's Library"}
      </h2>
      <div className="section-tabs">
        <button
          type="button"
          className={section === 'books' ? 'active' : ''}
          onClick={() => setSection('books')}
        >
          My books
        </button>
        <button
          type="button"
          className={section === 'values' ? 'active' : ''}
          onClick={() => setSection('values')}
        >
          Book values
        </button>
        <button
          type="button"
          className={section === 'releases' ? 'active' : ''}
          onClick={() => setSection('releases')}
        >
          Upcoming releases
        </button>
      </div>
      {notice && (
        <p
          role={notice.startsWith("Couldn't") ? 'alert' : 'status'}
          className="form-message"
          style={{ color: notice.startsWith("Couldn't") ? '#ff8a80' : '#9de3a1' }}
        >
          {notice}
        </p>
      )}
      {section === 'books' && (
        <>
      <div className="section-heading">
        <h3>Library entries</h3>
        <button type="button" onClick={() => setAddingBook((current) => !current)}>
          {addingBook ? 'Cancel' : 'Add book'}
        </button>
      </div>
      {addingBook && (
        <AddBookForm
          userId={userId}
          table={table}
          onCancel={() => setAddingBook(false)}
          onAdded={(book) => {
            setBooks((current) => [...current, book])
            setAddingBook(false)
            setNotice('Book added to your library.')
          }}
        />
      )}
      <div className="library-toolbar">
        <input
          type="search"
          placeholder="Search title, author, ISBN, or ASIN"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select value={shelf} onChange={(event) => setShelf(event.target.value)}>
          <option value="">All shelves</option>
          {shelves.map((value) => (
            <option value={value} key={value}>{value}</option>
          ))}
        </select>
        <select value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="">All formats</option>
          {formats.map((value) => (
            <option value={value} key={value}>{value}</option>
          ))}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Any reading status</option>
          <option value="unread">Not read yet</option>
          <option value="reading">Currently reading</option>
          <option value="read">Read</option>
        </select>
        <select value={ratingMin} onChange={(event) => setRatingMin(event.target.value)}>
          <option value="">Any Goodreads rating</option>
          <option value="3">3.0+ stars</option>
          <option value="3.5">3.5+ stars</option>
          <option value="4">4.0+ stars</option>
          <option value="4.5">4.5+ stars</option>
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="title">Sort: Title</option>
          <option value="author">Sort: Author</option>
          <option value="rating">Sort: Goodreads rating</option>
          <option value="added">Sort: Date added</option>
        </select>
        {hasFilters && (
          <button
            className="clear-filters"
            onClick={() => {
              setQuery('')
              setShelf('')
              setFormat('')
              setStatus('')
              setRatingMin('')
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <p className="muted" style={{ textAlign: 'center' }}>
        Showing {shown.length} of {books.length} books
      </p>
      {shown.length === 0 ? (
        <p className="muted" style={{ textAlign: 'center' }}>
          {books.length ? 'No books match these filters.' : 'No books are assigned to this account yet.'}
        </p>
      ) : (
        <div className="book-grid">
          {shown.map((book) => (
            <button
              key={book.book_id}
              className="book-card"
              onClick={() => setSelected(book)}
            >
              <div className="cover-wrap">
                <Cover
                  book={{ title: book.book_title, cover_url: book.cover_url }}
                />
                {book.status === 'read' && (
                  <span className="badge badge-read">✓ Read</span>
                )}
                {book.status === 'reading' && (
                  <span className="badge badge-reading">Reading</span>
                )}
              </div>
              <div className="book-title">{book.book_title}</div>
              <div className="book-author muted">{book.book_author}</div>
            </button>
          ))}
        </div>
      )}
      {selected && (
        <PersonalDetails
          book={selected}
          onSave={saveBook}
          onClose={() => setSelected(null)}
        />
      )}
        </>
      )}
      {section === 'values' && (
        <BookValues books={books} onSelect={setSelected} />
      )}
      {section === 'releases' && (
        <UpcomingReleases key={userId} userId={userId} />
      )}
    </div>
  )
}
