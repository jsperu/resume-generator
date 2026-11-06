import type { CvLang, CvTheme, Resume } from '@/lib/cv'
import type { AdaptedResume, ImportIssue, Repair } from '@/lib/import'

export class ApiError extends Error {
  status: number
  errors?: string[]
  code?: string
  retryAfter?: number

  constructor(message: string, status: number, errors?: string[], code?: string, retryAfter?: number) {
    super(message)
    this.status = status
    this.errors = errors
    this.code = code
    this.retryAfter = retryAfter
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

export interface AiPreset {
  id: string
  needsKey: boolean
  model: string
  keyUrl: string
}

export interface AiQuota {
  remaining: number | null
  limit: number | null
}

export interface AiSavedKey {
  model: string
  keyConfigured: boolean
  keyHint: string
}

export interface AiStatus {
  ready: boolean
  provider: string
  model: string
  code: string | null
  keyConfigured: boolean
  keyHint: string
  usageToday: number
  quota: AiQuota | null
  redactsPersonalData: boolean
  source: string
  presets: AiPreset[]
  saved: Record<string, AiSavedKey>
}

export interface AiIdentity {
  name: string
  email: string
  phone: string
  url: string
  city: string
  region: string
  postalCode: string
  urls: string[]
  usernames: string[]
  employers: string[]
  locations: string[]
  schools: string[]
  issuers: string[]
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function asPresets(value: unknown): AiPreset[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const record = item as Record<string, unknown>
    if (typeof record.id !== 'string') return []
    return [{
      id: record.id,
      needsKey: record.needsKey === true,
      model: typeof record.model === 'string' ? record.model : '',
      keyUrl: typeof record.keyUrl === 'string' ? record.keyUrl : '',
    }]
  })
}

function asQuota(value: unknown): AiQuota | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const remaining = typeof record.remaining === 'number' ? record.remaining : null
  const limit = typeof record.limit === 'number' ? record.limit : null
  if (remaining == null && limit == null) return null
  return { remaining, limit }
}

function asSaved(value: unknown): Record<string, AiSavedKey> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).flatMap(([id, entry]) => {
    if (!entry || typeof entry !== 'object') return []
    const record = entry as Record<string, unknown>
    return [[id, {
      model: typeof record.model === 'string' ? record.model : '',
      keyConfigured: record.keyConfigured === true,
      keyHint: typeof record.keyHint === 'string' ? record.keyHint : '',
    }]]
  }))
}

function asStatus(payload: Record<string, unknown>): AiStatus {
  return {
    ready: payload.ready === true,
    provider: typeof payload.provider === 'string' ? payload.provider : '',
    model: typeof payload.model === 'string' ? payload.model : '',
    code: typeof payload.code === 'string' ? payload.code : null,
    keyConfigured: payload.keyConfigured === true,
    keyHint: typeof payload.keyHint === 'string' ? payload.keyHint : '',
    usageToday: typeof payload.usageToday === 'number' ? payload.usageToday : 0,
    quota: asQuota(payload.quota),
    redactsPersonalData: payload.redactsPersonalData === true,
    source: typeof payload.source === 'string' ? payload.source : 'default',
    presets: asPresets(payload.presets),
    saved: asSaved(payload.saved),
  }
}

export async function fetchAiStatus(): Promise<AiStatus> {
  const response = await fetch('/api/ai')
  const payload = await readJson(response)
  if (!response.ok) throw new ApiError(String(payload.error || 'ai'), response.status, undefined, typeof payload.code === 'string' ? payload.code : undefined)
  return asStatus(payload)
}

export async function saveAiSettings(body: {
  provider: string
  apiKey?: string
  model?: string
  forget?: boolean
  clearKey?: boolean
}): Promise<AiStatus> {
  const response = await fetch('/api/ai', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(String(payload.error || 'ai'), response.status, undefined, typeof payload.code === 'string' ? payload.code : undefined)
  }
  return asStatus(payload)
}

export async function testAiConnection(body: {
  provider: string
  apiKey?: string
  model?: string
}): Promise<{ ok: boolean, code: string | null, message: string }> {
  const response = await fetch('/api/ai/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(String(payload.error || 'ai'), response.status, undefined, typeof payload.code === 'string' ? payload.code : undefined)
  }
  return {
    ok: payload.ok === true,
    code: typeof payload.code === 'string' ? payload.code : null,
    message: typeof payload.message === 'string' ? payload.message : '',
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
  identity?: AiIdentity
}): Promise<{ analysis: AiAnalysis, proposal: unknown, redacted: boolean }> {
  const response = await fetch('/api/improve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new ApiError(
      String(payload.error || 'improve'),
      response.status,
      undefined,
      typeof payload.code === 'string' ? payload.code : undefined,
      typeof payload.retryAfter === 'number' ? payload.retryAfter : undefined,
    )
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
    redacted: payload.redacted === true,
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
