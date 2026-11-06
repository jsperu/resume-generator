<script setup lang="ts">
import { Moon, Sun, Trash2 } from '@lucide/vue'
import { ref } from 'vue'
import BannerBar from '@/components/BannerBar.vue'
import FilLockup from '@/components/FilLockup.vue'
import HomeShowcase from '@/components/HomeShowcase.vue'
import ImportDialog from '@/components/ImportDialog.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useBanner } from '@/composables/banner'
import { useImportFlow } from '@/composables/importFlow'
import { useScreen } from '@/composables/screen'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import { blankResume } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { show } = useBanner()
const { showWelcome, showEditor } = useScreen()
const { theme, toggleTheme } = useTheme()

const root = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const deleteId = ref('')

function onHome() {
  showWelcome()
  root.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

function cvLang() {
  return store.uiLang === 'en' ? 'en' : 'fr'
}

const { open: importOpen, repairs: importRepairs, start, confirm, cancel } = useImportFlow({
  lang: cvLang,
  apply: (data, issues, sourceName) => {
    const name = data.basics.name.trim() || sourceName || t.value.onboarding.importedName
    store.createVariant(name, data, cvLang())
    store.saveActive()
    showEditor()
    show({
      tone: 'ok',
      title: t.value.onboarding.importedTitle,
      errors: issues.length ? [t.value.importer.remaining, ...issues] : [],
    })
  },
})

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void start(file)
}

function onBlank() {
  store.createVariant(t.value.onboarding.blankName, blankResume(), cvLang())
  showEditor()
}

