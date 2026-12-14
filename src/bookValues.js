export function displayBookFormat(format) {
  return format?.trim().toLocaleLowerCase() === 'ebook' ? 'E-Book' : format
}

export function isNotApplicableBookFormat(format) {
  return ['kindle edition', 'ebook', 'e-book'].includes(format?.trim().toLocaleLowerCase())
}

export function getBookValueRange(book) {
  if (book.estimated_value_min != null && book.estimated_value_max != null) {
    return {
      minimum: Number(book.estimated_value_min),
      maximum: Number(book.estimated_value_max),
    }
  }
  if (isNotApplicableBookFormat(book.format)) {
    return { minimum: 0, maximum: 0 }
  }
  return null
}

export function summarizeBookValues(books, groupBy) {
  const total = { valued: 0, minimum: 0, maximum: 0 }
  const groups = new Map()

  for (const book of books) {
    let labels
    if (groupBy === 'shelf') {
      labels = book.shelves?.length ? book.shelves : ['No shelf']
    } else if (groupBy === 'format') {
      labels = [displayBookFormat(book.format) || 'No format']
    } else {
      labels = [book[groupBy] || `No ${groupBy}`]
    }

    const range = getBookValueRange(book)
    if (range) {
      total.valued += 1
      total.minimum += range.minimum
      total.maximum += range.maximum
    }

    for (const label of labels) {
      const group = groups.get(label) || { books: 0, valued: 0, minimum: 0, maximum: 0 }
      group.books += 1
      if (range) {
        group.valued += 1
        group.minimum += range.minimum
        group.maximum += range.maximum
      }
      groups.set(label, group)
    }
  }

  return {
    total,
    groups: [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, group]) => ({
        label,
        ...group,
      })),
  }
}
