import { computed, onScopeDispose, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { fetchExample, previewResume } from '@/api/client'
import { blankResume, ensureResumeShape, isCvTheme, normalizeAccent, DEFAULT_THEME, type CvLang, type CvTheme, type Resume } from '@/lib/cv'
import type { UiLang } from '@/i18n/ui'

const STORAGE_KEY = 'resume-generator.variants'
const UI_KEY = 'resume-generator.uiLang'
export const DEFAULT_ACCENT = '#1f2937'

export interface Variant {
  id: string
  name: string
  updatedAt: string
  lang: CvLang
  accent: string
  theme: CvTheme
  data: Resume
}

interface StoredState {
  variants?: Variant[]
  activeId?: string
}

function newId() {
  return crypto.randomUUID()
}

function cloneResume(data: Resume): Resume {
  return ensureResumeShape(JSON.parse(JSON.stringify(data)) as Resume)
}

function sanitizeVariant(input: Variant): Variant {
  const accent = normalizeAccent(input.accent || '') ?? DEFAULT_ACCENT
  const lang: CvLang = input.lang === 'en' ? 'en' : 'fr'
  return {
    id: typeof input.id === 'string' && input.id ? input.id : newId(),
    name: typeof input.name === 'string' ? input.name : 'CV',
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : new Date().toISOString(),
    lang,
    accent,
    theme: isCvTheme(input.theme) ? input.theme : DEFAULT_THEME,
    data: ensureResumeShape(input.data),
  }
}

/** « Exemple », puis « Exemple 2 », « Exemple 3 », … */
export function nextUniqueName(base: string, taken: Iterable<string>): string {
  const root = base.trim() || 'CV'
  const used = new Set(taken)
  if (!used.has(root)) return root
  let index = 2
  while (used.has(`${root} ${index}`)) index += 1
  return `${root} ${index}`
}

function dedupeVariantNames(list: Variant[]): Variant[] {
  const used = new Set<string>()
  return list.map((variant) => {
    const name = nextUniqueName(variant.name, used)
    used.add(name)
    return name === variant.name ? variant : { ...variant, name }
  })
}

export const useResumeStore = defineStore('resume', () => {
  const variants = ref<Variant[]>([])
  const activeId = ref('')
  const uiLang = ref<UiLang>('fr')
  const loaded = ref(false)
  const hydrating = ref(true)
  const previewHtml = ref('')
  const previewFailed = ref(false)
  const previewIssues = ref(0)
  const history = ref<{ id: string, data: Resume }[]>([])

  const active = computed(() => variants.value.find((variant) => variant.id === activeId.value) ?? null)
  const savedIds = ref<string[]>([])
  const cleanTick = ref(0)
  const baselines = new Map<string, string>()
  const savedSnapshots = new Map<string, Variant>()

  const savedVariants = computed(() => variants.value.filter((variant) => savedIds.value.includes(variant.id)))
  const dirty = computed(() => {
    cleanTick.value
    const current = active.value
    if (!current) return false
    return baselines.get(current.id) !== signature(current)
  })

  function signature(variant: Variant) {
    return JSON.stringify({
      name: variant.name,
      lang: variant.lang,
      accent: variant.accent,
      theme: variant.theme,
      data: variant.data,
    })
  }

  function persist() {
    const list = [...savedSnapshots.values()]
    if (!list.length) {
      localStorage.removeItem(STORAGE_KEY)
      return
    }
    const activeSaved = list.some((variant) => variant.id === activeId.value) ? activeId.value : list[0].id
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      variants: list,
      activeId: activeSaved,
    }))
  }

  function rememberSaved(variant: Variant) {
    const copy = sanitizeVariant(JSON.parse(JSON.stringify(variant)) as Variant)
    savedSnapshots.set(copy.id, copy)
    baselines.set(variant.id, signature(variant))
    if (!savedIds.value.includes(copy.id)) savedIds.value = [...savedIds.value, copy.id]
    cleanTick.value += 1
  }

  watch(uiLang, (lang) => {
    if (hydrating.value) return
    localStorage.setItem(UI_KEY, lang)
  }, { flush: 'sync' })

  function ensureLoaded() {
    hydrating.value = true
    uiLang.value = localStorage.getItem(UI_KEY) === 'en' ? 'en' : 'fr'
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as StoredState
        if (Array.isArray(parsed.variants) && parsed.variants.length > 0) {
          const next = dedupeVariantNames(parsed.variants.map(sanitizeVariant))
          variants.value = next
          activeId.value = next.some((variant) => variant.id === parsed.activeId) ? parsed.activeId! : next[0].id
        }
      } catch {
        variants.value = []
        activeId.value = ''
      }
    }
    hydrating.value = false
    loaded.value = true
    for (const variant of variants.value) rememberSaved(variant)
  }

  function uniqueName(base: string, excludeId = '') {
    return nextUniqueName(
      base,
      variants.value.filter((variant) => variant.id !== excludeId).map((variant) => variant.name),
    )
  }

  function createVariant(name: string, data: Resume, lang: CvLang = 'fr', accent = DEFAULT_ACCENT, theme: CvTheme = DEFAULT_THEME, mode: 'clean' | 'draft' = 'draft') {
    const variant: Variant = {
      id: newId(),
      name: uniqueName(name),
      updatedAt: new Date().toISOString(),
      lang,
      accent: normalizeAccent(accent) ?? DEFAULT_ACCENT,
      theme,
      data: cloneResume(data),
    }
    variants.value = [...variants.value, variant]
    activeId.value = variant.id
    baselines.set(variant.id, mode === 'clean' ? signature(variant) : '')
    cleanTick.value += 1
    return variant.id
  }

  function saveActive() {
    const current = active.value
    if (!current) return false
    current.updatedAt = new Date().toISOString()
    rememberSaved(current)
    persist()
    return true
  }

  async function seedExample(fallbackName: string) {
    const data = await fetchExample()
    const fromResume = data.basics.name.trim()
    return createVariant(fromResume || fallbackName, data, 'fr', DEFAULT_ACCENT, DEFAULT_THEME, 'clean')
  }

  function setActive(id: string) {
    if (variants.value.some((variant) => variant.id === id)) activeId.value = id
  }

  function renameActive(name: string) {
    const current = active.value
    if (!current) return
    current.name = uniqueName(name, current.id)
    current.updatedAt = new Date().toISOString()
  }

  function duplicateActive(name: string) {
    const current = active.value
    if (!current) return
    createVariant(name, current.data, current.lang, current.accent, current.theme)
  }

  function removeVariant(id: string, fallbackName = '') {
    savedSnapshots.delete(id)
    baselines.delete(id)
    savedIds.value = savedIds.value.filter((savedId) => savedId !== id)
    const remaining = variants.value.filter((variant) => variant.id !== id)
    if (!remaining.length && fallbackName) {
      variants.value = []
      activeId.value = ''
      createVariant(fallbackName, blankResume(), 'fr', DEFAULT_ACCENT, DEFAULT_THEME, 'clean')
    } else {
      if (activeId.value === id) activeId.value = remaining[0]?.id ?? ''
      variants.value = remaining
    }
    persist()
    cleanTick.value += 1
  }

  function removeActive(fallbackName: string) {
    if (!activeId.value) return
    removeVariant(activeId.value, fallbackName)
  }

  function setUiLang(lang: UiLang) {
    uiLang.value = lang
  }

  function setCvLang(lang: CvLang) {
    const current = active.value
    if (!current || (lang !== 'fr' && lang !== 'en')) return
    current.lang = lang
    current.updatedAt = new Date().toISOString()
  }

  function setAccent(value: string) {
    const next = normalizeAccent(value)
    const current = active.value
    if (!next || !current) return false
    current.accent = next
    current.updatedAt = new Date().toISOString()
    return true
  }

  function setTheme(theme: CvTheme) {
    const current = active.value
    if (!current) return
    current.theme = theme
    current.updatedAt = new Date().toISOString()
  }

  function remember() {
    const current = active.value
    if (!current) return
    history.value = [...history.value, { id: current.id, data: cloneResume(current.data) }].slice(-30)
  }

  function undo() {
    const current = active.value
    const entry = history.value.at(-1)
    if (!current || !entry || entry.id !== current.id) return false
    history.value = history.value.slice(0, -1)
    current.data = entry.data
    current.updatedAt = new Date().toISOString()
    return true
  }

  function update(mutator: (data: Resume) => void) {
    const current = active.value
    if (!current) return
    mutator(current.data)
    current.updatedAt = new Date().toISOString()
  }

  function importResume(data: Resume) {
    const current = active.value
    if (!current) return
    current.data = cloneResume(data)
    current.updatedAt = new Date().toISOString()
    rememberSaved(current)
    persist()
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  let sequence = 0
  let stopPreview: (() => void) | undefined

  async function refreshPreview() {
    const current = active.value
    if (!current) return
    const token = ++sequence
    try {
      const result = await previewResume(current.data, current.lang, current.accent, current.theme)
      if (token !== sequence) return
      previewHtml.value = result.html
      previewIssues.value = result.errors.length
      previewFailed.value = false
    } catch {
      if (token !== sequence) return
      previewFailed.value = true
    }
  }

  function schedulePreview() {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      void refreshPreview()
    }, 200)
  }

  function enablePreview() {
    if (stopPreview) return
    stopPreview = watch([variants, activeId], () => schedulePreview(), { deep: true })
    schedulePreview()
  }

  onScopeDispose(() => {
    if (timer) clearTimeout(timer)
    stopPreview?.()
  })

  return {
    variants,
    savedVariants,
    activeId,
    active,
    dirty,
    uiLang,
    loaded,
    previewHtml,
    previewFailed,
    previewIssues,
    canUndo: computed(() => {
      const entry = history.value.at(-1)
      return Boolean(entry && entry.id === activeId.value)
    }),
    ensureLoaded,
    seedExample,
    createVariant,
    setActive,
    renameActive,
    duplicateActive,
    removeActive,
    removeVariant,
    saveActive,
    setUiLang,
    setCvLang,
    setAccent,
    setTheme,
    update,
    remember,
    undo,
    importResume,
    enablePreview,
  }
})
