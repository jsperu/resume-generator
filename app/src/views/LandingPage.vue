<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { onMounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FilLockup from '@/components/FilLockup.vue'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { theme, toggleTheme } = useTheme()

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.landing.pageTitle}`
}, { immediate: true })

onMounted(() => {
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
  store.ensureLoaded()
})
</script>

<template>
  <div class="landing min-h-dvh bg-[var(--fil-papier)] text-[var(--fil-encre)] dark:bg-[var(--fil-encre)] dark:text-[var(--fil-papier)]">
    <div class="landing-atmosphere pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div class="landing-glow" />
      <div class="landing-grain" />
    </div>

    <header class="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
      <FilLockup :height="44" />
      <nav class="hidden items-center gap-6 text-sm text-[var(--fil-graphite)] md:flex dark:text-[var(--fil-lin)]">
        <a class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]" href="#how">{{ t.landing.navHow }}</a>
        <a class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]" href="#download">{{ t.landing.navDesktop }}</a>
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

    <main class="relative z-10">
      <section class="mx-auto grid w-full max-w-6xl items-center gap-10 overflow-hidden px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 lg:pb-24 lg:pt-12">
        <div class="landing-copy max-w-xl lg:py-6">
          <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">
            {{ t.landing.eyebrow }}
          </p>
          <h1 class="mt-5 text-[clamp(2.6rem,5vw,4.1rem)] leading-[0.94] font-semibold tracking-[-0.035em]">
            {{ t.landing.title }}<span class="ml-[0.06em] inline-block size-[0.15em] translate-y-[-0.02em] rounded-full bg-[var(--fil-vermillon)] align-baseline" aria-hidden="true" />
          </h1>
          <p class="mt-4 font-mono text-[0.78rem] font-medium tracking-[0.14em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
            {{ t.landing.subtitle }}
          </p>
          <p class="mt-5 max-w-md text-[1.02rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
            {{ t.landing.body }}
          </p>
          <div class="mt-9 flex flex-wrap items-center gap-3">
            <Button as-child class="h-12 rounded-full px-7 text-base">
              <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
            </Button>
            <span class="inline-flex h-12 items-center rounded-full border border-[var(--fil-encre)]/15 px-7 text-base text-[var(--fil-graphite)] dark:border-[var(--fil-papier)]/20 dark:text-[var(--fil-lin)]">
              {{ t.landing.desktopSoon }}
            </span>
          </div>
          <p class="mt-8 font-mono text-[0.68rem] tracking-[0.14em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
            {{ t.landing.meta }}
          </p>
        </div>

        <div class="landing-visual relative min-w-0">
          <div class="landing-visual-frame overflow-hidden rounded-sm shadow-[0_28px_80px_-36px_rgba(28,27,34,0.55)] ring-1 ring-[var(--fil-encre)]/8 dark:ring-[var(--fil-papier)]/10">
            <img
              src="/mock-editor.png"
              width="1440"
              height="900"
              class="landing-hero-img block h-auto w-full"
              :alt="t.landing.visualAlt"
              decoding="async"
              fetchpriority="high"
            />
          </div>
        </div>
      </section>

      <section id="how" class="border-t border-[var(--fil-lin)] bg-[color-mix(in_srgb,var(--fil-papier)_92%,var(--fil-lin))] dark:border-[var(--fil-nuit)] dark:bg-[var(--fil-nuit)]">
        <div class="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-14 lg:py-20">
          <div>
            <h2 class="text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.02em]">
              {{ t.landing.howTitle }}
            </h2>
            <p class="mt-4 max-w-md text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
              {{ t.landing.howBody }}
            </p>
            <ul class="mt-8 space-y-4 text-sm">
              <li v-for="(step, index) in t.landing.steps" :key="index" class="flex gap-3">
                <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--fil-vermillon)]" aria-hidden="true" />
                <span>{{ step }}</span>
              </li>
            </ul>
          </div>
          <figure class="overflow-hidden rounded-sm shadow-[0_22px_60px_-30px_rgba(28,27,34,0.5)] ring-1 ring-[var(--fil-encre)]/8 dark:ring-[var(--fil-papier)]/10">
            <img
              src="/mock-cv-presentation.png"
              width="1200"
              height="900"
              class="block h-auto w-full"
              :alt="t.landing.cvAlt"
              loading="lazy"
              decoding="async"
            />
          </figure>
        </div>
      </section>

      <section id="download" class="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
        <div class="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div class="max-w-lg">
            <h2 class="text-[clamp(1.75rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.02em]">
              {{ t.landing.downloadTitle }}
            </h2>
            <p class="mt-4 text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
              {{ t.landing.downloadBody }}
            </p>
          </div>
          <div class="flex flex-wrap gap-3">
            <Button as-child class="h-11 rounded-full px-6">
              <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
            </Button>
            <span class="inline-flex h-11 items-center rounded-full border border-[var(--fil-encre)]/15 px-6 text-sm text-[var(--fil-graphite)] dark:border-[var(--fil-papier)]/20 dark:text-[var(--fil-lin)]">
              {{ t.landing.desktopSoon }}
            </span>
          </div>
        </div>
      </section>
    </main>

    <footer class="relative z-10 border-t border-[var(--fil-lin)] dark:border-[var(--fil-nuit)]">
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-[var(--fil-graphite)] sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-[var(--fil-lin)]">
        <p>{{ t.landing.footer }}</p>
        <div class="flex flex-wrap gap-4">
          <a class="underline-offset-2 hover:underline" href="#how">{{ t.landing.navHow }}</a>
          <RouterLink class="underline-offset-2 hover:underline" to="/app">{{ t.landing.openApp }}</RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  position: relative;
  font-family: var(--fil-font-text);
}

.landing h1,
.landing h2 {
  font-family: var(--fil-font-display);
  font-variation-settings: "SOFT" 100, "WONK" 0;
  font-optical-sizing: auto;
}

.landing-atmosphere {
  z-index: 0;
}

.landing-glow {
  position: absolute;
  inset: -20% 10% auto -10%;
  height: 55%;
  background:
    radial-gradient(ellipse at 20% 30%, color-mix(in srgb, var(--fil-corail-pale) 55%, transparent), transparent 58%),
    radial-gradient(ellipse at 80% 10%, color-mix(in srgb, var(--fil-lin) 70%, transparent), transparent 50%);
  opacity: 0.85;
}

:global(html.dark) .landing-glow {
  background:
    radial-gradient(ellipse at 25% 20%, color-mix(in srgb, var(--fil-nuit) 80%, var(--fil-vermillon)), transparent 55%),
    radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--fil-nuit) 90%, transparent), transparent 45%);
  opacity: 0.9;
}

.landing-grain {
  position: absolute;
  inset: 0;
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}

.landing-hero-img {
  display: block;
  width: 100%;
  height: auto;
}
</style>
