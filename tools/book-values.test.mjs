import assert from 'node:assert/strict'
import test from 'node:test'
import {
  displayBookFormat,
  getBookValueRange,
  summarizeBookValues,
} from '../src/bookValues.js'

test('ebook formats display as E-Book', () => {
  assert.equal(displayBookFormat('ebook'), 'E-Book')
  assert.equal(displayBookFormat(' EBOOK '), 'E-Book')
  assert.equal(displayBookFormat('Kindle Edition'), 'Kindle Edition')
})

test('unestimated Kindle and ebook entries contribute numeric zero values', () => {
  const books = [
    { format: 'Kindle Edition' },
    { format: 'ebook' },
    { format: 'Paperback' },
  ]
  const { groups, total } = summarizeBookValues(books, 'format')
  assert.deepEqual(groups.map(({ label, valued, minimum, maximum }) =>
    [label, valued, minimum, maximum]), [
    ['E-Book', 1, 0, 0],
    ['Kindle Edition', 1, 0, 0],
    ['Paperback', 0, 0, 0],
  ])
  assert.deepEqual(getBookValueRange(books[0]), { minimum: 0, maximum: 0 })
  assert.deepEqual(total, { valued: 2, minimum: 0, maximum: 0 })
})

test('total value range counts each filtered book once, even across shelves', () => {
  const { total, groups } = summarizeBookValues([
    { format: 'Paperback', shelves: ['read', 'owned'], estimated_value_min: 5, estimated_value_max: 10 },
    { format: 'Hardcover', shelves: ['owned'], estimated_value_min: null, estimated_value_max: null },
    { format: 'ebook', shelves: ['tbr'], estimated_value_min: 2, estimated_value_max: 4 },
  ], 'shelf')
  assert.deepEqual(total, { valued: 2, minimum: 7, maximum: 14 })
  assert.deepEqual(groups.find(({ label }) => label === 'owned'), {
    label: 'owned',
    books: 2,
    valued: 1,
    minimum: 5,
    maximum: 10,
  })
})
