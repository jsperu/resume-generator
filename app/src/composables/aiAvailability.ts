import { computed, ref } from 'vue'
import { fetchAiStatus, type AiStatus } from '@/api/client'

const status = ref<AiStatus | null>(null)
const loading = ref(false)
const loaded = ref(false)

export function useAiAvailability() {
  // Défaut produit : AI_MODE=off — ne pas afficher l’IA tant que le serveur n’a pas confirmé enabled.
  const enabled = computed(() => status.value?.enabled === true)
  const mode = computed(() => status.value?.mode || 'off')

  async function refresh() {
    loading.value = true
    try {
      status.value = await fetchAiStatus()
      loaded.value = true
    } catch {
      // Si /api/ai est injoignable, on masque l’IA (défaut off).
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
