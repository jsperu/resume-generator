<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { ApiError, fetchExample, requestPdf, validateResume } from '@/api/client'
import BasicsSection from '@/components/sections/BasicsSection.vue'
import CertificatesSection from '@/components/sections/CertificatesSection.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import EducationSection from '@/components/sections/EducationSection.vue'
import InterestsSection from '@/components/sections/InterestsSection.vue'
import LanguagesSection from '@/components/sections/LanguagesSection.vue'
import PreviewPane from '@/components/PreviewPane.vue'
import SkillsSection from '@/components/sections/SkillsSection.vue'
import WorkSection from '@/components/sections/WorkSection.vue'
import { useUi } from '@/composables/useUi'
import { saveBlob } from '@/lib/download'
import { blankResume, normalizeAccent, type Resume } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

interface Banner {
  tone: 'error' | 'ok'
  title: string
  errors: string[]
}

const store = useResumeStore()
const t = useUi()
const ready = ref(false)
const pane = ref<'edit' | 'preview'>('edit')
const banner = ref<Banner | null>(null)
const bannerEl = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const preview = ref<{ printPreview: () => boolean } | null>(null)
const deleteDialog = ref<{ open: () => void } | null>(null)
const exampleDialog = ref<{ open: () => void } | null>(null)
const accentDraft = ref('#059669')
const accentInvalid = ref(false)

const active = computed(() => store.active)

watch(() => store.active?.accent, (value) => {
  if (value) accentDraft.value = value
}, { immediate: true })

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `resume-generator — ${t.value.appTitle}`
}, { immediate: true })

watch(banner, async (value) => {
  if (!value) return
  await nextTick()
  bannerEl.value?.focus()
})

onMounted(async () => {
  store.ensureLoaded()
  if (!store.variants.length) {
    try {
      await store.seedExample(t.value.exampleName)
    } catch {
      store.createVariant(t.value.fallbackName, blankResume())
      banner.value = { tone: 'error', title: t.value.networkError, errors: [] }
    }
  }
  store.enablePreview()
  ready.value = true
})

function show(next: Banner) {
  banner.value = next
}

function onVariant(event: Event) {
  store.setActive((event.target as HTMLSelectElement).value)
}

function onVariantName(event: Event) {
  store.renameActive((event.target as HTMLInputElement).value)
}

function onCvLang(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value === 'fr' || value === 'en') store.setCvLang(value)
}

function onColor(event: Event) {
  const value = (event.target as HTMLInputElement).value
  accentInvalid.value = false
  if (store.setAccent(value)) accentDraft.value = value
}

function onAccentInput(event: Event) {
  accentDraft.value = (event.target as HTMLInputElement).value
  accentInvalid.value = false
}

function commitAccent() {
  const next = normalizeAccent(accentDraft.value)
  if (!next) {
    accentInvalid.value = true
    return
  }
  accentInvalid.value = false
  store.setAccent(next)
  accentDraft.value = next
}

function onNew() {
  store.createVariant(t.value.newName, blankResume(), active.value?.lang ?? 'fr', active.value?.accent ?? '#059669')
}

function onDuplicate() {
  store.duplicateActive(`${t.value.copyPrefix} ${active.value?.name ?? ''}`.trim())
}

function onDelete() {
  store.removeActive(t.value.fallbackName)
}

