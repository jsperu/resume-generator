<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import SiteHeader from '@/components/SiteHeader.vue'
import { Button } from '@/components/ui/button'
import { useUi } from '@/composables/useUi'
import { GITHUB_URL, resolveLatestDmgUrl } from '@/lib/github-release'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()

const loading = ref(true)
const hasDmg = ref(false)
const releaseTag = ref<string | null>(null)
const dmgHref = ref<string | null>(null)

const ctaLabel = computed(() => {
  if (loading.value) return t.value.downloads.resolving
  return hasDmg.value ? t.value.downloads.dmgCta : t.value.downloads.soonCta
})

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.downloads.pageTitle}`
}, { immediate: true })

onMounted(() => {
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
</script>

<template>
  <div class="downloads min-h-dvh bg-[var(--fil-landing-bg)] text-[var(--fil-encre)] dark:bg-[var(--fil-encre)] dark:text-[var(--fil-landing-bg)]">
    <div class="downloads-atmosphere pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div class="downloads-glow" />
      <div class="downloads-grain" />
    </div>

    <div class="relative z-10">
      <SiteHeader active="downloads" />
    </div>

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
        <!-- Direct .dmg only — never link to GitHub Releases. -->
        <Button
          v-if="hasDmg && dmgHref"
          as-child
          class="h-12 rounded-full px-7 text-base"
        >
          <a
            data-testid="downloads-dmg"
            :href="dmgHref"
            target="_blank"
            rel="noreferrer noopener"
          >
            {{ ctaLabel }}
          </a>
        </Button>
        <Button
          v-else
          type="button"
          class="h-12 rounded-full px-7 text-base"
          disabled
          data-testid="downloads-dmg"
          :aria-disabled="true"
        >
          {{ ctaLabel }}
        </Button>
        <Button as-child variant="outline" class="h-12 rounded-full border-[var(--fil-encre)]/20 bg-transparent px-7 text-base dark:border-[var(--fil-landing-bg)]/25">
          <RouterLink to="/app">{{ t.landing.openApp }}</RouterLink>
        </Button>
      </div>

      <p v-if="hasDmg && releaseTag" class="mt-4 font-mono text-[0.72rem] tracking-[0.12em] text-[var(--fil-graphite)] uppercase dark:text-[var(--fil-lin)]">
        {{ t.downloads.tagLabel }} {{ releaseTag }}
      </p>
      <p v-else-if="!loading" class="mt-4 max-w-md text-sm leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
        {{ t.downloads.soonHint }}
      </p>

      <section class="mt-14 border-t border-[var(--fil-landing-line)] pt-10 dark:border-[var(--fil-nuit)]">
        <h2 class="text-[1.35rem] font-semibold tracking-[-0.02em]">{{ t.downloads.installTitle }}</h2>
        <ol class="mt-5 space-y-3 text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
          <li v-for="(step, index) in t.downloads.installSteps" :key="index" class="flex gap-3">
            <span class="mt-0.5 font-mono text-[0.75rem] text-[var(--fil-vermillon)]">{{ index + 1 }}.</span>
            <span>{{ step }}</span>
          </li>
        </ol>

        <h3 class="mt-10 text-[1.05rem] font-semibold tracking-[-0.02em]">{{ t.downloads.visualGuideTitle }}</h3>
        <div
          class="mt-4 grid gap-3 sm:grid-cols-3"
          data-testid="downloads-gatekeeper-visual"
          aria-hidden="true"
        >
          <div
            v-for="(label, index) in t.downloads.visualLabels"
            :key="label"
            class="rounded-xl border border-[var(--fil-landing-line)] bg-[var(--fil-landing-panel)] p-4 dark:border-[var(--fil-nuit)] dark:bg-[var(--fil-nuit)]"
          >
            <span class="font-mono text-[0.7rem] text-[var(--fil-vermillon)]">{{ index + 1 }}</span>
            <div class="mt-3 flex h-20 items-center justify-center">
              <svg v-if="index === 0" viewBox="0 0 120 64" class="h-16 w-full text-[var(--fil-encre)] dark:text-[var(--fil-papier)]">
                <rect x="8" y="10" width="36" height="34" rx="7" fill="currentColor" opacity="0.08" stroke="currentColor" stroke-width="1.5" />
                <path d="M18 20 H34 V24 H18 V28 H36 V32 H18 V36 H28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                <circle cx="30" cy="36" r="1.5" fill="var(--fil-vermillon)" />
                <path d="M52 28 H70" stroke="var(--fil-vermillon)" stroke-width="2.5" stroke-linecap="round" />
                <path d="M64 22 L72 28 L64 34" fill="none" stroke="var(--fil-vermillon)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
                <rect x="78" y="10" width="36" height="34" rx="7" fill="currentColor" opacity="0.08" stroke="currentColor" stroke-width="1.5" />
              </svg>
              <svg v-else-if="index === 1" viewBox="0 0 120 64" class="h-16 w-full">
                <rect x="8" y="8" width="32" height="30" rx="6" fill="var(--fil-papier)" stroke="var(--fil-encre)" stroke-width="1.5" class="dark:fill-[var(--fil-encre)] dark:stroke-[var(--fil-papier)]" />
                <rect x="48" y="10" width="64" height="42" rx="6" fill="white" stroke="var(--fil-encre)" stroke-width="1.5" class="dark:fill-[var(--fil-encre)] dark:stroke-[var(--fil-papier)]" />
                <rect x="52" y="14" width="56" height="12" rx="3" fill="var(--fil-vermillon)" />
                <text x="80" y="22.5" text-anchor="middle" font-size="7" fill="#fff" font-family="sans-serif" font-weight="600">Ouvrir</text>
              </svg>
              <svg v-else viewBox="0 0 120 64" class="h-16 w-full">
                <rect x="16" y="10" width="88" height="44" rx="8" fill="white" stroke="var(--fil-encre)" stroke-width="1.5" class="dark:fill-[var(--fil-encre)] dark:stroke-[var(--fil-papier)]" />
                <rect x="70" y="36" width="26" height="10" rx="3" fill="var(--fil-vermillon)" />
                <text x="83" y="43.5" text-anchor="middle" font-size="6" fill="#fff" font-family="sans-serif" font-weight="600">Ouvrir</text>
              </svg>
            </div>
            <p class="mt-2 text-center text-sm text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">{{ label }}</p>
          </div>
        </div>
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
.downloads {
  position: relative;
  font-family: var(--fil-font-text);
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
