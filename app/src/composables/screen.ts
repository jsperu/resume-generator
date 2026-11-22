import { ref } from 'vue'

export type Screen = 'welcome' | 'editor'

const STORAGE_KEY = 'resume-generator.screen'

function readStoredScreen(): Screen {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === 'editor' || raw === 'welcome') return raw
  } catch {
    // localStorage indisponible (SSR / sandbox) → accueil
  }
  return 'welcome'
}

function persistScreen(value: Screen) {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // ignore quota / accès refusé
  }
}

// Restaure le dernier écran (éditeur sur le CV actif, sinon accueil).
const screen = ref<Screen>(readStoredScreen())

export function useScreen() {
  function showWelcome() {
    screen.value = 'welcome'
    persistScreen('welcome')
  }

  function showEditor() {
    screen.value = 'editor'
    persistScreen('editor')
  }

  return { screen, showWelcome, showEditor }
}
