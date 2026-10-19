import { onMounted, ref } from 'vue'

const STORAGE_KEY = 'resume-generator.theme'

export function useTheme() {
  const theme = ref<'light' | 'dark'>('light')

  onMounted(() => {
    theme.value = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  })

  function applyTheme(next: 'light' | 'dark') {
    theme.value = next
    document.documentElement.classList.toggle('dark', next === 'dark')
    localStorage.setItem(STORAGE_KEY, next)
  }

  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  return { theme, applyTheme, toggleTheme }
}
