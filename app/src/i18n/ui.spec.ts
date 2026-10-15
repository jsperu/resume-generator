import { describe, expect, it } from 'vitest'
import { messages } from './ui'

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return prefix ? [prefix] : []
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
}

describe('ui messages', () => {
  it('keeps French and English keys aligned', () => {
    expect(keys(messages.en).sort()).toEqual(keys(messages.fr).sort())
  })
})
