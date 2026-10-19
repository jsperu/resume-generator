import { ref } from 'vue'
import { adaptResume, adaptText, validateResume } from '@/api/client'
import { useBanner } from '@/composables/banner'
import { useUi } from '@/composables/useUi'
import { describeIssues, describeRepairs } from '@/lib/import'
import type { CvLang, Resume } from '@/lib/cv'

const MARKDOWN_FILE = /\.(md|markdown|mdown|mkd)$/i

export interface ImportFlowOptions {
  /** Langue du CV au moment de l’import (sert aux libellés de repli). */
  lang: () => CvLang
  /** Appelé quand l’utilisateur confirme (ou qu’aucune adaptation n’est nécessaire). */
  apply: (data: Resume, issues: string[], sourceName: string) => void
}

/**
 * Flux d’import partagé entre l’en-tête de l’éditeur et l’écran d’accueil :
 * lecture du fichier (JSON ou Markdown), adaptation serveur, dialogue de
 * confirmation, puis application. Les erreurs passent par la bannière.
 */
export function useImportFlow(options: ImportFlowOptions) {
  const t = useUi()
  const { show } = useBanner()
  const open = ref(false)
  const repairs = ref<string[]>([])
  const issues = ref<string[]>([])
  const pending = ref<Resume | null>(null)
  const busy = ref(false)
  let sourceName = ''

  async function start(file: File) {
    if (busy.value) return
    busy.value = true
    try {
      const adapted = MARKDOWN_FILE.test(file.name)
        ? await adaptText(await file.text(), options.lang())
        : await adaptJson(file)
      if (!adapted) return

      if (adapted.errors.length) {
        show({ tone: 'error', title: t.value.importInvalid, errors: describeIssues(adapted.errors, t.value) })
        return
      }

      const lines = describeRepairs(adapted.repairs, t.value)
      const validationIssues = await validateResume(adapted.data).catch(() => [] as string[])
      sourceName = file.name.replace(/\.[^.]+$/, '')
      if (lines.length) {
        repairs.value = lines
        issues.value = validationIssues
        pending.value = adapted.data
        open.value = true
        return
      }
      options.apply(adapted.data, validationIssues, sourceName)
    } catch {
      show({ tone: 'error', title: t.value.networkError, errors: [] })
    } finally {
      busy.value = false
    }
  }

  async function adaptJson(file: File) {
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      show({ tone: 'error', title: t.value.importInvalid, errors: [t.value.invalidJson] })
      return null
    }
    return adaptResume(parsed, options.lang())
  }

  function confirm() {
    const data = pending.value
    open.value = false
    pending.value = null
    if (data) options.apply(data, issues.value, sourceName)
  }

  function cancel() {
    open.value = false
    pending.value = null
  }

  return { open, repairs, issues, pending, busy, start, confirm, cancel }
}
