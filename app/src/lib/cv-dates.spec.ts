import { describe, expect, it } from 'vitest'
import {
  clampCvDate,
  dateSortValue,
  formatCvDate,
  formatCvDateRange,
  isDateRangeValid,
  parseCvDate,
  sortCertificatesByRecency,
  sortEducationByRecency,
  sortWorkByRecency,
} from '@/lib/cv'

describe('parseCvDate / formatCvDate', () => {
  it('parse AAAA et AAAA-MM', () => {
    expect(parseCvDate('2022')).toEqual({ year: 2022, month: null })
    expect(parseCvDate('2022-03')).toEqual({ year: 2022, month: 3 })
    expect(parseCvDate('')).toBeNull()
    expect(parseCvDate('2022-13')).toBeNull()
  })

  it('formate année et mois', () => {
    expect(formatCvDate(2022, null)).toBe('2022')
    expect(formatCvDate(2022, 3)).toBe('2022-03')
  })
})

describe('plages de dates', () => {
  it('autorise fin vide et refuse début > fin', () => {
    expect(isDateRangeValid('2020-01', '')).toBe(true)
    expect(isDateRangeValid('2020-01', '2021-06')).toBe(true)
    expect(isDateRangeValid('2022-01', '2021-06')).toBe(false)
  })

  it('clamp dans les bornes', () => {
    expect(clampCvDate('2023-01', '2020-01', '2022-06')).toBe('2022-06')
    expect(clampCvDate('2019-01', '2020-01', '2022-06')).toBe('2020-01')
  })
})

describe('tri par récence', () => {
  it('place le poste en cours en premier puis les plus récents', () => {
    const sorted = sortWorkByRecency([
      { position: 'Old', name: '', location: '', startDate: '2015-01', endDate: '2018-01', summary: '', highlights: [] },
      { position: 'Current', name: '', location: '', startDate: '2022-01', endDate: '', summary: '', highlights: [] },
      { position: 'Mid', name: '', location: '', startDate: '2019-01', endDate: '2021-06', summary: '', highlights: [] },
      { position: 'Blank', name: '', location: '', startDate: '', endDate: '', summary: '', highlights: [] },
    ])
    expect(sorted.map((item) => item.position)).toEqual(['Current', 'Mid', 'Old', 'Blank'])
  })

  it('trie formations et certifications', () => {
    expect(sortEducationByRecency([
      { institution: 'A', studyType: '', area: '', startDate: '2010-01', endDate: '2012-01', courses: [] },
      { institution: 'B', studyType: '', area: '', startDate: '2018-01', endDate: '', courses: [] },
    ]).map((item) => item.institution)).toEqual(['B', 'A'])

    expect(sortCertificatesByRecency([
      { name: 'Old', issuer: '', date: '2019' },
      { name: 'New', issuer: '', date: '2023-06' },
    ]).map((item) => item.name)).toEqual(['New', 'Old'])
  })

  it('classe AAAA-MM au-dessus de AAAA seule pour la même année', () => {
    expect(dateSortValue('2022-03')).toBeGreaterThan(dateSortValue('2022'))
  })

  it('formate une plage lisible', () => {
    expect(formatCvDateRange('2022-03', '', 'Présent')).toBe('03/2022 – Présent')
    expect(formatCvDateRange('2018-01', '2022-02', 'Présent')).toBe('01/2018 – 02/2022')
    expect(formatCvDateRange('', '', 'Présent')).toBe('')
  })
})