async function onExample() {
  try {
    await store.seedExample(t.value.exampleName)
    showEditor()
    show({ tone: 'ok', title: t.value.exampleLoaded, errors: [] })
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}

function onResume(id: string) {
  store.setActive(id)
  showEditor()
}

function confirmDelete() {
  if (!deleteId.value) return
  store.removeVariant(deleteId.value)
  deleteId.value = ''
}

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(store.uiLang === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
</script>

<template>
  <div ref="root" class="flex h-dvh flex-col overflow-auto bg-background text-foreground">
    <header class="flex h-16 shrink-0 items-center justify-between gap-3 px-5 sm:px-8">
      <button type="button" class="rounded-sm focus-visible:ring-2 focus-visible:ring-ring" :aria-label="t.home" @click="onHome">
        <FilLockup :height="48" />
      </button>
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
      </div>
    </header>

    <BannerBar />

    <main class="relative mx-auto grid w-full max-w-6xl flex-1 items-start gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12 lg:py-14">
      <section class="relative z-10 lg:py-6 lg:pr-28">
        <p class="font-mono text-[0.72rem] font-medium tracking-[0.22em] text-[var(--fil-vermillon)] uppercase">{{ t.hero.eyebrow }}</p>
        <h1 class="mt-5 text-[clamp(2.45rem,4vw,3.8rem)] leading-[0.96] font-semibold tracking-[-0.035em]">
          {{ t.hero.titleLead }}<br>
          {{ t.hero.titleTail }}<span class="ml-[0.08em] inline-block size-[0.16em] translate-y-[-0.02em] rounded-full bg-[var(--fil-vermillon)] align-baseline" aria-hidden="true" />
        </h1>
        <p class="mt-6 max-w-sm text-[0.98rem] leading-relaxed text-muted-foreground">{{ t.hero.body }}</p>
        <div class="mt-8 flex flex-wrap items-center gap-4">
          <Button type="button" class="h-11 rounded-full px-6" @click="onBlank">{{ t.hero.createCta }}</Button>
          <Button type="button" variant="link" class="h-11 px-0 text-muted-foreground" @click="onExample">{{ t.hero.exampleCta }}</Button>
        </div>
        <p class="mt-8 max-w-sm font-mono text-[0.68rem] tracking-[0.12em] text-muted-foreground uppercase">{{ t.hero.meta }}</p>
        <svg class="pointer-events-none absolute top-4 right-0 hidden h-[94%] w-28 text-foreground lg:block" viewBox="0 0 96 640" fill="none" aria-hidden="true">
          <path class="hero-thread" d="M14 16 H74 V40 H14 V64 H86 V88 H14 V112 H50 V136 H74 V160 H14 V184 H86 V208 H14 V232 H50 V256 H74 V280 H14 V304 H86 V328 H14 V352 H50 V376 H74 V400 H14 V424 H86 V448 H14 V472 H50" />
          <circle class="hero-thread-dot" cx="64" cy="472" r="5.5" />
        </svg>
      </section>

      <HomeShowcase>
        <p class="text-sm text-muted-foreground">{{ t.onboarding.subtitle }}</p>

        <div v-if="store.savedVariants.length" class="space-y-2">
          <p class="text-sm font-medium">{{ t.onboarding.resumeTitle }}</p>
          <ul class="space-y-2">
            <li v-for="variant in store.savedVariants" :key="variant.id" class="flex gap-2">
              <Button type="button" variant="outline" class="min-w-0 flex-1 justify-between bg-background" @click="onResume(variant.id)">
                <span class="truncate">{{ variant.name }}</span>
                <span class="font-mono text-xs tracking-wide text-muted-foreground">{{ formatDate(variant.updatedAt) }}</span>
              </Button>
              <Button type="button" variant="outline" size="icon" :aria-label="t.delete" @click="deleteId = variant.id">
                <Trash2 />
              </Button>
            </li>
          </ul>
        </div>

        <div class="space-y-3">
          <Button type="button" class="w-full" @click="fileInput?.click()">
            {{ t.onboarding.importCta }}
          </Button>
          <p class="text-xs text-muted-foreground">{{ t.onboarding.importHint }}</p>
          <p v-if="!store.savedVariants.length" class="text-sm text-muted-foreground">
            <button type="button" class="underline underline-offset-2 hover:text-foreground" @click="onBlank">{{ t.onboarding.blankCta }}</button>
            <span aria-hidden="true"> · </span>
            <button type="button" class="underline underline-offset-2 hover:text-foreground" @click="onExample">{{ t.onboarding.exampleCta }}</button>
          </p>
          <input
            ref="fileInput"
            class="sr-only"
            type="file"
            accept=".json,.md,.markdown,application/json,text/markdown"
            tabindex="-1"
            @change="onFile"
          />
        </div>

        <div class="space-y-2 text-sm">
          <p class="text-sm font-medium">{{ t.onboarding.aboutTitle }}</p>
          <p class="text-muted-foreground">{{ t.onboarding.aboutIntro }}</p>
          <p class="text-muted-foreground">{{ t.onboarding.aboutAnyJson }}</p>
          <p class="text-muted-foreground">{{ t.onboarding.aboutMarkdown }}</p>
          <p class="text-muted-foreground">{{ t.onboarding.aboutPdf }}</p>
          <ul class="flex flex-wrap gap-x-4 gap-y-1">
            <li><a class="underline" href="https://jsonresume.org" target="_blank" rel="noreferrer noopener">{{ t.onboarding.docsLink }}</a></li>
            <li><a class="underline" href="https://jsonresume.org/schema/" target="_blank" rel="noreferrer noopener">{{ t.onboarding.schemaLink }}</a></li>
            <li><a class="underline" href="https://github.com/jsonresume/resume-schema" target="_blank" rel="noreferrer noopener">{{ t.onboarding.repoLink }}</a></li>
          </ul>
        </div>
      </HomeShowcase>
    </main>

    <Dialog :open="Boolean(deleteId)" @update:open="(value) => { if (!value) deleteId = '' }">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t.deleteTitle }}</DialogTitle>
          <DialogDescription>{{ t.deleteBody }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" @click="deleteId = ''">{{ t.cancel }}</Button>
          <Button type="button" variant="destructive" @click="confirmDelete">{{ t.confirmDelete }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <ImportDialog v-model:open="importOpen" :repairs="importRepairs" @confirm="confirm" @cancel="cancel" />
  </div>
</template>

<style scoped>
.hero-thread {
  fill: none;
  stroke: currentColor;
  stroke-width: 5.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1548 1548;
  animation: hero-thread-draw 3.4s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
}

.hero-thread-dot {
  fill: var(--fil-vermillon);
  transform-origin: 64px 472px;
  animation: hero-thread-drop 3.4s infinite;
}

@keyframes hero-thread-draw {
  0% { stroke-dashoffset: 1548; }
  44% { stroke-dashoffset: 0; }
  76% { stroke-dashoffset: 0; }
  97%, 100% { stroke-dashoffset: -1548; }
}

@keyframes hero-thread-drop {
  0%, 41% { transform: translateY(-110px); opacity: 1; }
  53% { transform: translateY(0); }
  56% { transform: translateY(0) scale(1.2, 0.8); }
  59% { transform: translateY(-14px); }
  63% { transform: translateY(0); }
  85% { opacity: 1; }
  95%, 100% { opacity: 0; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .hero-thread,
  .hero-thread-dot {
    animation: none;
  }

  .hero-thread {
    stroke-dashoffset: 0;
  }

  .hero-thread-dot {
    opacity: 1;
    transform: none;
  }
}
</style>
