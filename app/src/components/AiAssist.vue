<script setup lang="ts">
import { MessageSquarePlus, Sparkles } from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ApiError, fetchAiStatus, improveSection } from '@/api/client'
import AiSettings from '@/components/AiSettings.vue'
import FilLoader from '@/components/FilLoader.vue'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAiAvailability } from '@/composables/aiAvailability'
import { useBanner } from '@/composables/banner'
import { useUi } from '@/composables/useUi'
import { applyTextDiff, diffText, type TextDiff } from '@/lib/diff'
import { resumeIdentity } from '@/lib/identity'
import type { Resume } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const props = defineProps<{
  section: 'profile' | 'tagline' | 'skills' | 'work' | 'workItem' | 'education' | 'certificates' | 'languages' | 'interests'
  index?: number
}>()

const store = useResumeStore()
const t = useUi()
const { show } = useBanner()
const { enabled: aiEnabled, refresh: refreshAi } = useAiAvailability()
const open = ref(false)
const phase = ref<'form' | 'loading' | 'waiting' | 'ready' | 'error' | 'nokey'>('form')
const instruction = ref('')
const aiCode = ref<string | null>(null)
const masked = ref(false)
const errorText = ref('')
const analysis = ref({ strengths: [] as string[], issues: [] as string[], atsGaps: [] as string[], missingMetrics: [] as string[] })
const proposal = ref<unknown>(null)
const source = ref<unknown>(null)
const rows = ref<TextDiff[]>([])
const selected = ref<string[]>([])

let runId = 0
let cancelWait: (() => void) | null = null

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      cancelWait = null
      resolve()
    }, ms)
    cancelWait = () => {
      window.clearTimeout(timer)
      cancelWait = null
      resolve()
    }
  })
}

function stopRun() {
  runId += 1
  cancelWait?.()
}

watch(open, (value) => {
  if (!value) stopRun()
})

onMounted(() => {
  void refreshAi()
})

onUnmounted(stopRun)

function openWithForm() {
  stopRun()
  instruction.value = ''
  errorText.value = ''
  aiCode.value = null
  masked.value = false
  rows.value = []
  proposal.value = null
  analysis.value = { strengths: [], issues: [], atsGaps: [], missingMetrics: [] }
  phase.value = 'form'
  open.value = true
}

const groups = computed(() => [
  { key: 'strengths', title: t.value.strengths, items: analysis.value.strengths },
  { key: 'issues', title: t.value.issues, items: analysis.value.issues },
  { key: 'atsGaps', title: t.value.atsGaps, items: analysis.value.atsGaps },
  { key: 'missingMetrics', title: t.value.missingMetrics, items: analysis.value.missingMetrics },
])

function readPayload(data: Resume): unknown {
  if (props.section === 'profile') {
    const { tagline, ...profile } = data.basics
    void tagline
    return profile
  }
  if (props.section === 'tagline') return { tagline: data.basics.tagline }
  if (props.section === 'skills') return data.skills
  if (props.section === 'work') return data.work
  if (props.section === 'workItem') return data.work[props.index ?? 0]
  if (props.section === 'education') return data.education
  if (props.section === 'certificates') return data.certificates
  if (props.section === 'languages') return data.languages
  return data.interests
}

function writePayload(next: unknown) {
  store.remember()
  store.update((data) => {
    if (props.section === 'profile' && next && typeof next === 'object') {
      const tagline = data.basics.tagline
      data.basics = { ...data.basics, ...(next as Resume['basics']), tagline }
      return
    }
    if (props.section === 'tagline') {
      data.basics.tagline = (next as { tagline: string }).tagline
      return
    }
    if (props.section === 'skills') data.skills = next as Resume['skills']
    else if (props.section === 'work') data.work = next as Resume['work']
    else if (props.section === 'workItem' && props.index != null) data.work[props.index] = next as Resume['work'][number]
    else if (props.section === 'education') data.education = next as Resume['education']
    else if (props.section === 'certificates') data.certificates = next as Resume['certificates']
    else if (props.section === 'languages') data.languages = next as Resume['languages']
    else if (props.section === 'interests') data.interests = next as Resume['interests']
  })
}

