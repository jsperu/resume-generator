import { onMounted, ref } from 'vue'

export type SectionId = 'profile' | 'tagline' | 'skills' | 'work' | 'education' | 'certificates' | 'languages' | 'interests'
export type MobilePane = 'sections' | 'edit' | 'preview'

const section = ref<SectionId>('profile')
const mobilePane = ref<MobilePane>('edit')
const desktop = ref(true)
const navOpen = ref(true)
const navPanel = ref<{ collapse: () => void, expand: () => void } | null>(null)

function queryDesktop() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(min-width: 768px)').matches
}

let listening = false

function listen() {
  desktop.value = queryDesktop()
  if (listening || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
  listening = true
  const media = window.matchMedia('(min-width: 768px)')
  media.addEventListener('change', () => {
    desktop.value = media.matches
  })
}

export function useShell() {
  listen()
  onMounted(listen)

  function selectSection(id: SectionId) {
    section.value = id
    if (!desktop.value) mobilePane.value = 'edit'
  }

  function toggleNav() {
    if (navOpen.value) {
      navPanel.value?.collapse()
      navOpen.value = false
    } else {
      navPanel.value?.expand()
      navOpen.value = true
    }
  }

  return { section, mobilePane, desktop, selectSection, navOpen, navPanel, toggleNav }
}
