<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FilLockup from '@/components/FilLockup.vue'
import LandingHeroCarousel from '@/components/LandingHeroCarousel.vue'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import { GITHUB_URL } from '@/lib/github-release'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { theme, toggleTheme } = useTheme()

/** Slogan sans point noir — le point vermillon est rendu à part. */
const heroTitle = computed(() => t.value.landing.title.replace(/\.+$/u, ''))

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.landing.pageTitle}`
}, { immediate: true })

onMounted(() => {
  document.documentElement.classList.add('fil-marketing')
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
  store.ensureLoaded()
})

onUnmounted(() => {
  document.documentElement.classList.remove('fil-marketing')
})
</script>

<template>
  <div class="landing min-h-dvh bg-[var(--fil-landing-bg)] text-[var(--fil-encre)] dark:bg-[var(--fil-encre)] dark:text-[var(--fil-landing-bg)]">
    <div class="landing-atmosphere pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div class="landing-glow" />
      <div class="landing-grain" />
    </div>

    <header class="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
      <FilLockup :height="44" />
      <nav class="hidden items-center gap-6 text-sm text-[var(--fil-graphite)] md:flex dark:text-[var(--fil-lin)]">
        <a class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-landing-bg)]" href="#how">{{ t.landing.navHow }}</a>
        <RouterLink class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-landing-bg)]" to="/downloads">{{ t.landing.navDownloads }}</RouterLink>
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
      <section class="landing-hero mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,0.95fr)] lg:gap-4 lg:pb-24 lg:pt-12">
        <div class="landing-copy relative max-w-xl lg:py-6">
          <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">
            {{ t.landing.eyebrow }}
          </p>
          <h1 class="mt-5 text-[clamp(2.6rem,5vw,4.1rem)] leading-[0.94] font-semibold tracking-[-0.035em]">
            {{ heroTitle }}<span class="landing-title-dot" aria-hidden="true">.</span>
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
            <Button as-child variant="outline" class="h-12 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-7 text-base dark:border-[var(--fil-landing-bg)]/25">
              <RouterLink data-testid="landing-download" to="/downloads">{{ t.landing.download }}</RouterLink>
            </Button>
          </div>
          <p class="mt-8 font-mono text-[0.68rem] tracking-[0.14em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
            {{ t.landing.meta }}
          </p>
        </div>

        <!-- Colonne dédiée au fil : gutter entre copy et carousel, sans chevauchement. -->
        <div class="landing-thread-gutter relative hidden h-full min-h-[22rem] overflow-hidden lg:block" aria-hidden="true">
          <svg class="landing-thread pointer-events-none absolute inset-x-0 top-8 h-[78%] w-full text-[var(--fil-encre)] dark:text-[var(--fil-landing-bg)]" viewBox="0 0 56 420" fill="none" preserveAspectRatio="xMidYMin meet">
            <path class="landing-thread-path" d="M8 8 H40 V36 H8 V64 H48 V92 H8 V120 H28 V148 H40 V176 H8 V204 H48 V232 H8 V260 H28 V288 H40 V316 H8 V344 H32" />
            <circle class="landing-thread-dot" cx="32" cy="344" r="4" />
          </svg>
        </div>

        <div class="landing-visual relative min-w-0 overflow-hidden">
          <LandingHeroCarousel />
        </div>
      </section>

      <section id="how" class="border-t border-[var(--fil-landing-line)] bg-[var(--fil-landing-panel)] dark:border-[var(--fil-nuit)] dark:bg-[var(--fil-nuit)]">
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
          <figure class="overflow-hidden rounded-sm bg-[var(--fil-landing-bg)] shadow-[0_22px_60px_-30px_rgba(28,27,34,0.45)] ring-1 ring-[var(--fil-encre)]/8 dark:ring-white/10">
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
            <Button as-child variant="outline" class="h-11 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-6 dark:border-[var(--fil-landing-bg)]/25">
              <RouterLink data-testid="landing-download-section" to="/downloads">{{ t.landing.viewDownloads }}</RouterLink>
            </Button>
            <Button as-child variant="link" class="h-11 px-0 text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
              <a :href="GITHUB_URL" target="_blank" rel="noreferrer noopener">{{ t.landing.navGithub }}</a>
            </Button>
          </div>
        </div>
      </section>
    </main>

    <footer class="relative z-10 border-t border-[var(--fil-landing-line)] dark:border-[var(--fil-nuit)]">
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-[var(--fil-graphite)] sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-[var(--fil-lin)]">
        <p>{{ t.landing.footer }}</p>
        <div class="flex flex-wrap gap-4">
          <RouterLink class="underline-offset-2 hover:underline" to="/downloads">{{ t.landing.navDownloads }}</RouterLink>
          <a class="underline-offset-2 hover:underline" :href="GITHUB_URL" target="_blank" rel="noreferrer noopener">GitHub</a>
          <RouterLink class="underline-offset-2 hover:underline" to="/app">{{ t.landing.openApp }}</RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* Neutralise le fond crème global (#fbf8f4) sur les pages marketing. */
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

.landing {
  position: relative;
  font-family: var(--fil-font-text);
  /* Surface marketing : gris clair froid, moins crème/beige. */
  --fil-landing-bg: #F2F2F4;
  --fil-landing-panel: #EBEBEF;
  --fil-landing-line: #DDDDE3;
}

.landing h1,
.landing h2 {
  font-family: var(--fil-font-display);
  /* SOFT 0 : évite le terminal en boule sur le « t » (lu comme un second point). */
  font-variation-settings: "SOFT" 0, "WONK" 0;
  font-optical-sizing: auto;
}

.landing-title-dot {
  color: var(--fil-vermillon);
  margin-left: 0.02em;
}

.landing-atmosphere {
  z-index: 0;
}

.landing-glow {
  position: absolute;
  inset: -20% 10% auto -10%;
  height: 55%;
  /* Glow neutre gris — plus de corail beige. */
  background:
    radial-gradient(ellipse at 18% 28%, color-mix(in srgb, #d6d6dc 72%, transparent), transparent 58%),
    radial-gradient(ellipse at 82% 8%, color-mix(in srgb, #e2e2e8 58%, transparent), transparent 50%);
  opacity: 0.88;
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
  opacity: 0.03;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size: 180px 180px;
}

.landing-copy {
  animation: landing-rise 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}

.landing-visual {
  animation: landing-rise 1.05s 0.12s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}

.landing-thread-path {
  fill: none;
  stroke: currentColor;
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 900 900;
  animation: landing-thread-draw 3.4s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
}

.landing-thread-gutter {
  justify-self: stretch;
}

.landing-thread-dot {
  fill: var(--fil-vermillon);
  transform-origin: 32px 344px;
  animation: landing-thread-drop 3.4s infinite;
}

@keyframes landing-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes landing-thread-draw {
  0% { stroke-dashoffset: 900; }
  44% { stroke-dashoffset: 0; }
  76% { stroke-dashoffset: 0; }
  97%, 100% { stroke-dashoffset: -900; }
}

@keyframes landing-thread-drop {
  0%, 41% { transform: translateY(-64px); opacity: 1; }
  53% { transform: translateY(0); }
  56% { transform: translateY(0) scale(1.2, 0.8); }
  59% { transform: translateY(-8px); }
  63% { transform: translateY(0); }
  85% { opacity: 1; }
  95%, 100% { opacity: 0; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .landing-copy,
  .landing-visual,
  .landing-thread-path,
  .landing-thread-dot {
    animation: none;
  }

  .landing-thread-path {
    stroke-dashoffset: 0;
  }

  .landing-thread-dot {
    opacity: 1;
    transform: none;
  }
}
</style>
