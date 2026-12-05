export type ChangelogSection = {
  heading: string
  items: string[]
}

export type ChangelogRelease = {
  version: string
  href: string | null
  date: string | null
  sections: ChangelogSection[]
}

/** Parse a semantic-release CHANGELOG.md into structured releases. */
export function parseChangelog(markdown: string): ChangelogRelease[] {
  const releases: ChangelogRelease[] = []
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let current: ChangelogRelease | null = null
  let section: ChangelogSection | null = null

  const pushSection = () => {
    if (current && section && (section.items.length || section.heading)) {
      current.sections.push(section)
    }
    section = null
  }

  const pushRelease = () => {
    pushSection()
    if (current) releases.push(current)
    current = null
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    const release = line.match(/^##\s+\[([^\]]+)\]\(([^)]+)\)\s*(?:\(([^)]+)\))?/)
      || line.match(/^##\s+(\d+\.\d+\.\d+)\s*(?:\(([^)]+)\))?/)

    if (release) {
      pushRelease()
      if (release[1] && release[2] && release[0].includes('[')) {
        current = {
          version: release[1],
          href: release[2],
          date: release[3] ?? null,
          sections: [],
        }
      } else {
        current = {
          version: release[1],
          href: null,
          date: release[2] ?? null,
          sections: [],
        }
      }
      continue
    }

    if (!current) continue
    if (/^#\s/.test(line) || line.startsWith('Toutes les évolutions') || line.startsWith('All notable')) {
      continue
    }

    const heading = line.match(/^###\s+(.+)/)
    if (heading) {
      pushSection()
      section = { heading: heading[1].trim(), items: [] }
      continue
    }

    const item = line.match(/^[-*]\s+(.+)/)
    if (item) {
      if (!section) section = { heading: '', items: [] }
      section.items.push(item[1].trim())
    }
  }

  pushRelease()
  return releases
}

/** Strip markdown links to plain label text for display helpers. */
export function stripMdLinks(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
}
