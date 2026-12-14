export function displayBookFormat(format) {
  return format?.trim().toLocaleLowerCase() === 'ebook' ? 'E-Book' : format
}

export function isNotApplicableBookFormat(format) {
  return ['kindle edition', 'ebook', 'e-book'].includes(format?.trim().toLocaleLowerCase())
}

export function hasCompleteEstimate(book) {
  return book.estimated_value_min != null && book.estimated_value_max != null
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

    if (hasCompleteEstimate(book)) {
      total.valued += 1
      total.minimum += Number(book.estimated_value_min)
      total.maximum += Number(book.estimated_value_max)
    }

    for (const label of labels) {
      const group = groups.get(label) || { books: 0, valued: 0, minimum: 0, maximum: 0 }
      group.books += 1
      if (hasCompleteEstimate(book)) {
        group.valued += 1
        group.minimum += Number(book.estimated_value_min)
        group.maximum += Number(book.estimated_value_max)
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
        notApplicable: groupBy === 'format' && isNotApplicableBookFormat(label),
      })),
  }
}