async function onExample() {
  try {
    const data = await fetchExample()
    store.importResume(data)
    show({ tone: 'ok', title: t.value.exampleLoaded, errors: [] })
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}

async function onExportJson() {
  const data = active.value?.data
  if (!data) return
  try {
    const errors = await validateResume(data)
    if (errors.length) {
      show({ tone: 'error', title: t.value.exportBlocked, errors })
      return
    }
    saveBlob(new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' }), 'cv.json')
    show({ tone: 'ok', title: t.value.jsonOk, errors: [] })
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}

async function onExportPdf() {
  const current = active.value
  if (!current) return
  try {
    const blob = await requestPdf(current.data, current.lang, current.accent)
    saveBlob(blob, 'cv.pdf')
    show({ tone: 'ok', title: t.value.pdfOk, errors: [] })
  } catch (error) {
    if (error instanceof ApiError && error.errors?.length) {
      show({ tone: 'error', title: t.value.exportBlocked, errors: error.errors })
      return
    }
    show({ tone: 'error', title: t.value.pdfFail, errors: [] })
  }
}

function onPrint() {
  if (!preview.value?.printPreview()) {
    show({ tone: 'error', title: t.value.pdfFail, errors: [] })
  }
}

async function onImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    show({ tone: 'error', title: t.value.importInvalid, errors: [t.value.invalidJson] })
    return
  }
  try {
    const errors = await validateResume(parsed)
    if (errors.length) {
      show({ tone: 'error', title: t.value.importInvalid, errors })
      return
    }
    store.importResume(parsed as Resume)
    show({ tone: 'ok', title: t.value.importOk, errors: [] })
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}
</script>

<template>
  <div class="app">
    <a class="skip" href="#editor">{{ t.skipEditor }}</a>
    <a class="skip" href="#preview">{{ t.skipPreview }}</a>

    <header class="topbar">
      <div class="brand-row">
        <div class="brand">
          <span class="logo" aria-hidden="true">RG</span>
          <div>
            <p class="product">resume-generator</p>
            <h1>{{ t.appTitle }}</h1>
          </div>
        </div>
        <div class="lang-switch" role="group" :aria-label="t.uiLanguage">
          <button type="button" :aria-pressed="store.uiLang === 'fr'" @click="store.setUiLang('fr')">FR</button>
          <button type="button" :aria-pressed="store.uiLang === 'en'" @click="store.setUiLang('en')">EN</button>
        </div>
      </div>

      <div v-if="active" class="controls-row">
        <div class="field">
          <label for="variant">{{ t.variant }}</label>
          <select id="variant" :value="store.activeId" @change="onVariant">
            <option v-for="variant in store.variants" :key="variant.id" :value="variant.id">{{ variant.name }}</option>
          </select>
        </div>
        <div class="field field-grow">
          <label for="variant-name">{{ t.variantName }}</label>
          <input id="variant-name" :value="active.name" maxlength="80" @input="onVariantName" />
        </div>
        <div class="field">
          <label for="cv-lang">{{ t.cvLanguage }}</label>
          <select id="cv-lang" :value="active.lang" @change="onCvLang">
            <option value="fr">{{ t.french }}</option>
            <option value="en">{{ t.english }}</option>
          </select>
        </div>
        <div class="field">
          <label for="accent">{{ t.accent }}</label>
          <input id="accent" type="color" :value="active.accent" @input="onColor" />
        </div>
        <div class="field">
          <label for="accent-hex">{{ t.accentHex }}</label>
          <input
            id="accent-hex"
            :value="accentDraft"
            spellcheck="false"
            maxlength="7"
            :aria-invalid="accentInvalid || undefined"
            :aria-describedby="accentInvalid ? 'accent-error' : undefined"
            @input="onAccentInput"
            @blur="commitAccent"
          />
          <p v-if="accentInvalid" id="accent-error" class="field-error">{{ t.accentInvalid }}</p>
        </div>
      </div>

      <div class="actions-row">
        <div class="group" role="group" :aria-label="t.variantActions">
          <button type="button" class="btn" :disabled="!ready" @click="onNew">{{ t.new }}</button>
          <button type="button" class="btn" :disabled="!active" @click="onDuplicate">{{ t.duplicate }}</button>
          <button type="button" class="btn btn-danger" :disabled="!active" @click="deleteDialog?.open()">{{ t.delete }}</button>
        </div>
        <div class="group" role="group" :aria-label="t.fileActions">
          <button type="button" class="btn" :disabled="!active" @click="fileInput?.click()">{{ t.import }}</button>
          <input ref="fileInput" class="visually-hidden" type="file" accept="application/json,.json" tabindex="-1" @change="onImport" />
          <button type="button" class="btn" :disabled="!active" @click="onExportJson">{{ t.exportJson }}</button>
          <button type="button" class="btn btn-primary" :disabled="!active" @click="onExportPdf">{{ t.exportPdf }}</button>
          <button type="button" class="btn" :disabled="!active" @click="onPrint">{{ t.print }}</button>
          <button type="button" class="btn" :disabled="!active" @click="exampleDialog?.open()">{{ t.loadExample }}</button>
        </div>
      </div>
      <p class="save-note">{{ t.saved }}</p>
    </header>

    <div
      v-if="banner"
      ref="bannerEl"
      tabindex="-1"
      class="banner"
      :class="banner.tone === 'error' ? 'banner-error' : 'banner-ok'"
      :role="banner.tone === 'error' ? 'alert' : 'status'"
    >
      <div>
        <p>{{ banner.title }}</p>
        <ul v-if="banner.errors.length">
          <li v-for="error in banner.errors" :key="error">{{ error }}</li>
        </ul>
      </div>
      <button type="button" class="btn" @click="banner = null">{{ t.close }}</button>
    </div>

    <div class="panes" role="group" :aria-label="t.previewPane">
      <button type="button" :aria-pressed="pane === 'edit'" @click="pane = 'edit'">{{ t.editPane }}</button>
      <button type="button" :aria-pressed="pane === 'preview'" @click="pane = 'preview'">{{ t.previewPane }}</button>
    </div>

    <div v-if="!ready" class="loading">{{ t.loading }}</div>
    <div v-else class="workspace" :data-pane="pane">
      <main id="editor" tabindex="-1">
        <BasicsSection />
        <SkillsSection />
        <WorkSection />
        <EducationSection />
        <CertificatesSection />
        <LanguagesSection />
        <InterestsSection />
        <p class="local-note">{{ t.localOnly }}</p>
      </main>
      <aside id="preview" tabindex="-1" :aria-labelledby="'preview-heading'">
        <PreviewPane ref="preview" />
      </aside>
    </div>

    <ConfirmDialog
      ref="deleteDialog"
      :title="t.deleteTitle"
      :body="t.deleteBody"
      :confirm-label="t.confirmDelete"
      :cancel-label="t.cancel"
      danger
      @confirm="onDelete"
    />
    <ConfirmDialog
      ref="exampleDialog"
      :title="t.confirmExampleTitle"
      :body="t.confirmExampleBody"
      :confirm-label="t.confirmExample"
      :cancel-label="t.cancel"
      @confirm="onExample"
    />
  </div>
</template>
