<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { fetchExample, previewResume } from '@/api/client'
import FilLoader from '@/components/FilLoader.vue'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const PAGE_WIDTH = 794
const SLIDE_MS = 8000

const t = useUi()
const { uiLang } = storeToRefs(useResumeStore())
const slide = ref(0)
const previewHtml = ref('')
const previewFailed = ref(false)
const sheet = ref<HTMLElement | null>(null)
const frame = ref<HTMLIFrameElement | null>(null)
const scale = ref(1)
const frameHeight = ref(Math.round(PAGE_WIDTH * 1.414))
const paused = ref(false)
const reduceMotion = ref(false)

let timer: ReturnType<typeof setInterval> | undefined
let observer: ResizeObserver | undefined
let motion: MediaQueryList | undefined

function onMotionChange() {
  reduceMotion.value = motion?.matches ?? false
  start()
}

function measure() {
  const host = sheet.value
  if (!host) return
  const available = Math.max(host.clientWidth - 24, 0)
  scale.value = available > 0 ? Math.min(1, available / PAGE_WIDTH) : 1
  const contentHeight = frame.value?.contentDocument?.body?.scrollHeight ?? Math.round(PAGE_WIDTH * 1.414)
  frameHeight.value = Math.max(Math.ceil(contentHeight) + 8, Math.round(PAGE_WIDTH * 1.414))
}

function stop() {
  if (timer) clearInterval(timer)
  timer = undefined
}

function start() {
  stop()
  if (paused.value || motion?.matches) return
  timer = setInterval(() => {
    slide.value = slide.value === 0 ? 1 : 0
  }, SLIDE_MS)
}

function go(index: number) {
  slide.value = index
  start()
}

function onEnter() {
  paused.value = true
}

function onLeave(event: MouseEvent | FocusEvent) {
  const next = event.relatedTarget
  const current = event.currentTarget
  if (next instanceof Node && current instanceof Node && current.contains(next)) return
  paused.value = false
}

async function loadPreview() {
  previewFailed.value = false
  try {
    const data = await fetchExample()
    const result = await previewResume(data, uiLang.value === 'en' ? 'en' : 'fr', '#FF4F2E', 'fil')
    previewHtml.value = result.html
  } catch {
    previewFailed.value = true
  }
}

watch(uiLang, () => {
  void loadPreview()
})

watch(paused, start)

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduceMotion.value = motion.matches
  motion.addEventListener('change', onMotionChange)
  observer = new ResizeObserver(() => measure())
  if (sheet.value) observer.observe(sheet.value)
  measure()
  void loadPreview()
  start()
})

onUnmounted(() => {
  stop()
  observer?.disconnect()
  motion?.removeEventListener('change', onMotionChange)
})
</script>

<template>
  <div
    class="flex h-[min(42rem,74vh)] flex-col overflow-hidden rounded-lg border bg-white shadow-[0_18px_50px_-28px_rgba(28,27,34,0.45)] dark:bg-card"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onEnter"
    @focusout="onLeave"
  >
    <div class="min-h-0 flex-1 overflow-hidden">
      <div
        class="flex h-full w-[200%] motion-reduce:transition-none"
        :class="reduceMotion ? '' : 'transition-transform duration-700 ease-out'"
        :style="{ transform: `translateX(-${slide * 50}%)` }"
      >
        <div class="h-full w-1/2 shrink-0 overflow-auto bg-white" :inert="slide !== 0" :aria-hidden="slide !== 0">
          <div ref="sheet" class="grid min-h-full place-items-start px-3 py-4">
            <div v-if="previewFailed" class="m-auto max-w-xs text-center text-sm text-muted-foreground">{{ t.previewDown }}</div>
            <FilLoader v-else-if="!previewHtml" :size="36" :label="t.loading" />
            <div
              v-else
              class="mx-auto"
              :style="{ width: `${PAGE_WIDTH * scale}px`, height: `${frameHeight * scale}px` }"
            >
              <iframe
                ref="frame"
                class="origin-top-left border-0 bg-white shadow-sm"
                :title="t.hero.previewSlide"
                :srcdoc="previewHtml"
                sandbox="allow-same-origin"
                :style="{ width: `${PAGE_WIDTH}px`, height: `${frameHeight}px`, transform: `scale(${scale})` }"
                @load="measure"
              />
            </div>
          </div>
        </div>

        <div class="h-full w-1/2 shrink-0 overflow-auto p-5 sm:p-7" :inert="slide !== 1" :aria-hidden="slide !== 1">
          <div class="flex flex-col gap-7">
            <slot />
          </div>
        </div>
      </div>
    </div>

    <div class="flex shrink-0 items-center justify-center gap-2 border-t py-3">
      <button
        type="button"
        class="size-2.5 rounded-full"
        :class="slide === 0 ? 'bg-[var(--fil-vermillon)]' : 'bg-border'"
        :aria-pressed="slide === 0"
        :aria-label="t.hero.previewSlide"
        @click="go(0)"
      />
      <button
        type="button"
        class="size-2.5 rounded-full"
        :class="slide === 1 ? 'bg-[var(--fil-vermillon)]' : 'bg-border'"
        :aria-pressed="slide === 1"
        :aria-label="t.hero.formSlide"
        @click="go(1)"
      />
    </div>
  </div>
</template>
