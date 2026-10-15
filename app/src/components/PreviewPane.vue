<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const PAGE_WIDTH = 794
const store = useResumeStore()
const t = useUi()
const sheet = ref<HTMLElement | null>(null)
const frame = ref<HTMLIFrameElement | null>(null)
const scale = ref(1)
const frameHeight = ref(Math.round(PAGE_WIDTH * 1.414))
let observer: ResizeObserver | undefined

function measure() {
  const host = sheet.value
  if (!host) return
  const available = Math.max(host.clientWidth - 32, 0)
  scale.value = available > 0 ? Math.min(1, available / PAGE_WIDTH) : 1
  const contentHeight = frame.value?.contentDocument?.body?.scrollHeight ?? Math.round(PAGE_WIDTH * 1.414)
  frameHeight.value = Math.max(Math.ceil(contentHeight) + 8, Math.round(PAGE_WIDTH * 1.414))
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
  observer = new ResizeObserver(() => measure())
  if (sheet.value) observer.observe(sheet.value)
  measure()
})

onUnmounted(() => observer?.disconnect())
</script>

<template>
  <div class="preview-bar">
    <h2 id="preview-heading">{{ t.previewPane }}</h2>
    <p class="hint">{{ t.previewHint }}</p>
  </div>
  <p v-if="store.previewFailed" class="banner banner-error" role="status">{{ t.previewDown }}</p>
  <p v-else-if="store.previewIssues" class="hint">{{ t.previewIncomplete }}</p>
  <div ref="sheet" class="preview-sheet">
    <p v-if="!store.previewHtml" class="empty">{{ t.loading }}</p>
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
        @load="measure"
      />
    </div>
  </div>
</template>
