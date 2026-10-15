import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { messages } from '@/i18n/ui'
import { useResumeStore } from '@/stores/resume'

export function useUi() {
  const store = useResumeStore()
  const { uiLang } = storeToRefs(store)
  return computed(() => messages[uiLang.value])
}
