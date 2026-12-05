<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FilLockup from '@/components/FilLockup.vue'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import {
  GITHUB_URL,
  LATEST_RELEASE_URL,
  RELEASES_URL,
  resolveLatestDmgUrl,
} from '@/lib/github-release'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { theme, toggleTheme } = useTheme()

const loading = ref(true)
const hasDmg = ref(false)
const releaseTag = ref<string | null>(null)
const dmgHref = ref(LATEST_RELEASE_URL)

const ctaLabel = computed(() =>
  hasDmg.value ? t.value.downloads.dmgCta : t.value.downloads.fallbackCta,
)

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.downloads.pageTitle}`
}, { immediate: true })

onMounted(() => {
  document.documentElement.classList.add('fil-marketing')
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
  store.ensureLoaded()
  void resolveLatestDmgUrl().then((result) => {
    dmgHref.value = result.href
    hasDmg.value = result.hasDmg
    releaseTag.value = result.tag
    loading.value = false
  })
})

onUnmounted(() => {
  document.documentElement.classList.remove('fil-marketing')
})
</script>

<template>
  <div class="downloads min-h-dvh bg-[var(--fil-landing-bg)] text-[var(--fil-encre)] dark:bg-[var(--fil-encre)] dark:text-[var(--fil-landing-bg)]">
    <div class="downloads-atmosphere pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div class="downloads-glow" />
      <div class="downloads-grain" />
    </div>

    <header class="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
      <RouterLink to="/" class="rounded-sm focus-visible:ring-2 focus-visible:ring-ring">
        <FilLockup :height="44" />
      </RouterLink>
      <nav class="hidden items-center gap-6 text-sm text-[var(--fil-graphite)] md:flex dark:text-[var(--fil-lin)]">
        <RouterLink class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-landing-bg)]" to="/">{{ t.landing.navHow }}</RouterLink>
        <span class="text-[var(--fil-encre)] dark:text-[var(--fil-landing-bg)]">{{ t.landing.navDownloads }}</span>
      </nav>
      <div class="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="min-w-11 font-mono text-xs tracking-wide"
          :aria-label="t.uiLanguage"
          @click="store.setUiLang(store.uiLang === 'fr' ? 'en' : 'fr')"
        >
          {{ store.uiLang === 'fr' ? 'FR' : 'EN' }}
        </Button>
        <Button type="button" variant="ghost" size="icon" :aria-label="theme === 'dark' ? t.themeToLight : t.themeToDark" @click="toggleTheme">
          <Sun v-if="theme === 'dark'" />
          <Moon v-else />
        </Button>
        <Button as-child class="ml-1 hidden h-10 rounded-full px-5 sm:inline-flex">
          <RouterLink to="/app">{{ t.landing.navStart }}</RouterLink>
        </Button>
      </div>
    </header>

    <main class="relative z-10 mx-auto w-full max-w-3xl px-5 pb-20 pt-12 sm:px-8 sm:pt-16">
      <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">
        {{ t.downloads.eyebrow }}
      </p>
      <h1 class="mt-5 text-[clamp(2.2rem,4.5vw,3.4rem)] leading-[0.96] font-semibold tracking-[-0.03em]">
        {{ t.downloads.title }}
      </h1>
      <p class="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
        {{ t.downloads.body }}
      </p>

      <div class="mt-10 flex flex-wrap items-center gap-3">
        <Button as-child class="h-12 rounded-full px-7 text-base" :disabled="loading">
          <a
            data-testid="downloads-dmg"
            :href="dmgHref"
            target="_blank"
            rel="noreferrer noopener"
          >
            {{ loading ? t.downloads.resolving : ctaLabel }}
          </a>
        </Button>
        <Button as-child variant="outline" class="h-12 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-7 text-base dark:border-[var(--fil-landing-bg)]/25">
          <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
        </Button>
      </div>

      <p v-if="hasDmg && releaseTag" class="mt-4 font-mono text-[0.72rem] tracking-[0.12em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
        {{ t.downloads.tagLabel }} {{ releaseTag }}
      </p>

      <section class="mt-14 border-t border-[var(--fil-landing-line)] pt-10 dark:border-[var(--fil-nuit)]">
        <h2 class="text-[1.35rem] font-semibold tracking-[-0.02em]">{{ t.downloads.installTitle }}</h2>
        <ol class="mt-5 space-y-3 text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
          <li v-for="(step, index) in t.downloads.installSteps" :key="index" class="flex gap-3">
            <span class="mt-0.5 font-mono text-[0.75rem] text-[var(--fil-vermillon)]">{{ index + 1 }}.</span>
            <span>{{ step }}</span>
          </li>
        </ol>
      </section>

      <section class="mt-12 rounded-sm bg-[var(--fil-landing-panel)] px-6 py-7 dark:bg-[var(--fil-nuit)]">
        <h2 class="text-[1.15rem] font-semibold tracking-[-0.02em]">{{ t.downloads.webTitle }}</h2>
        <p class="mt-3 text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
          {{ t.downloads.webBody }}
        </p>
        <div class="mt-5 flex flex-wrap gap-3">
          <Button as-child class="h-11 rounded-full px-6">
            <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
          </Button>
          <Button as-child variant="link" class="h-11 px-0 text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
            <a :href="GITHUB_URL" target="_blank" rel="noreferrer noopener">{{ t.landing.navGithub }}</a>
          </Button>
          <Button as-child variant="link" class="h-11 px-0 text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
            <a :href="RELEASES_URL" target="_blank" rel="noreferrer noopener">{{ t.landing.navReleases }}</a>
          </Button>
        </div>
      </section>
    </main>

    <footer class="relative z-10 border-t border-[var(--fil-landing-line)] dark:border-[var(--fil-nuit)]">
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-[var(--fil-graphite)] sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-[var(--fil-lin)]">
        <p>{{ t.landing.footer }}</p>
        <div class="flex flex-wrap gap-4">
          <RouterLink class="underline-offset-2 hover:underline" to="/">{{ t.downloads.backHome }}</RouterLink>
          <RouterLink class="underline-offset-2 hover:underline" to="/app">{{ t.landing.openApp }}</RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
:global(html.fil-marketing),
:global(html.fil-marketing body) {
  background: #F2F2F4;
  --background: #F2F2F4;
  --card: #F2F2F4;
  --popover: #F2F2F4;
  --secondary: #EBEBEF;
  --muted: #EBEBEF;
  --border: #DDDDE3;
  --input: #DDDDE3;
}

.downloads {
  position: relative;
  font-family: var(--fil-font-text);
  --fil-landing-bg: #F2F2F4;
  --fil-landing-panel: #EBEBEF;
  --fil-landing-line: #DDDDE3;
}

.downloads h1,
.downloads h2 {
  font-family: var(--fil-font-display);
  font-variation-settings: "SOFT" 0, "WONK" 0;
  font-optical-sizing: auto;
}

.downloads-atmosphere {
  z-index: 0;
}

.downloads-glow {
  position: absolute;
  inset: -18% 15% auto -8%;
  height: 48%;
  background:
    radial-gradient(ellipse at 18% 28%, color-mix(in srgb, #d8d8de 70%, transparent), transparent 58%),
    radial-gradient(ellipse at 78% 8%, color-mix(in srgb, #e4e4ea 55%, transparent), transparent 50%);
  opacity: 0.85;
}

:global(html.dark) .downloads-glow {
  background:
    radial-gradient(ellipse at 25% 20%, color-mix(in srgb, var(--fil-nuit) 80%, var(--fil-vermillon)), transparent 55%),
    radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--fil-nuit) 90%, transparent), transparent 45%);
  opacity: 0.9;
}

.downloads-grain {
  position: absolute;
  inset: 0;
  opacity: 0.03;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}
</style>
