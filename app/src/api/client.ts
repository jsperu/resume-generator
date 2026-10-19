import type { CvLang, CvTheme, Resume } from '@/lib/cv'
import type { AdaptedResume, ImportIssue, Repair } from '@/lib/import'

export class ApiError extends Error {
  status: number
  errors?: string[]

  constructor(message: string, status: number, errors?: string[]) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  if (!text) return {}
  return JSON.parse(text) as Record<string, unknown>
}

export async function fetchExample(): Promise<Resume> {
  const response = await fetch('/api/example')
  if (!response.ok) throw new ApiError('example', response.status)
  return response.json() as Promise<Resume>
}

export async function validateResume(data: unknown): Promise<string[]> {
  const response = await fetch('/api/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ data }),
  })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(String(payload.error || 'validate'), response.status, payload.errors as string[] | undefined)
  }
  return Array.isArray(payload.errors) ? payload.errors.filter((item): item is string => typeof item === 'string') : []
}

function asRepairs(value: unknown): Repair[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const code = (item as { code?: unknown }).code
    if (typeof code !== 'string') return []
    const count = (item as { count?: unknown }).count
    const items = (item as { items?: unknown }).items
    return [{
      code,
      ...(typeof count === 'number' ? { count } : {}),
      ...(Array.isArray(items) ? { items: items.filter((entry): entry is string => typeof entry === 'string') } : {}),
    }]
  })
}

function asIssues(value: unknown): ImportIssue[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const code = (item as { code?: unknown }).code
    return typeof code === 'string' ? [{ code }] : []
  })
}

async function postImport(body: unknown): Promise<AdaptedResume> {
  const response = await fetch('/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await readJson(response)
  if (!response.ok) throw new ApiError('import', response.status)
  return {
    data: (payload.data ?? {}) as Resume,
    source: typeof payload.source === 'string' ? payload.source : 'unknown',
    repairs: asRepairs(payload.repairs),
    errors: asIssues(payload.errors),
  }
}

export async function adaptResume(data: unknown, lang: CvLang): Promise<AdaptedResume> {
  return postImport({ data, lang })
}

/** Analyse un texte Markdown côté serveur, puis renvoie la même forme adaptée. */
export async function adaptText(text: string, lang: CvLang): Promise<AdaptedResume> {
  return postImport({ text, lang })
}

export async function previewResume(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<{ html: string, errors: string[] }> {
  const response = await fetch('/api/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ data, lang, accent, theme }),
  })
  const payload = await readJson(response)
  if (!response.ok) throw new ApiError(String(payload.error || 'preview'), response.status)
  return {
    html: typeof payload.html === 'string' ? payload.html : '',
    errors: Array.isArray(payload.errors) ? payload.errors.filter((item): item is string => typeof item === 'string') : [],
  }
}

export interface AiAnalysis {
  strengths: string[]
  issues: string[]
  atsGaps: string[]
  missingMetrics: string[]
}

export interface AiStatus {
  ready: boolean
  provider: string
  code: string | null
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export async function fetchAiStatus(): Promise<AiStatus> {
  const response = await fetch('/api/ai')
  const payload = await readJson(response)
  if (!response.ok) throw new ApiError(String(payload.error || 'ai'), response.status)
  return {
    ready: payload.ready === true,
    provider: typeof payload.provider === 'string' ? payload.provider : '',
    code: typeof payload.code === 'string' ? payload.code : null,
  }
}

/**
 * `instruction` is reserved for a future custom-instruction field. v1 does not send it.
 */
export async function improveSection(body: {
  section: string
  data: unknown
  lang: CvLang
  instruction?: string
}): Promise<{ analysis: AiAnalysis, proposal: unknown }> {
  const response = await fetch('/api/improve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(String(payload.error || 'improve'), response.status)
  }
  const analysis = payload.analysis as Partial<AiAnalysis> | undefined
  return {
    analysis: {
      strengths: asStrings(analysis?.strengths),
      issues: asStrings(analysis?.issues),
      atsGaps: asStrings(analysis?.atsGaps),
      missingMetrics: asStrings(analysis?.missingMetrics),
    },
    proposal: payload.proposal,
  }
}

export async function requestDocument(path: string, data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<Blob> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data, lang, accent, theme }),
  })
  if (!response.ok) {
    let errors: string[] | undefined
    try {
      const payload = await response.json() as { errors?: string[] }
      errors = Array.isArray(payload.errors) ? payload.errors : undefined
    } catch {
      errors = undefined
    }
    throw new ApiError(path, response.status, errors)
  }
  return response.blob()
}

export async function requestPdf(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<Blob> {
  const response = await fetch('/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/pdf' },
    body: JSON.stringify({ data, lang, accent, theme }),
  })
  if (!response.ok) {
    let errors: string[] | undefined
    try {
      const payload = await response.json() as { errors?: string[] }
      errors = Array.isArray(payload.errors) ? payload.errors : undefined
    } catch {
      errors = undefined
    }
    throw new ApiError('pdf', response.status, errors)
  }
  return response.blob()
}
