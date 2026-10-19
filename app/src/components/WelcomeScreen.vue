<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { ref } from 'vue'
import BannerBar from '@/components/BannerBar.vue'
import ImportDialog from '@/components/ImportDialog.vue'
import { Button } from '@/components/ui/button'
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
const { showEditor } = useScreen()
const { theme, toggleTheme } = useTheme()

const fileInput = ref<HTMLInputElement | null>(null)

function cvLang() {
  return store.uiLang === 'en' ? 'en' : 'fr'
}

const { open: importOpen, repairs: importRepairs, start, confirm, cancel } = useImportFlow({
  lang: cvLang,
  apply: (data, issues, sourceName) => {
    const name = data.basics.name.trim() || sourceName || t.value.onboarding.importedName
    store.createVariant(name, data, cvLang())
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
  <div class="flex h-dvh flex-col overflow-auto bg-background text-foreground">
    <header class="flex items-center justify-between gap-2 border-b px-4 py-2">
      <p class="text-sm font-medium">resume-generator</p>
      <div class="flex items-center gap-1">
        <div class="flex items-center" role="group" :aria-label="t.uiLanguage">
          <Button type="button" size="sm" :variant="store.uiLang === 'fr' ? 'default' : 'ghost'" :aria-pressed="store.uiLang === 'fr'" @click="store.setUiLang('fr')">FR</Button>
          <Button type="button" size="sm" :variant="store.uiLang === 'en' ? 'default' : 'ghost'" :aria-pressed="store.uiLang === 'en'" @click="store.setUiLang('en')">EN</Button>
        </div>
        <Button type="button" variant="ghost" size="icon" :aria-label="theme === 'dark' ? t.themeToLight : t.themeToDark" @click="toggleTheme">
          <Sun v-if="theme === 'dark'" />
          <Moon v-else />
        </Button>
      </div>
    </header>

    <BannerBar />

    <main class="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-10">
      <section class="space-y-3 text-center">
        <h1 class="text-2xl font-semibold">{{ t.onboarding.title }}</h1>
        <p class="text-sm text-muted-foreground">{{ t.onboarding.subtitle }}</p>
      </section>

      <section v-if="store.variants.length" class="space-y-2">
        <h2 class="text-sm font-medium">{{ t.onboarding.resumeTitle }}</h2>
        <ul class="space-y-2">
          <li v-for="variant in store.variants" :key="variant.id">
            <Button type="button" variant="outline" class="w-full justify-between" @click="onResume(variant.id)">
              <span class="truncate">{{ variant.name }}</span>
              <span class="text-xs text-muted-foreground">{{ formatDate(variant.updatedAt) }}</span>
            </Button>
          </li>
        </ul>
      </section>

      <section class="space-y-3">
        <Button type="button" class="w-full" @click="fileInput?.click()">
          {{ t.onboarding.importCta }}
        </Button>
        <p class="text-center text-xs text-muted-foreground">{{ t.onboarding.importHint }}</p>
        <div class="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" class="flex-1" @click="onBlank">{{ t.onboarding.blankCta }}</Button>
          <Button type="button" variant="outline" class="flex-1" @click="onExample">{{ t.onboarding.exampleCta }}</Button>
        </div>
        <input
          ref="fileInput"
          class="sr-only"
          type="file"
          accept=".json,.md,.markdown,application/json,text/markdown"
          tabindex="-1"
          @change="onFile"
        />
      </section>

      <section class="space-y-2 text-sm">
        <h2 class="font-medium">{{ t.onboarding.aboutTitle }}</h2>
        <p class="text-muted-foreground">{{ t.onboarding.aboutIntro }}</p>
        <p class="text-muted-foreground">{{ t.onboarding.aboutAnyJson }}</p>
        <p class="text-muted-foreground">{{ t.onboarding.aboutMarkdown }}</p>
        <p class="text-muted-foreground">{{ t.onboarding.aboutPdf }}</p>
        <ul class="flex flex-wrap gap-x-4 gap-y-1">
          <li><a class="underline" href="https://jsonresume.org" target="_blank" rel="noreferrer noopener">{{ t.onboarding.docsLink }}</a></li>
          <li><a class="underline" href="https://jsonresume.org/schema/" target="_blank" rel="noreferrer noopener">{{ t.onboarding.schemaLink }}</a></li>
          <li><a class="underline" href="https://github.com/jsonresume/resume-schema" target="_blank" rel="noreferrer noopener">{{ t.onboarding.repoLink }}</a></li>
        </ul>
      </section>
    </main>

    <ImportDialog v-model:open="importOpen" :repairs="importRepairs" @confirm="confirm" @cancel="cancel" />
  </div>
</template>
