export type CvLang = 'fr' | 'en'

export type CvTheme = 'classique' | 'moderne' | 'serif' | 'compact' | 'fil'

export const CV_THEMES: CvTheme[] = ['classique', 'moderne', 'serif', 'compact', 'fil']

export const DEFAULT_THEME: CvTheme = 'classique'

export function isCvTheme(value: unknown): value is CvTheme {
  return typeof value === 'string' && (CV_THEMES as string[]).includes(value)
}

export interface Profile {
  network: string
  url: string
  username?: string
}

export interface Basics {
  name: string
  label: string
  tagline: string
  email: string
  phone: string
  url: string
  summary: string
  location: {
    postalCode: string
    city: string
    region: string
    countryCode: string
  }
  profiles: Profile[]
}

export interface WorkItem {
  position: string
  name: string
  location: string
  startDate: string
  endDate: string
  summary: string
  highlights: string[]
}

export interface EducationItem {
  institution: string
  studyType: string
  area: string
  startDate: string
  endDate: string
  courses: string[]
}

export interface CertificateItem {
  name: string
  issuer: string
  date: string
}

export interface LanguageItem {
  language: string
  fluency: string
}

export interface InterestItem {
  name: string
  keywords: string[]
}

export interface SkillCategory {
  name: string
  skills: string[]
}

export interface Resume {
  basics: Basics
  skills: {
    expert: string[]
    categories: Record<string, string[]>
  }
  work: WorkItem[]
  education: EducationItem[]
  certificates: CertificateItem[]
  languages: LanguageItem[]
  interests: InterestItem[]
}

export function ensureResumeShape(input: Resume | null | undefined): Resume {
  const blank = blankResume()
  const source = input && typeof input === 'object' ? input : blank
  const basics = { ...blank.basics, ...(source.basics ?? {}) }
  basics.location = { ...blank.basics.location, ...(source.basics?.location ?? {}) }
  basics.profiles = Array.isArray(source.basics?.profiles) ? source.basics.profiles : []
  const skills = {
    expert: Array.isArray(source.skills?.expert) ? source.skills.expert : [],
    categories: source.skills?.categories && typeof source.skills.categories === 'object' && !Array.isArray(source.skills.categories)
      ? source.skills.categories
      : {},
  }
  return {
    ...source,
    basics,
    skills,
    work: Array.isArray(source.work) ? source.work : [],
    education: Array.isArray(source.education) ? source.education : [],
    certificates: Array.isArray(source.certificates) ? source.certificates : [],
    languages: Array.isArray(source.languages) ? source.languages : [],
    interests: Array.isArray(source.interests) ? source.interests : [],
  }
}

export function blankResume(): Resume {
  return {
    basics: {
      name: '',
      label: '',
      tagline: '',
      email: '',
      phone: '',
      url: '',
      summary: '',
      location: {
        postalCode: '',
        city: '',
        region: '',
        countryCode: '',
      },
      profiles: [],
    },
    skills: {
      expert: [],
      categories: {},
    },
    work: [],
    education: [],
    certificates: [],
    languages: [],
    interests: [],
  }
}

export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const nextIndex = index + direction
  if (index < 0 || index >= items.length || nextIndex < 0 || nextIndex >= items.length) {
    return items.slice()
  }
  const copy = items.slice()
  const [item] = copy.splice(index, 1)
  copy.splice(nextIndex, 0, item)
  return copy
}

export function categoriesToList(categories: Record<string, string[]> | undefined): SkillCategory[] {
  if (!categories) return []
  return Object.entries(categories).map(([name, skills]) => ({
    name,
    skills: Array.isArray(skills) ? [...skills] : [],
  }))
}

export function listToCategories(list: readonly SkillCategory[]): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  const used = new Set<string>()
  list.forEach((category, index) => {
    const base = category.name.trim() || `— ${index + 1}`
    let name = base
    let suffix = 2
    while (used.has(name)) {
      name = `${base} (${suffix})`
      suffix += 1
    }
    used.add(name)
    out[name] = [...category.skills]
  })
  return out
}

export function replaceSkillName(expert: readonly string[], from: string, to: string): string[] {
  if (!from || from === to) return [...expert]
  return expert.map((skill) => (skill === from ? to : skill))
}

export function normalizeAccent(value: string): string | null {
  const trimmed = value.trim()
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  return /^#[0-9a-fA-F]{6}$/.test(withHash) ? withHash.toLowerCase() : null
}

