<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import FilLoader from '@/components/FilLoader.vue'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const PAGE_WIDTH = 794
const PAGE_HEIGHT = Math.round(PAGE_WIDTH * 1.414)
const SCALE_EPS = 0.002
const HEIGHT_EPS = 2

const store = useResumeStore()
const t = useUi()
const sheet = ref<HTMLElement | null>(null)
const frame = ref<HTMLIFrameElement | null>(null)
const scale = ref(1)
const frameHeight = ref(PAGE_HEIGHT)
let observer: ResizeObserver | undefined
let measureRaf = 0

const json = computed(() => JSON.stringify(store.active?.data ?? {}, null, 2))

function measure() {
  const host = sheet.value
  if (!host) return

  // Largeur hors padding horizontal (1rem de chaque côté) — sans laisser le scale
  // réintroduire une scrollbar qui ferait osciller le ratio.
  const available = Math.max(host.clientWidth - 32, 0)
  const nextScale = available > 0 ? Math.min(1, available / PAGE_WIDTH) : 1
  const contentHeight = frame.value?.contentDocument?.body?.scrollHeight ?? PAGE_HEIGHT
  const nextHeight = Math.max(Math.ceil(contentHeight) + 8, PAGE_HEIGHT)

  if (Math.abs(nextScale - scale.value) > SCALE_EPS) scale.value = nextScale
  if (Math.abs(nextHeight - frameHeight.value) > HEIGHT_EPS) frameHeight.value = nextHeight
}

function scheduleMeasure() {
  if (measureRaf) cancelAnimationFrame(measureRaf)
  measureRaf = requestAnimationFrame(() => {
    measureRaf = 0
    measure()
  })
}

function printPreview() {
  const win = frame.value?.contentWindow
  if (!win) return false
  win.focus()
  win.print()
  return true
}

defineExpose({ printPreview })

onMounted(() => {
  observer = new ResizeObserver(() => scheduleMeasure())
  if (sheet.value) observer.observe(sheet.value)
  scheduleMeasure()
})

onUnmounted(() => {
  observer?.disconnect()
  if (measureRaf) cancelAnimationFrame(measureRaf)
})
</script>

<template>
  <Tabs default-value="preview" class="min-h-0 flex-1 gap-0">
    <div class="flex items-center justify-between gap-2 border-b px-3 py-2">
      <h2 id="preview-heading" class="text-sm font-medium">{{ t.previewTitle }}</h2>
      <TabsList>
        <TabsTrigger value="preview">PDF</TabsTrigger>
        <TabsTrigger value="json">JSON</TabsTrigger>
      </TabsList>
    </div>
    <p v-if="store.previewFailed" class="banner banner-error" role="status">{{ t.previewDown }}</p>
    <p v-else-if="store.previewIssues" class="hint">{{ t.previewIncomplete }}</p>
    <TabsContent value="preview" force-mount class="min-h-0 flex-1 overflow-hidden data-[state=inactive]:hidden">
      <div ref="sheet" class="preview-sheet">
        <div v-if="!store.previewHtml" class="grid h-full place-items-center">
          <FilLoader :size="36" :label="t.loading" />
        </div>
        <div
          v-else
          class="preview-scale"
          :style="{ width: `${PAGE_WIDTH * scale}px`, height: `${frameHeight * scale}px` }"
        >
          <iframe
            ref="frame"
            class="preview-frame"
            :title="t.previewTitle"
            :srcdoc="store.previewHtml"
            sandbox="allow-same-origin allow-modals"
            :style="{ height: `${frameHeight}px`, transform: `scale(${scale})` }"
            @load="scheduleMeasure"
          />
        </div>
      </div>
    </TabsContent>
    <TabsContent value="json" class="min-h-0 flex-1 overflow-auto">
      <pre class="json-view" aria-readonly="true">{{ json }}</pre>
    </TabsContent>
  </Tabs>
</template>
