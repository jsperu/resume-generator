import type { CvLang, CvTheme, Resume } from '@/lib/cv'
import type { AdaptedResume } from '@/lib/import'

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

/**
 * Contrat multi-surfaces (web, Tauri, plus tard Capacitor).
 * L’UI ne parle qu’à ce transport — jamais au runtime natif directement.
 */
export interface Transport {
  fetchExample(): Promise<Resume>
  validate(data: unknown): Promise<string[]>
  adaptResume(data: unknown, lang: CvLang): Promise<AdaptedResume>
  adaptText(text: string, lang: CvLang): Promise<AdaptedResume>
  preview(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<{ html: string, errors: string[] }>
  fetchAiStatus(): Promise<AiStatus>
  improveSection(body: {
    section: string
    data: unknown
    lang: CvLang
    instruction?: string
  }): Promise<{ analysis: AiAnalysis, proposal: unknown }>
  requestDocument(path: string, data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<Blob>
  requestPdf(data: Resume, lang: CvLang, accent: string, theme: CvTheme): Promise<Blob>
}
