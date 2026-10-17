import { ref } from 'vue'

export interface Banner {
  tone: 'error' | 'ok'
  title: string
  errors: string[]
}

const banner = ref<Banner | null>(null)

export function useBanner() {
  function show(next: Banner) {
    banner.value = next
  }

  function clear() {
    banner.value = null
  }

  return { banner, show, clear }
}
