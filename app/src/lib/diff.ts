export interface TextDiff {
  path: string
  before: string
  after: string
}

function childPath(prefix: string, key: string) {
  return prefix ? `${prefix}.${key}` : key
}

export function diffText(before: unknown, after: unknown, prefix = ''): TextDiff[] {
  if (typeof before === 'string' || typeof after === 'string') {
    const left = typeof before === 'string' ? before : ''
    const right = typeof after === 'string' ? after : ''
    if (left !== right) return [{ path: prefix || 'value', before: left, after: right }]
    return []
  }

  if (Array.isArray(before) || Array.isArray(after)) {
    const left = Array.isArray(before) ? before : []
    const right = Array.isArray(after) ? after : []
    const rows: TextDiff[] = []
    const length = Math.max(left.length, right.length)
    for (let index = 0; index < length; index += 1) {
      rows.push(...diffText(left[index], right[index], `${prefix}[${index}]`))
    }
    return rows
  }

  if (before && after && typeof before === 'object' && typeof after === 'object') {
    const left = before as Record<string, unknown>
    const right = after as Record<string, unknown>
    const rows: TextDiff[] = []
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      rows.push(...diffText(left[key], right[key], childPath(prefix, key)))
    }
    return rows
  }

  return []
}

function parts(path: string) {
  return path.split(/\.|\[|\]/).filter(Boolean)
}

function readPath(value: unknown, path: string): unknown {
  return parts(path).reduce<unknown>((current, part) => {
    if (current == null || typeof current !== 'object') return undefined
    return (current as Record<string, unknown>)[part]
  }, value)
}

function writePath(value: unknown, path: string, next: string) {
  const keys = parts(path)
  if (!keys.length) return
  let current = value as Record<string, unknown>
  for (let index = 0; index < keys.length - 1; index += 1) {
    const child = current[keys[index]]
    if (child == null || typeof child !== 'object') return
    current = child as Record<string, unknown>
  }
  current[keys[keys.length - 1]] = next
}

/** Copies the selected string leaves from the proposal onto a clone of the source. */
export function applyTextDiff(source: unknown, proposal: unknown, paths: ReadonlySet<string>): unknown {
  const clone = JSON.parse(JSON.stringify(source)) as unknown
  for (const path of paths) {
    const next = readPath(proposal, path)
    if (typeof next === 'string') writePath(clone, path, next)
  }
  return clone
}
