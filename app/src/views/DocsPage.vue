<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import SiteHeader from '@/components/SiteHeader.vue'
import { Button } from '@/components/ui/button'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.site.docsTitle}`
}, { immediate: true })

onMounted(() => {
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
  store.ensureLoaded()
})
</script>

<template>
  <div class="min-h-dvh bg-[var(--fil-papier)] text-[var(--fil-encre)] dark:bg-[var(--fil-encre)] dark:text-[var(--fil-papier)]">
    <SiteHeader active="docs" />

    <main class="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">
        {{ t.site.docsEyebrow }}
      </p>
      <h1 class="mt-4 text-[clamp(2rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.03em]">
        {{ t.site.docsTitle }}
      </h1>
      <p class="mt-4 text-[1.02rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
        {{ t.site.docsIntro }}
      </p>

      <div class="mt-12 space-y-12">
        <section v-for="section in t.site.docsSections" :key="section.title" class="space-y-3">
          <h2 class="text-xl font-semibold tracking-[-0.02em]">{{ section.title }}</h2>
          <p class="leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">{{ section.body }}</p>
          <ul v-if="section.bullets?.length" class="space-y-2 text-sm">
            <li v-for="(bullet, index) in section.bullets" :key="index" class="flex gap-3">
              <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--fil-vermillon)]" aria-hidden="true" />
              <span>{{ bullet }}</span>
            </li>
          </ul>
        </section>
      </div>

      <div class="mt-14 flex flex-wrap gap-3 border-t border-[var(--fil-lin)] pt-10 dark:border-[var(--fil-nuit)]">
        <Button as-child class="h-11 rounded-full px-6">
          <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
        </Button>
        <Button as-child variant="outline" class="h-11 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-6 dark:border-[var(--fil-papier)]/25">
          <RouterLink to="/changelog">{{ t.site.navChangelog }}</RouterLink>
        </Button>
      </div>
    </main>
  </div>
</template>

<style scoped>
h1,
h2 {
  font-family: var(--fil-font-display);
  font-variation-settings: "SOFT" 100, "WONK" 0;
  font-optical-sizing: auto;
}
</style>
