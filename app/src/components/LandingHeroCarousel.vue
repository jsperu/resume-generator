<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useUi } from '@/composables/useUi'

const SLIDE_MS = 4500

const t = useUi()
/** Product slides only — editor, CV preview, theme variants (no logo trials). */
const slides = [
  { src: '/mock-editor.png', altKey: 'editor' as const },
  { src: '/mock-cv-presentation.png', altKey: 'cv' as const },
  { src: '/mock-themes.png', altKey: 'themes' as const },
]

const slide = ref(0)
const paused = ref(false)
const reduceMotion = ref(false)

let timer: ReturnType<typeof setInterval> | undefined
let motion: MediaQueryList | undefined

function stop() {
  if (timer) clearInterval(timer)
  timer = undefined
}

function start() {
  stop()
  if (paused.value || reduceMotion.value) return
  timer = setInterval(() => {
    slide.value = (slide.value + 1) % slides.length
  }, SLIDE_MS)
}

function go(index: number) {
  slide.value = index
  start()
}

function altFor(key: 'editor' | 'cv' | 'themes') {
  if (key === 'editor') return t.value.landing.visualAlt
  if (key === 'cv') return t.value.landing.cvAlt
  return t.value.landing.themesAlt
}

function onMotionChange() {
  reduceMotion.value = motion?.matches ?? false
  start()
}

watch(paused, (value) => {
  if (value) stop()
  else start()
})

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduceMotion.value = motion.matches
  motion.addEventListener('change', onMotionChange)
  start()
})

onUnmounted(() => {
  stop()
  motion?.removeEventListener('change', onMotionChange)
})
</script>

<template>
  <div
    class="landing-carousel relative overflow-hidden rounded-sm bg-[var(--fil-papier)] shadow-[0_28px_80px_-36px_rgba(28,27,34,0.45)] ring-1 ring-[var(--fil-encre)]/8 dark:bg-[var(--fil-nuit)] dark:ring-white/10"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
    @focusin="paused = true"
    @focusout="paused = false"
  >
    <div
      class="flex w-full motion-reduce:transition-none"
      :class="reduceMotion ? '' : 'transition-transform duration-700 ease-out'"
      :style="{ transform: `translateX(-${slide * 100}%)` }"
    >
      <figure
        v-for="(item, index) in slides"
        :key="item.src"
        class="landing-carousel-slide relative w-full shrink-0 overflow-hidden"
        :inert="slide !== index"
        :aria-hidden="slide !== index"
      >
        <img
          :src="item.src"
          width="1440"
          height="900"
          class="landing-carousel-img block h-auto w-full"
          :class="{ 'is-active': slide === index && !reduceMotion }"
          :alt="altFor(item.altKey)"
          :loading="index === 0 ? 'eager' : 'lazy'"
          :fetchpriority="index === 0 ? 'high' : 'auto'"
          decoding="async"
        />
      </figure>
    </div>

    <div class="absolute inset-x-0 bottom-3 flex items-center justify-center gap-2">
      <button
        v-for="(item, index) in slides"
        :key="`dot-${item.src}`"
        type="button"
        class="size-2.5 rounded-full ring-1 ring-[var(--fil-encre)]/15 backdrop-blur-sm"
        :class="slide === index ? 'bg-[var(--fil-vermillon)]' : 'bg-white/85'"
        :aria-pressed="slide === index"
        :aria-label="altFor(item.altKey)"
        @click="go(index)"
      />
    </div>
  </div>
</template>

<style scoped>
.landing-carousel-img.is-active {
  animation: landing-ken 18s ease-in-out infinite alternate;
  transform-origin: center center;
}

@keyframes landing-ken {
  from { transform: scale(1); }
  to { transform: scale(1.035); }
}

@media (prefers-reduced-motion: reduce) {
  .landing-carousel-img.is-active {
    animation: none;
  }
}
</style>
