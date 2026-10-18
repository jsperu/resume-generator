<script setup lang="ts">
import { Moon, PanelLeft, Sun } from '@lucide/vue'
import { inject, onMounted, ref, watch } from 'vue'
import { ApiError, adaptResume, fetchExample, requestDocument, requestPdf, validateResume } from '@/api/client'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBanner } from '@/composables/banner'
import { useShell } from '@/composables/shell'
import { useUi } from '@/composables/useUi'
import { blankResume, normalizeAccent, type Resume } from '@/lib/cv'
import { describeIssues, describeRepairs } from '@/lib/import'
import { saveBlob } from '@/lib/download'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { show } = useBanner()
const { desktop, navOpen, toggleNav } = useShell()
const printPreview = inject<() => boolean>('printPreview', () => false)

const fileInput = ref<HTMLInputElement | null>(null)
const accentDraft = ref('#059669')
const accentInvalid = ref(false)
const theme = ref<'light' | 'dark'>('light')
const renameOpen = ref(false)
const renameDraft = ref('')
const deleteOpen = ref(false)
const exampleOpen = ref(false)
const importOpen = ref(false)
const importRepairs = ref<string[]>([])
const importPending = ref<Resume | null>(null)
const importIssues = ref<string[]>([])

const active = () => store.active

watch(() => store.active?.accent, (value) => {
  if (value) accentDraft.value = value
}, { immediate: true })

onMounted(() => {
  theme.value = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
})

function applyTheme(next: 'light' | 'dark') {
  theme.value = next
  document.documentElement.classList.toggle('dark', next === 'dark')
  localStorage.setItem('resume-generator.theme', next)
}

function onNew() {
  store.createVariant(t.value.newName, blankResume(), active()?.lang ?? 'fr', active()?.accent ?? '#059669')
}

function onDuplicate() {
  store.duplicateActive(`${t.value.copyPrefix} ${active()?.name ?? ''}`.trim())
}

function openRename() {
  renameDraft.value = active()?.name ?? ''
  renameOpen.value = true
}

function saveRename() {
  store.renameActive(renameDraft.value)
  renameOpen.value = false
}

function onDelete() {
  store.removeActive(t.value.fallbackName)
  deleteOpen.value = false
}

