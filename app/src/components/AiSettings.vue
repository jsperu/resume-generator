<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  ApiError,
  fetchAiStatus,
  saveAiSettings,
  testAiConnection,
  type AiPreset,
  type AiQuota,
  type AiSavedKey,
} from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBanner } from '@/composables/banner'
import { useUi } from '@/composables/useUi'

const emit = defineEmits<{ saved: [] }>()

const t = useUi()
const { show } = useBanner()
const presets = ref<AiPreset[]>([])
const provider = ref('openai')
const model = ref('')
const apiKey = ref('')
const keyConfigured = ref(false)
const keyHint = ref('')
const activeProvider = ref('')
const savedByProvider = ref<Record<string, AiSavedKey>>({})
const drafts = ref<Record<string, string>>({})
const usageToday = ref(0)
const quota = ref<AiQuota | null>(null)
const loading = ref(true)
const busy = ref<'test' | 'save' | 'forget' | ''>('')
const testMessage = ref('')
const testOk = ref<boolean | null>(null)
const hydrating = ref(false)
const mode = ref<'off' | 'operator' | 'byok' | 'local'>('local')
const canPersist = ref(true)
const operatorLocked = computed(() => mode.value === 'operator')

const current = computed(() => presets.value.find((item) => item.id === provider.value))
const needsKey = computed(() => current.value ? current.value.needsKey : provider.value !== 'ollama')
const canSubmit = computed(() => !needsKey.value || Boolean(apiKey.value) || Boolean(savedByProvider.value[provider.value]?.keyConfigured))
const switching = computed(() => Boolean(activeProvider.value) && provider.value !== activeProvider.value)
const masks = computed(() => masksPersonalData(provider.value, model.value))
const help = computed(() => {
  const table = t.value.aiHelp
  return provider.value in table ? table[provider.value as keyof typeof table] : ''
})
const providerLabel = computed(() => {
  const table = t.value.providers
  return (id: string) => (id in table ? table[id as keyof typeof table] : id)
})

function masksPersonalData(id: string, modelId: string) {
  if (id !== 'opencode') return false
  const name = modelId.trim().toLowerCase()
  return name.endsWith('-free') || name === 'big-pickle'
}

function explain(code: string | null | undefined, fallback: string) {
  if (code === 'quota') return fallback || t.value.aiQuota
  if (code === 'funds') return t.value.aiFunds
  if (code === 'rejected-key') return t.value.aiRejectedKey
  if (code === 'bad-model') return t.value.aiBadModel
  if (code === 'timeout') return t.value.aiTimeout
  if (code === 'unreachable') return fallback || t.value.aiUnreachable
  if (code === 'ollama-offline') return t.value.aiOllamaOffline
  if (code === 'missing-key') return t.value.aiMissingKey
  return fallback
}

function showProvider(id: string) {
  const saved = savedByProvider.value[id]
  const preset = presets.value.find((item) => item.id === id)
  model.value = saved?.model || preset?.model || ''
  apiKey.value = drafts.value[id] || ''
  keyConfigured.value = Boolean(saved?.keyConfigured)
  keyHint.value = saved?.keyHint || ''
}

function applyStatus(status: Awaited<ReturnType<typeof fetchAiStatus>>, keepProvider = false) {
  hydrating.value = true
  mode.value = status.mode
  canPersist.value = status.canPersist || status.mode === 'byok'
  presets.value = status.presets
  savedByProvider.value = status.saved
  activeProvider.value = status.source === 'default' ? '' : status.provider
  const nextProvider = keepProvider
    ? provider.value
    : (status.source === 'default' ? 'openai' : (status.provider || 'openai'))
  provider.value = nextProvider
  usageToday.value = status.usageToday
  quota.value = status.quota
  if (status.mode === 'operator') {
    model.value = status.model
    keyConfigured.value = status.keyConfigured
    keyHint.value = status.keyHint
  } else {
    showProvider(nextProvider)
  }
  hydrating.value = false
}

onMounted(async () => {
  try {
    applyStatus(await fetchAiStatus())
  } catch (error) {
    testOk.value = false
    testMessage.value = error instanceof ApiError ? error.message : t.value.aiError
  } finally {
    loading.value = false
  }
})

watch(provider, (id, previous) => {
  if (hydrating.value) return
  if (previous) drafts.value[previous] = apiKey.value
  testOk.value = null
  testMessage.value = ''
  showProvider(id)
}, { flush: 'sync' })

async function onTest() {
  busy.value = 'test'
  testOk.value = null
  testMessage.value = ''
  try {
    const result = await testAiConnection({
      provider: provider.value,
      apiKey: apiKey.value,
      model: model.value,
    })
    testOk.value = result.ok
    testMessage.value = result.ok
      ? (result.message && result.message !== 'OK' ? `${t.value.aiTestOk} ${result.message}` : t.value.aiTestOk)
      : explain(result.code, result.message)
  } catch (error) {
    testOk.value = false
    testMessage.value = error instanceof ApiError ? explain(error.code, error.message) : t.value.aiError
  } finally {
    busy.value = ''
  }
}

