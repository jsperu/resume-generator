import { describe, expect, it } from 'vitest'
import { parseChangelog, stripMdLinks } from './changelog'

const sample = `# Changelog

## [2.10.0](https://github.com/jsperu/resume-generator/compare/v2.9.0...v2.10.0) (2026-11-22)

### Features

* select-all and Enter to accept AI diffs ([#20](https://github.com/jsperu/resume-generator/issues/20))

### Bug Fixes

* align hero copy ([c71e2a0](https://github.com/jsperu/resume-generator/commit/c71e2a0))

## [2.9.0](https://github.com/jsperu/resume-generator/compare/v2.8.0...v2.9.0) (2026-11-22)

### Features

* add Cmd/Ctrl+S save shortcut

Toutes les évolutions notables de ce projet sont consignées ici.
`

describe('parseChangelog', () => {
  it('extrait les releases et sections', () => {
    const releases = parseChangelog(sample)
    expect(releases).toHaveLength(2)
    expect(releases[0].version).toBe('2.10.0')
    expect(releases[0].date).toBe('2026-11-22')
    expect(releases[0].sections.map((s) => s.heading)).toEqual(['Features', 'Bug Fixes'])
    expect(releases[0].sections[0].items[0]).toContain('select-all')
    expect(releases[1].version).toBe('2.9.0')
  })

  it('stripMdLinks retire les URLs', () => {
    expect(stripMdLinks('fix ([#20](https://example.com/20))')).toBe('fix (#20)')
  })
})