async function onExample() {
  exampleOpen.value = false
  try {
    const data = await fetchExample()
    store.importResume(data)
    show({ tone: 'ok', title: t.value.exampleLoaded, errors: [] })
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}

function onColor(event: Event) {
  const value = (event.target as HTMLInputElement).value
  accentInvalid.value = false
  if (store.setAccent(value)) accentDraft.value = value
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

function setCvLang(value: unknown) {
  if (value === 'fr' || value === 'en') store.setCvLang(value)
}

function setVariant(value: unknown) {
  if (typeof value === 'string') store.setActive(value)
}

async function onExportJson() {
  const data = active()?.data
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

async function onExportDocument(path: string, filename: string, okTitle: string) {
  const current = active()
  if (!current) return
  try {
    const blob = await requestDocument(path, current.data, current.lang, current.accent)
    saveBlob(blob, filename)
    show({ tone: 'ok', title: okTitle, errors: [] })
  } catch (error) {
    if (error instanceof ApiError && error.errors?.length) {
      show({ tone: 'error', title: t.value.exportBlocked, errors: error.errors })
      return
    }
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}

async function onExportPdf() {
  const current = active()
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
    if (printPreview()) {
      show({ tone: 'ok', title: t.value.pdfFallback, errors: [] })
      return
    }
    show({ tone: 'error', title: t.value.pdfFail, errors: [] })
  }
}

function onPrint() {
  if (!printPreview()) show({ tone: 'error', title: t.value.pdfFail, errors: [] })
}

function applyImport(data: Resume, issues: string[]) {
  store.remember()
  store.importResume(data)
  show({
    tone: 'ok',
    title: t.value.importOk,
    errors: issues.length ? [t.value.importer.remaining, ...issues] : [],
  })
}

function confirmImport() {
  const data = importPending.value
  importOpen.value = false
  importPending.value = null
  if (data) applyImport(data, importIssues.value)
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
    const adapted = await adaptResume(parsed, active()?.lang ?? 'fr')
    if (adapted.errors.length) {
      show({ tone: 'error', title: t.value.importInvalid, errors: describeIssues(adapted.errors, t.value) })
      return
    }
    const issues = await validateResume(adapted.data).catch(() => [] as string[])
    const lines = describeRepairs(adapted.repairs, t.value)
    if (lines.length) {
      importRepairs.value = lines
      importIssues.value = issues
      importPending.value = adapted.data
      importOpen.value = true
      return
    }
    applyImport(adapted.data, issues)
  } catch {
    show({ tone: 'error', title: t.value.networkError, errors: [] })
  }
}
</script>

<template>
  <header class="flex h-12 shrink-0 items-center gap-1 border-b bg-background px-2">
    <Button
      v-if="desktop"
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="t.toggleSidebar"
      :aria-expanded="navOpen"
      @click="toggleNav"
    >
      <PanelLeft />
    </Button>
    <p class="truncate px-1 text-sm font-medium">resume-generator</p>

    <div class="ml-auto flex items-center gap-1">
      <Button v-if="store.canUndo" type="button" variant="ghost" size="sm" @click="store.undo()">{{ t.undo }}</Button>

      <DropdownMenu v-if="store.active">
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" class="max-w-40" :aria-label="t.variant">
            <span class="truncate">{{ store.active.name }}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-56">
          <DropdownMenuLabel>{{ t.variant }}</DropdownMenuLabel>
          <DropdownMenuRadioGroup :model-value="store.activeId" @update:model-value="setVariant">
            <DropdownMenuRadioItem v-for="variant in store.variants" :key="variant.id" :value="variant.id">
              {{ variant.name }}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem @click="onNew">{{ t.new }}</DropdownMenuItem>
          <DropdownMenuItem @click="onDuplicate">{{ t.duplicate }}</DropdownMenuItem>
          <DropdownMenuItem @click="openRename">{{ t.rename }}</DropdownMenuItem>
          <DropdownMenuItem @click="exampleOpen = true">{{ t.loadExample }}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" @click="deleteOpen = true">{{ t.delete }}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu v-if="store.active">
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" :aria-label="t.cvLanguage">
            {{ store.active.lang === 'en' ? t.english : t.french }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup :model-value="store.active.lang" @update:model-value="setCvLang">
            <DropdownMenuRadioItem value="fr">{{ t.french }}</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="en">{{ t.english }}</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu v-if="store.active">
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" :aria-label="t.accent">
            <span class="size-3 rounded-full border" :style="{ background: store.active.accent }" />
            {{ t.accent }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-64 space-y-2 p-3">
          <div class="field">
            <Label for="accent">{{ t.accent }}</Label>
            <input id="accent" class="h-9 w-full" type="color" :value="store.active.accent" @input="onColor" />
          </div>
          <div class="field">
            <Label for="accent-hex">{{ t.accentHex }}</Label>
            <Input
              id="accent-hex"
              :model-value="accentDraft"
              spellcheck="false"
              maxlength="7"
              :aria-invalid="accentInvalid || undefined"
              :aria-describedby="accentInvalid ? 'accent-error' : undefined"
              @update:model-value="accentDraft = String($event)"
              @blur="commitAccent"
            />
            <p v-if="accentInvalid" id="accent-error" class="field-error">{{ t.accentInvalid }}</p>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" :aria-label="t.fileActions" :disabled="!store.active">
            {{ t.fileActions }}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem @click="fileInput?.click()">{{ t.import }}</DropdownMenuItem>
          <DropdownMenuItem @click="onExportJson">{{ t.exportJson }}</DropdownMenuItem>
          <DropdownMenuItem @click="onExportDocument('/api/html', 'cv.html', t.htmlOk)">{{ t.exportHtml }}</DropdownMenuItem>
          <DropdownMenuItem @click="onExportDocument('/api/markdown', 'cv.md', t.markdownOk)">{{ t.exportMarkdown }}</DropdownMenuItem>
          <DropdownMenuItem @click="onExportPdf">{{ t.exportPdf }}</DropdownMenuItem>
          <DropdownMenuItem @click="onPrint">{{ t.print }}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div class="flex items-center" role="group" :aria-label="t.uiLanguage">
        <Button type="button" size="sm" :variant="store.uiLang === 'fr' ? 'default' : 'ghost'" :aria-pressed="store.uiLang === 'fr'" @click="store.setUiLang('fr')">FR</Button>
        <Button type="button" size="sm" :variant="store.uiLang === 'en' ? 'default' : 'ghost'" :aria-pressed="store.uiLang === 'en'" @click="store.setUiLang('en')">EN</Button>
      </div>

      <Button type="button" variant="ghost" size="icon" :aria-label="theme === 'dark' ? t.themeToLight : t.themeToDark" @click="applyTheme(theme === 'dark' ? 'light' : 'dark')">
        <Sun v-if="theme === 'dark'" />
        <Moon v-else />
      </Button>
    </div>

    <input ref="fileInput" class="sr-only" type="file" accept="application/json,.json" tabindex="-1" @change="onImport" />

    <Dialog v-model:open="renameOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t.renameTitle }}</DialogTitle>
          <DialogDescription>{{ t.variantName }}</DialogDescription>
        </DialogHeader>
        <div class="field">
          <Label for="variant-name">{{ t.variantName }}</Label>
          <Input id="variant-name" v-model="renameDraft" maxlength="80" />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" @click="renameOpen = false">{{ t.cancel }}</Button>
          <Button type="button" @click="saveRename">{{ t.renameAction }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="deleteOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t.deleteTitle }}</DialogTitle>
          <DialogDescription>{{ t.deleteBody }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" @click="deleteOpen = false">{{ t.cancel }}</Button>
          <Button type="button" variant="destructive" @click="onDelete">{{ t.confirmDelete }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="exampleOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t.confirmExampleTitle }}</DialogTitle>
          <DialogDescription>{{ t.confirmExampleBody }}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" @click="exampleOpen = false">{{ t.cancel }}</Button>
          <Button type="button" @click="onExample">{{ t.confirmExample }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="importOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ t.importer.title }}</DialogTitle>
          <DialogDescription>{{ t.importer.body }}</DialogDescription>
        </DialogHeader>
        <ul class="repairs">
          <li v-for="line in importRepairs" :key="line">{{ line }}</li>
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" @click="importOpen = false">{{ t.cancel }}</Button>
          <Button type="button" @click="confirmImport">{{ t.importer.confirm }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </header>
</template>
