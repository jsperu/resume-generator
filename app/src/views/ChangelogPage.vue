<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import changelogMd from '../../../CHANGELOG.md?raw'
import SiteHeader from '@/components/SiteHeader.vue'
import { Button } from '@/components/ui/button'
import { useUi } from '@/composables/useUi'
import { parseChangelog, stripMdLinks } from '@/lib/changelog'
import { useResumeStore } from '@/stores/resume'

const GITHUB_RELEASES = 'https://github.com/jsperu/resume-generator/releases'

const store = useResumeStore()
const t = useUi()
const releases = computed(() => parseChangelog(changelogMd))

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.site.changelogTitle}`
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
    <SiteHeader active="changelog" />

    <main class="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">
        {{ t.site.changelogEyebrow }}
      </p>
      <h1 class="mt-4 text-[clamp(2rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.03em]">
        {{ t.site.changelogTitle }}
      </h1>
      <p class="mt-4 text-[1.02rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
        {{ t.site.changelogIntro }}
      </p>
      <p class="mt-3">
        <a class="text-sm underline underline-offset-2" :href="GITHUB_RELEASES" target="_blank" rel="noreferrer noopener">
          {{ t.site.changelogGithub }}
        </a>
      </p>

      <ol class="mt-12 space-y-12">
        <li v-for="release in releases" :key="release.version" class="border-t border-[var(--fil-lin)] pt-8 dark:border-[var(--fil-nuit)]">
          <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 class="text-2xl font-semibold tracking-[-0.02em]">
              <a
                v-if="release.href"
                class="hover:underline"
                :href="release.href"
                target="_blank"
                rel="noreferrer noopener"
              >{{ release.version }}</a>
              <span v-else>{{ release.version }}</span>
            </h2>
            <time v-if="release.date" class="font-mono text-xs tracking-wide text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
              {{ release.date }}
            </time>
          </div>

          <div v-for="(section, sIndex) in release.sections" :key="`${release.version}-${sIndex}`" class="mt-5">
            <h3 v-if="section.heading" class="font-mono text-[0.7rem] tracking-[0.16em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
              {{ section.heading }}
            </h3>
            <ul class="mt-2 space-y-2 text-sm leading-relaxed">
              <li v-for="(item, iIndex) in section.items" :key="iIndex" class="flex gap-3">
                <span class="mt-2 size-1 shrink-0 rounded-full bg-[var(--fil-vermillon)]" aria-hidden="true" />
                <span>{{ stripMdLinks(item) }}</span>
              </li>
            </ul>
          </div>
        </li>
      </ol>

      <div class="mt-14 flex flex-wrap gap-3">
        <Button as-child class="h-11 rounded-full px-6">
          <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
        </Button>
        <Button as-child variant="outline" class="h-11 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-6 dark:border-[var(--fil-papier)]/25">
          <RouterLink to="/docs">{{ t.site.navDocs }}</RouterLink>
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
