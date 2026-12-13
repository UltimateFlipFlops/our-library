import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import { Cover } from './Library'
import './Library.css'

const TABLE_BY_LIBRARY = {
  kass: 'kass_library',
  kats: 'kats_library',
}
const COLUMNS = [
  'book_id',
  'goodreads_row',
  'book_title',
  'book_author',
  'book_summary',
  'isbn',
  'isbn13',
  'asin',
  'pages',
  'avg_rating',
  'date_pub',
  'shelves',
  'date_started',
  'book_read_at',
  'goodreads_date_added',
  'format',
  'cover_file_name',
  'cover_url',
  'status',
  'my_rating',
  'book_current_value',
  'book_notes',
].join(',')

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
          <p className="muted">
            {book.isbn13 && <>ISBN-13: {book.isbn13} · </>}
            {book.isbn && <>ISBN: {book.isbn} · </>}
            {book.asin && <>ASIN: {book.asin} · </>}
            {book.pages && <>{book.pages} pages · </>}
            {book.format}
          </p>
          {book.date_pub && <p className="muted">Published {book.date_pub}</p>}
          {book.date_started && <p className="muted">Started {book.date_started}</p>}
          {book.goodreads_date_added && (
            <p className="muted">Added {book.goodreads_date_added}</p>
          )}
          {book.avg_rating && (
            <p className="muted">Goodreads average: ★ {Number(book.avg_rating).toFixed(2)}</p>
          )}
          {book.shelves?.length > 0 && (
            <div className="chips">
              {book.shelves.map((shelf) => (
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

export default function AccountLibrary({ libraryKey }) {
  const [table, setTable] = useState('')
  const [books, setBooks] = useState([])
  const [loadedLibrary, setLoadedLibrary] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState('')
  const [format, setFormat] = useState('')
  const [status, setStatus] = useState('')
  const [ratingMin, setRatingMin] = useState('')
  const [sort, setSort] = useState('title')
  const [selected, setSelected] = useState(null)
  const loading = Boolean(libraryKey) && loadedLibrary !== libraryKey

  useEffect(() => {
    let cancelled = false
    if (!libraryKey) return
    fetchAccountLibrary(libraryKey)
      .then((result) => {
        if (cancelled) return
        setTable(result.table)
        setBooks(result.rows)
        setError('')
        setLoadedLibrary(libraryKey)
      })
      .catch((cause) => {
        if (cancelled) return
        setError(cause.message)
        setLoadedLibrary(libraryKey)
      })
    return () => {
      cancelled = true
    }
  }, [libraryKey])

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
      return
    }
    setBooks((current) =>
      current.map((item) => (item.book_id === book.book_id ? data : item))
    )
    setSelected((current) => (current?.book_id === book.book_id ? data : current))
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
      {notice && <p style={{ color: 'tomato', textAlign: 'center' }}>{notice}</p>}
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
    </div>
  )
}
