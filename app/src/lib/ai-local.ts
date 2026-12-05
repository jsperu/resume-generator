const STORAGE_KEY = 'resume-generator.ai-byok'

export interface AiLocalEntry {
  apiKey: string
  model: string
}

export interface AiLocalSettings {
  provider: string
  keys: Record<string, AiLocalEntry>
}

function empty(): AiLocalSettings {
  return { provider: 'openai', keys: {} }
}

export function readAiLocal(): AiLocalSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<AiLocalSettings>
    if (!parsed || typeof parsed !== 'object') return empty()
    const keys: Record<string, AiLocalEntry> = {}
    if (parsed.keys && typeof parsed.keys === 'object' && !Array.isArray(parsed.keys)) {
      for (const [id, entry] of Object.entries(parsed.keys)) {
        if (!entry || typeof entry !== 'object') continue
        const apiKey = String((entry as AiLocalEntry).apiKey || '').trim()
        const model = String((entry as AiLocalEntry).model || '').trim()
        if (!apiKey) continue
        keys[String(id).trim().toLowerCase()] = { apiKey, model }
      }
    }
    return {
      provider: String(parsed.provider || 'openai').trim().toLowerCase() || 'openai',
      keys,
    }
  } catch {
    return empty()
  }
}

export function writeAiLocal(settings: AiLocalSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

export function clearAiLocal(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function keyHint(apiKey: string): string {
  const key = String(apiKey || '')
  if (key.length < 4) return ''
  return key.slice(-4)
}

export function credentialsForRequest(settings = readAiLocal()): {
  provider: string
  apiKey?: string
  model?: string
} {
  const provider = settings.provider || 'openai'
  const entry = settings.keys[provider]
  return {
    provider,
    apiKey: entry?.apiKey,
    model: entry?.model,
  }
}
