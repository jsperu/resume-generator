import { describe, expect, it } from 'vitest'
import { messages } from '@/i18n/ui'
import { describeIssues, describeRepairs } from './import'

const fr = messages.fr

describe('import helpers', () => {
  it('formate chaque code d’adaptation', () => {
    const lines = describeRepairs([
      { code: 'json-resume' },
      { code: 'skills-array', count: 3 },
      { code: 'skills-levels', count: 2, items: ['Expert', 'Avancé'] },
      { code: 'date-normalized', count: 1 },
      { code: 'work-company', count: 2 },
      { code: 'ignored-sections', items: ['projects'] },
    ], fr)
    expect(lines).toHaveLength(6)
    expect(lines[1]).toContain('3 catégories')
    expect(lines[2]).toContain('Expert, Avancé')
    expect(lines[5]).toContain('projects')
  })

  it('retombe sur un libellé générique pour un code inconnu', () => {
    expect(describeRepairs([{ code: 'mystere' }], fr)).toEqual(['Adaptation « mystere ».'])
  })

  it('traduit les refus d’import', () => {
    expect(describeIssues([{ code: 'root' }], fr)).toEqual([fr.importer.issues.root])
    expect(describeIssues([{ code: 'not-resume' }], fr)).toEqual([fr.importer.issues.notResume])
  })
})
