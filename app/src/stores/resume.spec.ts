import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { blankResume } from '@/lib/cv'
import { useResumeStore } from './resume'

describe('resume store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    useResumeStore().$dispose()
  })

  it('creates, renames, duplicates and deletes variants', () => {
    const store = useResumeStore()
    store.ensureLoaded()
    store.createVariant('Un', blankResume())
    store.update((data) => {
      data.basics.name = 'Un'
    })
    store.createVariant('Deux', blankResume())
    expect(store.variants).toHaveLength(2)
    expect(store.active?.name).toBe('Deux')

    store.renameActive('Deux bis')
    expect(store.active?.name).toBe('Deux bis')

    store.duplicateActive('Copie')
    expect(store.variants).toHaveLength(3)
    expect(store.active?.name).toBe('Copie')
    store.update((data) => {
      data.basics.name = 'Copie'
    })

    const firstId = store.variants[0].id
    store.setActive(firstId)
    expect(store.active?.data.basics.name).toBe('Un')

    store.setActive(store.variants[2].id)
    store.removeActive('Secours')
    expect(store.variants.some((variant) => variant.name === 'Copie')).toBe(false)

    while (store.variants.length > 1) store.removeActive('Secours')
    store.removeActive('Secours')
    expect(store.variants).toHaveLength(1)
    expect(store.active?.name).toBe('Secours')
    expect(store.active?.data.basics.name).toBe('')
  })

  it('reorders work and autosaves', () => {
    const store = useResumeStore()
    store.ensureLoaded()
    store.createVariant('A', blankResume(), 'en', '#112233')
    store.update((data) => {
      data.work = [
        { position: 'One', name: 'A', location: '', startDate: '2020-01', endDate: '2021-01', summary: '', highlights: ['a'] },
        { position: 'Two', name: 'B', location: '', startDate: '2021-02', endDate: '', summary: '', highlights: [] },
      ]
    })
    store.update((data) => {
      data.work = [data.work[1], data.work[0]]
    })
    expect(store.active?.data.work.map((job) => job.position)).toEqual(['Two', 'One'])

    const saved = JSON.parse(localStorage.getItem('resume-generator.variants') || '{}') as {
      variants: { data: { work: { position: string }[] }, lang: string, accent: string }[]
    }
    expect(saved.variants[0].data.work.map((job) => job.position)).toEqual(['Two', 'One'])
    expect(saved.variants[0].lang).toBe('en')
    expect(saved.variants[0].accent).toBe('#112233')
  })

  it('restores the active variant and the interface language', () => {
    const initial = useResumeStore()
    initial.ensureLoaded()
    initial.setUiLang('en')
    const id = initial.createVariant('Gardé', blankResume())
    initial.update((data) => {
      data.basics.name = 'Gardé'
    })
    initial.$dispose()

    setActivePinia(createPinia())
    const restored = useResumeStore()
    restored.ensureLoaded()
    expect(restored.uiLang).toBe('en')
    expect(restored.activeId).toBe(id)
    expect(restored.active?.data.basics.name).toBe('Gardé')
  })

  it('change de thème et le persiste', () => {
    const store = useResumeStore()
    store.ensureLoaded()
    store.createVariant('Thème', blankResume())
    expect(store.active?.theme).toBe('classique')
    store.setTheme('serif')
    expect(store.active?.theme).toBe('serif')
    const saved = JSON.parse(localStorage.getItem('resume-generator.variants') || '{}') as {
      variants: { theme: string }[]
    }
    expect(saved.variants[0].theme).toBe('serif')
  })

  it('undoes the snapshot taken before an accepted review', () => {
    const store = useResumeStore()
    store.ensureLoaded()
    store.createVariant('A', blankResume())
    store.update((data) => {
      data.basics.tagline = 'Avant'
    })
    store.remember()
    store.update((data) => {
      data.basics.tagline = 'Après'
    })
    expect(store.canUndo).toBe(true)
    expect(store.undo()).toBe(true)
    expect(store.active?.data.basics.tagline).toBe('Avant')
    expect(store.canUndo).toBe(false)
  })
})