async function run() {
  const current = store.active
  if (!current) return
  const token = ++runId
  open.value = true
  phase.value = 'loading'
  errorText.value = ''
  aiCode.value = null
  masked.value = false
  rows.value = []
  proposal.value = null
  try {
    const status = await fetchAiStatus()
    if (token !== runId) return
    if (!status.ready) {
      aiCode.value = status.code
      phase.value = 'nokey'
      return
    }
    const payload = readPayload(current.data)
    source.value = payload
    let waited = false
    while (token === runId && open.value) {
      try {
        const result = await improveSection({
          section: props.section,
          data: payload,
          lang: current.lang,
          instruction: instruction.value.trim() || undefined,
          identity: resumeIdentity(current.data),
        })
        if (token !== runId) return
        analysis.value = result.analysis
        proposal.value = result.proposal
        masked.value = result.redacted
        rows.value = diffText(payload, result.proposal)
        selected.value = rows.value.map((row) => row.path)
        phase.value = 'ready'
        return
      } catch (error) {
        if (token !== runId || !open.value) return
        if (!waited && error instanceof ApiError && error.code === 'rate-minute') {
          waited = true
          phase.value = 'waiting'
          await sleep(error.retryAfter ?? 60_000)
          if (token !== runId || !open.value) return
          phase.value = 'loading'
          continue
        }
        phase.value = 'error'
        if (error instanceof ApiError) {
          aiCode.value = error.code || null
          errorText.value = explain(error.code, error.message)
        } else {
          errorText.value = ''
        }
        return
      }
    }
  } catch (error) {
    if (token !== runId) return
    phase.value = 'error'
    if (error instanceof ApiError) {
      aiCode.value = error.code || null
      errorText.value = explain(error.code, error.message)
    } else {
      errorText.value = ''
    }
  }
}

function explain(code: string | null | undefined, fallback: string) {
  if (code === 'quota') return fallback || t.value.aiQuota
  if (code === 'funds') return t.value.aiFunds
  if (code === 'rejected-key') return t.value.aiRejectedKey
  if (code === 'bad-model') return t.value.aiBadModel
  if (code === 'timeout') return t.value.aiTimeout
  if (code === 'unreachable') return fallback || t.value.aiUnreachable
  if (code === 'ollama-offline') return t.value.aiOllamaOffline
  return fallback
}

function toggle(path: string, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  selected.value = checked
    ? [...selected.value, path]
    : selected.value.filter((item) => item !== path)
}

const allSelected = computed(() => (
  rows.value.length > 0 && rows.value.every((row) => selected.value.includes(row.path))
))

function toggleAll(event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  selected.value = checked ? rows.value.map((row) => row.path) : []
}

function accept() {
  if (!proposal.value || !source.value) return
  const chosen = new Set(selected.value)
  const all = rows.value.length > 0 && rows.value.every((row) => chosen.has(row.path))
  const next = all
    ? proposal.value
    : applyTextDiff(source.value, proposal.value, chosen)
  if (rows.value.length === 0) {
    open.value = false
    return
  }
  if (!all && chosen.size === 0) return
  writePayload(next)
  open.value = false
  show({ tone: 'ok', title: t.value.aiApplied, errors: [] })
}

function onAcceptEnter(event: KeyboardEvent) {
  if (phase.value !== 'ready' || rows.value.length === 0 || selected.value.length === 0) return
  const target = event.target as HTMLElement | null
  const tag = target?.tagName
  if (tag === 'TEXTAREA' || tag === 'BUTTON') return
  event.preventDefault()
  accept()
}

function decline() {
  open.value = false
}
</script>