const itemIds = new WeakMap<object, string>()

export function itemKey(item: object): string {
  const existing = itemIds.get(item)
  if (existing) return existing
  const key = crypto.randomUUID()
  itemIds.set(item, key)
  return key
}

export function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export interface ParsedCvDate {
  year: number
  month: number | null
}

/** Accepte AAAA ou AAAA-MM. */
export function parseCvDate(value: string): ParsedCvDate | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const match = trimmed.match(/^(\d{4})(?:-(\d{2}))?$/)
  if (!match) return null
  const year = Number(match[1])
  if (year < 1900 || year > 2100) return null
  if (!match[2]) return { year, month: null }
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

export function formatCvDate(year: number, month: number | null): string {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return ''
  if (month == null) return String(year)
  if (!Number.isInteger(month) || month < 1 || month > 12) return String(year)
  return `${year}-${String(month).padStart(2, '0')}`
}

/** Affichage court AAAA-MM → MM/AAAA, AAAA → AAAA. */
export function formatCvDateLabel(value: string): string {
  if (!value.trim()) return ''
  const parsed = parseCvDate(value)
  if (!parsed) return value
  return parsed.month == null ? String(parsed.year) : `${String(parsed.month).padStart(2, '0')}/${parsed.year}`
}

export function formatCvDateRange(start: string, end: string, presentLabel: string): string {
  const from = formatCvDateLabel(start)
  if (!start.trim() && !end.trim()) return ''
  const to = end.trim() ? formatCvDateLabel(end) : presentLabel
  if (!from) return to === presentLabel ? '' : to
  return `${from} – ${to}`
}

/** Plus grand = plus récent. Chaîne vide → 0. */
export function dateSortValue(value: string): number {
  const parsed = parseCvDate(value)
  if (!parsed) return 0
  return parsed.year * 100 + (parsed.month ?? 0)
}

export function isDateRangeValid(start: string, end: string): boolean {
  if (!end.trim()) return true
  if (!start.trim()) return true
  return dateSortValue(start) <= dateSortValue(end)
}

/** Clamp `value` dans [min, max] quand ces bornes sont des dates valides. */
export function clampCvDate(value: string, min = '', max = ''): string {
  if (!value.trim()) return value
  let next = value
  if (min.trim() && dateSortValue(next) < dateSortValue(min)) next = min
  if (max.trim() && dateSortValue(next) > dateSortValue(max)) next = max
  return next
}

function compareRecency(
  aOngoing: boolean,
  aPrimary: number,
  aSecondary: number,
  bOngoing: boolean,
  bPrimary: number,
  bSecondary: number,
): number {
  if (aOngoing !== bOngoing) return Number(bOngoing) - Number(aOngoing)
  if (aPrimary !== bPrimary) return bPrimary - aPrimary
  return bSecondary - aSecondary
}

/** En cours (fin vide + début renseigné) d’abord, puis fin, puis début. */
export function sortWorkByRecency(items: readonly WorkItem[]): WorkItem[] {
  return items.slice().sort((a, b) => compareRecency(
    a.endDate === '' && Boolean(a.startDate),
    dateSortValue(a.endDate || a.startDate),
    dateSortValue(a.startDate),
    b.endDate === '' && Boolean(b.startDate),
    dateSortValue(b.endDate || b.startDate),
    dateSortValue(b.startDate),
  ))
}

export function sortEducationByRecency(items: readonly EducationItem[]): EducationItem[] {
  return items.slice().sort((a, b) => compareRecency(
    a.endDate === '' && Boolean(a.startDate),
    dateSortValue(a.endDate || a.startDate),
    dateSortValue(a.startDate),
    b.endDate === '' && Boolean(b.startDate),
    dateSortValue(b.endDate || b.startDate),
    dateSortValue(b.startDate),
  ))
}

export function sortCertificatesByRecency(items: readonly CertificateItem[]): CertificateItem[] {
  return items.slice().sort((a, b) => dateSortValue(b.date) - dateSortValue(a.date))
}

export function reorderDirection(event: {
  altKey: boolean
  key: string
  target: EventTarget | null
}): -1 | 1 | null {
  const target = event.target as HTMLElement | null
  if (!target || typeof target.closest !== 'function') return null
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return null
  if (!event.altKey) return null
  if (event.key === 'ArrowUp') return -1
  if (event.key === 'ArrowDown') return 1
  return null
}
