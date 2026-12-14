const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes'

function normalizeIsbn(value) {
  return value?.replace(/[\s-]/g, '') || ''
}

export function getGoogleBooksQueries(book) {
  const identifiers = [...new Set([book.isbn13, book.isbn].map(normalizeIsbn).filter(Boolean))]
  const queries = identifiers.map((isbn) => `isbn:${isbn}`)
  if (book.book_title?.trim()) {
    const title = `intitle:${book.book_title.trim()}`
    const author = book.book_author?.trim()
    queries.push(author ? `${title} inauthor:${author}` : title)
  }
  return [...new Set(queries)]
}

function getSecureThumbnail(value) {
  if (!value) return null
  try {
    const url = new URL(value.replace(/^http:/i, 'https:'))
    const isGoogleHost = ['google.com', 'googleusercontent.com'].some(
      (domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`)
    )
    return url.protocol === 'https:' && isGoogleHost ? url.href : null
  } catch {
    return null
  }
}

export function mapGoogleBooksResponse(payload) {
  return (payload.items || [])
    .map((item) => {
      const info = item.volumeInfo || {}
      const thumbnail = getSecureThumbnail(
        info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail
      )
      if (!thumbnail) return null
      return {
        id: item.id,
        title: info.title || 'Untitled result',
        authors: info.authors || [],
        publisher: info.publisher || '',
        thumbnail,
      }
    })
    .filter(Boolean)
}

export async function findGoogleBooksCovers(book, apiKey, fetcher = fetch) {
  if (!apiKey) throw new Error('Google Books is not configured. Add a Google Books API key first.')
  const queries = getGoogleBooksQueries(book)
  if (queries.length === 0) throw new Error('Add a title or ISBN before searching.')

  for (const query of queries) {
    const url = new URL(GOOGLE_BOOKS_API)
    url.search = new URLSearchParams({
      q: query,
      maxResults: '5',
      printType: 'books',
      key: apiKey,
    })
    const response = await fetcher(url)
    let payload
    try {
      payload = await response.json()
    } catch {
      throw new Error('Google Books returned an unreadable response.')
    }
    if (!response.ok) {
      throw new Error(payload?.error?.message || `Google Books request failed (${response.status}).`)
    }
    if (!payload || typeof payload !== 'object')
      throw new Error('Google Books returned an unreadable response.')
    const results = mapGoogleBooksResponse(payload)
    if (results.length) return results
  }
  return []
}
