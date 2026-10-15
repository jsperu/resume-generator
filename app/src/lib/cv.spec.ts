import { describe, expect, it } from 'vitest'
import {
  blankResume,
  categoriesToList,
  currentMonth,
  ensureResumeShape,
  listToCategories,
  moveItem,
  normalizeAccent,
  reorderDirection,
  replaceSkillName,
} from './cv'

describe('cv helpers', () => {
  it('moves an item without mutating the source', () => {
    const source = ['a', 'b', 'c']
    expect(moveItem(source, 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(source, 0, -1)).toEqual(['a', 'b', 'c'])
    expect(source).toEqual(['a', 'b', 'c'])
  })

  it('keeps category order and disambiguates names', () => {
    expect(Object.keys(listToCategories([
      { name: 'B', skills: ['1'] },
      { name: 'A', skills: ['2'] },
    ]))).toEqual(['B', 'A'])
    expect(Object.keys(listToCategories([
      { name: 'Outils', skills: [] },
      { name: ' Outils ', skills: ['x'] },
    ]))).toEqual(['Outils', 'Outils (2)'])
    expect(categoriesToList({ Tools: ['A'], Methods: ['B'] }).map((item) => item.name)).toEqual(['Tools', 'Methods'])
  })

  it('renames an expert skill only when the previous name exists', () => {
    expect(replaceSkillName(['React', 'Vue'], 'React', 'React 19')).toEqual(['React 19', 'Vue'])
    expect(replaceSkillName(['React'], '', 'Vue')).toEqual(['React'])
  })

  it('accepts a hex accent with or without a hash', () => {
    expect(normalizeAccent('#059669')).toBe('#059669')
    expect(normalizeAccent('059669')).toBe('#059669')
    expect(normalizeAccent('#059669; color: red')).toBeNull()
    expect(normalizeAccent('')).toBeNull()
  })

  it('fills a partial resume without dropping unknown blocks', () => {
    const shaped = ensureResumeShape({ projects: [{ name: 'Side' }] } as unknown as ReturnType<typeof blankResume>)
    expect(shaped.basics.location.city).toBe('')
    expect(shaped.skills.categories).toEqual({})
    expect(shaped.work).toEqual([])
    expect((shaped as unknown as { projects: unknown[] }).projects).toHaveLength(1)
  })

  it('ignores alt arrows while typing', () => {
    const input = document.createElement('input')
    const wrap = document.createElement('div')
    wrap.appendChild(input)
    expect(reorderDirection({ altKey: true, key: 'ArrowUp', target: input })).toBeNull()
    expect(reorderDirection({ altKey: true, key: 'ArrowUp', target: wrap })).toBe(-1)
    expect(reorderDirection({ altKey: true, key: 'ArrowDown', target: wrap })).toBe(1)
    expect(reorderDirection({ altKey: false, key: 'ArrowUp', target: wrap })).toBeNull()
  })

  it('formats the current month', () => {
    expect(currentMonth()).toMatch(/^\d{4}-\d{2}$/)
  })
})
