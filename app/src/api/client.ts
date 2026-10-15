import type { CvLang, Resume } from '@/lib/cv'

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

export async function previewResume(data: Resume, lang: CvLang, accent: string): Promise<{ html: string, errors: string[] }> {
  const response = await fetch('/api/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ data, lang, accent }),
  })
  const payload = await readJson(response)
  if (!response.ok) throw new ApiError(String(payload.error || 'preview'), response.status)
  return {
    html: typeof payload.html === 'string' ? payload.html : '',
    errors: Array.isArray(payload.errors) ? payload.errors.filter((item): item is string => typeof item === 'string') : [],
  }
}

export async function requestPdf(data: Resume, lang: CvLang, accent: string): Promise<Blob> {
  const response = await fetch('/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/pdf' },
    body: JSON.stringify({ data, lang, accent }),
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
