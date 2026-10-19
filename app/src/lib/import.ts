import type { Resume } from '@/lib/cv'
import type { Messages } from '@/i18n/ui'

export interface Repair {
  code: string
  count?: number
  items?: string[]
}

export interface ImportIssue {
  code: string
}

export interface AdaptedResume {
  data: Resume
  source: string
  repairs: Repair[]
  errors: ImportIssue[]
}

/** Traduit les codes d’adaptation renvoyés par /api/import. */
export function describeRepairs(repairs: readonly Repair[], t: Messages): string[] {
  return repairs.map((repair) => {
    switch (repair.code) {
      case 'json-resume':
        return t.importer.jsonResume()
      case 'skills-array':
        return t.importer.skillsArray(repair.count ?? 0)
      case 'skills-levels':
        return t.importer.skillsLevels(repair.count ?? 0, repair.items ?? [])
      case 'date-normalized':
        return t.importer.dateNormalized(repair.count ?? 0)
      case 'tagline-derived':
        return t.importer.taglineDerived()
      case 'tagline-missing':
        return t.importer.taglineMissing()
      case 'name-missing':
        return t.importer.nameMissing()
      case 'location-string':
        return t.importer.locationString()
      case 'work-company':
        return t.importer.workCompany(repair.count ?? 0)
      case 'ignored-sections':
        return t.importer.ignoredSections(repair.items ?? [])
      case 'markdown-parsed':
        return t.importer.markdownParsed()
      case 'sections-detected':
        return t.importer.sectionsDetected(repair.items ?? [])
      default:
        return t.importer.other(repair.code)
    }
  })
}

/** Traduit les raisons d’un refus d’import. */
export function describeIssues(issues: readonly ImportIssue[], t: Messages): string[] {
  return issues.map((issue) => {
    if (issue.code === 'root') return t.importer.issues.root
    if (issue.code === 'not-resume') return t.importer.issues.notResume
    return t.importer.other(issue.code)
  })
}
