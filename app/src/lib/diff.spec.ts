import { describe, expect, it } from 'vitest'
import { applyTextDiff, diffText } from './diff'

describe('diffText', () => {
  it('lists changed strings and applies a subset', () => {
    const source = { position: 'Dev', highlights: ['built a thing', 'kept it'] }
    const proposal = { position: 'Developer', highlights: ['Built a thing', 'kept it'] }
    const rows = diffText(source, proposal)
    expect(rows.map((row) => row.path)).toEqual(['position', 'highlights[0]'])

    const partial = applyTextDiff(source, proposal, new Set(['highlights[0]'])) as typeof source
    expect(partial.position).toBe('Dev')
    expect(partial.highlights[0]).toBe('Built a thing')
  })
})
