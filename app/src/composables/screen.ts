import { ref } from 'vue'

export type Screen = 'welcome' | 'editor'

// L’accueil s’affiche à chaque ouverture : l’état démarre sur « welcome ».
const screen = ref<Screen>('welcome')

export function useScreen() {
  function showWelcome() {
    screen.value = 'welcome'
  }

  function showEditor() {
    screen.value = 'editor'
  }

  return { screen, showWelcome, showEditor }
}
