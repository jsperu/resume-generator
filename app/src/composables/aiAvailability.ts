import { computed, ref } from 'vue'
import { fetchAiStatus, type AiStatus } from '@/api/client'

const status = ref<AiStatus | null>(null)
const loading = ref(false)
const loaded = ref(false)

export function useAiAvailability() {
  const enabled = computed(() => status.value?.enabled !== false && status.value?.mode !== 'off')
  const mode = computed(() => status.value?.mode || 'local')

  async function refresh() {
    loading.value = true
    try {
      status.value = await fetchAiStatus()
      loaded.value = true
    } catch {
      // Si /api/ai est injoignable, on laisse l’UI tenter (comportement local historique).
      status.value = status.value ?? null
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  return {
    status,
    loading,
    loaded,
    enabled,
    mode,
    refresh,
  }
}