<template>
  <div v-if="aiEnabled" class="flex items-center gap-2">
    <Button type="button" variant="outline" size="sm" class="gap-1.5" :disabled="!store.active" @click="run">
      <Sparkles class="size-3.5" />
      {{ t.improve }}
    </Button>
    <Button type="button" variant="outline" size="sm" class="gap-1.5" :disabled="!store.active" @click="openWithForm">
      <MessageSquarePlus class="size-3.5" />
      {{ t.aiWithInstruction }}
    </Button>
  </div>

  <Dialog v-model:open="open">
    <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-3xl" @keydown.enter="onAcceptEnter">
      <DialogHeader>
        <DialogTitle>{{ t.improveTitle }}</DialogTitle>
        <DialogDescription>{{ t.aiScope }}</DialogDescription>
      </DialogHeader>

      <section v-if="phase !== 'loading' && phase !== 'waiting'" class="stack" :aria-label="t.aiInstruction">
        <Label for="ai-instruction">{{ t.aiInstruction }}</Label>
        <Textarea id="ai-instruction" v-model="instruction" rows="2" :placeholder="t.aiInstructionPlaceholder" />
        <p class="hint">{{ t.aiInstructionHint }}</p>
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="suggestion in t.aiSuggestions"
            :key="suggestion"
            type="button"
            variant="outline"
            size="sm"
            @click="instruction = suggestion"
          >
            {{ suggestion }}
          </Button>
        </div>
      </section>

      <p v-if="phase === 'loading' || phase === 'waiting'" class="flex items-center gap-3" role="status">
        <FilLoader :size="28" />
        {{ phase === 'waiting' ? t.aiWaiting : t.aiLoading }}
      </p>

      <div v-else-if="phase === 'nokey'" class="stack">
        <p>{{ aiCode === 'ollama-offline' ? t.aiOllamaOffline : t.aiMissingKey }}</p>
        <AiSettings @saved="run" />
      </div>

      <div v-else-if="phase === 'error'" role="alert" class="stack">
        <p>{{ t.aiError }}</p>
        <p v-if="errorText" class="empty">{{ errorText }}</p>
        <Button type="button" variant="outline" size="sm" @click="run">{{ t.aiRetry }}</Button>
      </div>

      <div v-else class="stack">
        <p v-if="masked" class="hint">{{ t.aiRedactNote }}</p>
        <section :aria-label="t.analysis" class="stack">
          <h3>{{ t.analysis }}</h3>
          <div v-for="group in groups" :key="group.key">
            <h4>{{ group.title }}</h4>
            <p v-if="!group.items.length" class="empty">—</p>
            <ul v-else class="ai-list">
              <li v-for="item in group.items" :key="item">{{ item }}</li>
            </ul>
          </div>
        </section>

        <section :aria-label="t.changedFields" class="stack">
          <h3>{{ t.changedFields }}</h3>
          <p v-if="!rows.length" class="empty">{{ t.aiNoChanges }}</p>
          <template v-else>
            <label class="check">
              <input type="checkbox" :checked="allSelected" @change="toggleAll" />
              <span>{{ t.selectAll }}</span>
            </label>
            <ul class="ai-diff">
              <li v-for="row in rows" :key="row.path">
                <label class="check">
                  <input type="checkbox" :checked="selected.includes(row.path)" @change="toggle(row.path, $event)" />
                  <span>{{ row.path }}</span>
                </label>
                <div class="diff-grid">
                  <p><span class="diff-label">{{ t.before }}</span> {{ row.before || '—' }}</p>
                  <p><span class="diff-label">{{ t.after }}</span> {{ row.after || '—' }}</p>
                </div>
              </li>
            </ul>
          </template>
        </section>
      </div>

      <DialogFooter v-if="phase === 'form'">
        <Button type="button" variant="outline" @click="decline">{{ t.cancel }}</Button>
        <Button type="button" @click="run">{{ t.aiLaunch }}</Button>
      </DialogFooter>
      <DialogFooter v-else-if="phase === 'ready' && rows.length === 0">
        <Button type="button" variant="outline" @click="run">{{ t.aiRerun }}</Button>
        <Button type="button" @click="decline">{{ t.close }}</Button>
      </DialogFooter>
      <DialogFooter v-else-if="phase === 'ready'">
        <Button type="button" variant="outline" @click="run">{{ t.aiRerun }}</Button>
        <Button type="button" variant="outline" @click="decline">{{ t.decline }}</Button>
        <Button type="button" :disabled="selected.length === 0" @click="accept">{{ t.accept }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