async function onSave() {
  busy.value = 'save'
  try {
    const status = await saveAiSettings({
      provider: provider.value,
      apiKey: apiKey.value,
      model: model.value,
    })
    delete drafts.value[provider.value]
    apiKey.value = ''
    applyStatus(status)
    show({ tone: 'ok', title: t.value.aiSaved, errors: [] })
    emit('saved')
  } catch (error) {
    show({ tone: 'error', title: error instanceof ApiError ? explain(error.code, error.message) : t.value.aiError, errors: [] })
  } finally {
    busy.value = ''
  }
}

function onClearField() {
  apiKey.value = ''
  testOk.value = null
  testMessage.value = ''
}

async function onForget() {
  const id = provider.value
  delete drafts.value[id]
  onClearField()
  if (!savedByProvider.value[id]?.keyConfigured) return
  busy.value = 'forget'
  try {
    const status = await saveAiSettings({ provider: id, model: model.value, clearKey: true })
    applyStatus(status, true)
    show({ tone: 'ok', title: t.value.aiForgotten, errors: [] })
  } catch (error) {
    show({ tone: 'error', title: error instanceof ApiError ? error.message : t.value.aiError, errors: [] })
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="onSave">
    <p v-if="loading" class="empty">{{ t.loading }}</p>
    <template v-else>
      <p v-if="operatorLocked" class="hint">{{ t.aiOperatorMode }}</p>
      <p v-else-if="mode === 'byok'" class="hint">{{ t.aiByokMode }}</p>

      <div class="field">
        <Label for="ai-provider">{{ t.aiProvider }}</Label>
        <select
          id="ai-provider"
          v-model="provider"
          class="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm"
          :disabled="operatorLocked"
        >
          <option v-for="item in presets" :key="item.id" :value="item.id">
            {{ providerLabel(item.id) }}
          </option>
        </select>
        <p v-if="switching" class="hint">{{ t.aiSwitchProvider }}</p>
        <p v-if="help && !operatorLocked" class="hint">{{ help }}</p>
        <p v-if="current?.keyUrl && needsKey && !operatorLocked" class="hint">
          <a :href="current.keyUrl" target="_blank" rel="noreferrer">{{ t.aiCreateKey }}</a>
        </p>
      </div>

      <div class="field">
        <Label for="ai-model">{{ t.aiModel }}</Label>
        <Input id="ai-model" v-model="model" spellcheck="false" autocomplete="off" :disabled="operatorLocked" />
      </div>

      <div v-if="needsKey && !operatorLocked" class="field">
        <Label for="ai-key">{{ t.aiKey }}</Label>
        <p v-if="keyConfigured && keyHint" class="hint">{{ t.aiKeyStored }} ••••{{ keyHint }}</p>
        <div class="flex gap-2">
          <Input
            id="ai-key"
            v-model="apiKey"
            type="password"
            spellcheck="false"
            autocomplete="new-password"
            class="min-w-0 flex-1"
            :placeholder="keyConfigured ? t.aiKeyReplace : ''"
          />
          <Button v-if="apiKey" type="button" variant="outline" :disabled="!!busy" @click="onClearField">
            {{ t.aiClearField }}
          </Button>
        </div>
        <p class="hint">{{ keyConfigured ? t.aiKeyReplaceHelp : (mode === 'byok' ? t.aiByokMode : t.aiMissingKeyHelp) }}</p>
      </div>

      <p v-if="masks" class="hint">{{ t.aiRedactNote }}</p>
      <p v-if="usageToday" class="hint">{{ t.aiUsage }} {{ usageToday }}</p>
      <p v-if="quota && quota.remaining != null" class="hint">{{ t.aiQuotaLeft }} {{ quota.remaining }}</p>

      <p v-if="testMessage" :role="testOk ? 'status' : 'alert'" class="hint">{{ testMessage }}</p>

      <div class="flex flex-wrap gap-2">
        <Button type="button" variant="outline" :disabled="!!busy || (!operatorLocked && !canSubmit)" @click="onTest">
          {{ busy === 'test' ? t.aiTesting : t.aiTest }}
        </Button>
        <Button v-if="canPersist && !operatorLocked" type="submit" :disabled="!!busy || !canSubmit">
          {{ t.aiSave }}
        </Button>
        <Button v-if="canPersist && !operatorLocked && (keyConfigured || apiKey)" type="button" variant="outline" :disabled="!!busy" @click="onForget">
          {{ t.aiForget }}
        </Button>
      </div>
    </template>
  </form>
</template>
