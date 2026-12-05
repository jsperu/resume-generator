<script setup lang="ts">
import {
  Braces,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Ellipsis,
  File,
  FileCode,
  FilePlus,
  FileText,
  House,
  Languages,
  LayoutTemplate,
  Moon,
  PanelLeft,
  Pencil,
  Printer,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
} from '@lucide/vue'
import { inject, nextTick, onMounted, ref, watch } from 'vue'
import { fetchRuntimeInfo } from '@/platform/tauri-runtime'
import { ApiError, requestDocument, requestPdf, validateResume } from '@/api/client'
import { useAiAvailability } from '@/composables/aiAvailability'
import AiSettings from '@/components/AiSettings.vue'
import FilLockup from '@/components/FilLockup.vue'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useBanner } from '@/composables/banner'
import { useImportFlow } from '@/composables/importFlow'
import { useScreen } from '@/composables/screen'
import { useShell } from '@/composables/shell'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import { blankResume, CV_THEMES, DEFAULT_THEME, isCvTheme, normalizeAccent, type Resume } from '@/lib/cv'
import { saveBlob } from '@/lib/download'
import { DEFAULT_ACCENT, useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { show } = useBanner()
const { desktop, navOpen, toggleNav } = useShell()
const { showWelcome } = useScreen()
const { theme, applyTheme } = useTheme()
const { enabled: aiEnabled, refresh: refreshAi } = useAiAvailability()
const printPreview = inject<() => boolean>('printPreview', () => false)

const fileInput = ref<HTMLInputElement | null>(null)
const importAccept = ref('.json,application/json')
const accentDraft = ref(DEFAULT_ACCENT)
const accentInvalid = ref(false)
const deleteOpen = ref(false)
const renamePending = ref(false)
const focusCvTitle = inject<() => void>('focusCvTitle', () => {})
const aiOpen = ref(false)
/** Badge app desktop Rust (null hors Tauri). */
const desktopRuntime = ref<string | null>(null)

onMounted(async () => {
  void refreshAi()
  const info = await fetchRuntimeInfo()
  if (!info) return
  desktopRuntime.value = info.sidecar
    ? `Tauri ${info.version} · sidecar`
    : `Tauri ${info.version}`
})

const { open: importOpen, repairs: importRepairs, start: startImport, confirm: confirmImport, cancel: cancelImport } = useImportFlow({
  lang: () => active()?.lang ?? 'fr',
  apply: (data, issues) => applyImport(data, issues),
})

const active = () => store.active

watch(() => store.active?.accent, (value) => {
  if (value) accentDraft.value = value
}, { immediate: true })

function onNew() {
  store.createVariant(t.value.newName, blankResume(), active()?.lang ?? 'fr', active()?.accent ?? DEFAULT_ACCENT, active()?.theme ?? DEFAULT_THEME)
}

function onDuplicate() {
  store.duplicateActive(`${t.value.copyPrefix} ${active()?.name ?? ''}`.trim())
}

function openRename() {
  renamePending.value = true
}

function onFileMenuCloseFocus(event: Event) {
  if (!renamePending.value) return
  renamePending.value = false
  event.preventDefault()
  focusCvTitle()
}

function onDelete() {
  store.removeActive(t.value.fallbackName)
  deleteOpen.value = false
}

function onSave() {
  if (!store.saveActive()) return
  show({ tone: 'ok', title: t.value.saved, errors: [] })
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

function setVariant(value: unknown) {
  if (typeof value === 'string') store.setActive(value)
}

function formatVariantDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(store.uiLang === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function setTheme(value: unknown) {
  if (isCvTheme(value)) store.setTheme(value)
}

function setUiLang(value: unknown) {
  if (value === 'fr' || value === 'en') store.setUiLang(value)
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
    const blob = await requestDocument(path, current.data, current.lang, current.accent, current.theme)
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
    const blob = await requestPdf(current.data, current.lang, current.accent, current.theme)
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

function onHome() {
  showWelcome()
}

async function onImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await startImport(file)
}

async function pickImport(kind: 'json' | 'markdown') {
  importAccept.value = kind === 'json'
    ? '.json,application/json'
    : '.md,.markdown,text/markdown'
  await nextTick()
  fileInput.value?.click()
}

function onImportPdfSoon() {
  show({ tone: 'error', title: t.value.importPdfSoon, errors: [] })
}
</script>

<template>
  <header class="flex h-16 shrink-0 items-center gap-1 border-b bg-background px-3">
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
    <button type="button" class="rounded-sm px-1 focus-visible:ring-2 focus-visible:ring-ring" :aria-label="t.home" @click="onHome">
      <FilLockup :height="48" />
    </button>
    <span
      v-if="desktopRuntime"
      class="hidden max-w-[12rem] truncate font-mono text-[0.65rem] tracking-wide text-muted-foreground sm:inline"
      :title="desktopRuntime"
    >{{ desktopRuntime }}</span>

    <div class="ml-auto flex items-center gap-1">
      <Button
        v-if="store.canUndo"
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="t.undo"
        @click="store.undo()"
      >
        <Undo2 />
      </Button>

      <DropdownMenu v-if="store.active">
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="sm" class="gap-1.5" :aria-label="t.fileMenu">
            {{ t.fileMenu }}
            <ChevronDown class="size-3.5 shrink-0 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-56" @close-auto-focus="onFileMenuCloseFocus">
          <DropdownMenuItem @click="onHome"><House />{{ t.home }}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem @click="onNew"><FilePlus />{{ t.new }}</DropdownMenuItem>
          <DropdownMenuItem :disabled="!store.dirty" @click="onSave"><Save />{{ t.saveCv }}</DropdownMenuItem>
          <DropdownMenuItem @click="onDuplicate"><Copy />{{ t.duplicate }}</DropdownMenuItem>
          <DropdownMenuItem @click="openRename"><Pencil />{{ t.rename }}</DropdownMenuItem>
          <DropdownMenuItem variant="destructive" @click="deleteOpen = true"><Trash2 />{{ t.delete }}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><Clock />{{ t.recentCvs }}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent class="max-h-80 w-64 overflow-y-auto">
              <DropdownMenuRadioGroup :model-value="store.activeId" @update:model-value="setVariant">
                <DropdownMenuRadioItem
                  v-for="variant in store.variants"
                  :key="variant.id"
                  :value="variant.id"
                  class="items-start py-2"
                >
                  <span class="flex min-w-0 flex-col gap-0.5">
                    <span class="truncate">{{ variant.name }}</span>
                    <span class="font-mono text-[0.68rem] tracking-wide text-muted-foreground">
                      {{ formatVariantDate(variant.updatedAt) }}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><Upload />{{ t.importMenu }}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent class="w-52">
              <DropdownMenuItem @click="pickImport('json')"><Braces />{{ t.importJson }}</DropdownMenuItem>
              <DropdownMenuItem @click="pickImport('markdown')"><FileText />{{ t.importMarkdown }}</DropdownMenuItem>
              <DropdownMenuItem @click="onImportPdfSoon"><File />{{ t.importPdf }}</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><Download />{{ t.exportMenu }}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent class="w-56">
              <DropdownMenuItem @click="onExportPdf"><File />{{ t.exportPdf }}</DropdownMenuItem>
              <DropdownMenuItem @click="onExportDocument('/api/markdown', 'cv.md', t.markdownOk)"><FileText />{{ t.exportMarkdown }}</DropdownMenuItem>
              <DropdownMenuItem @click="onExportJson"><Braces />{{ t.exportJson }}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem @click="onExportDocument('/api/html', 'cv.html', t.htmlOk)"><FileCode />{{ t.exportHtml }}</DropdownMenuItem>
              <DropdownMenuItem @click="onPrint"><Printer />{{ t.print }}</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button v-if="aiEnabled" type="button" variant="outline" size="icon" :aria-label="t.aiSettings" @click="aiOpen = true">
        <Sparkles />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button type="button" variant="outline" size="icon" :aria-label="t.moreActions" :disabled="!store.active">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-56">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <span class="mr-2 size-3 shrink-0 rounded-full border" :style="{ background: store.active?.accent }" />
              {{ t.accent }}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent class="w-64 space-y-2 p-3">
              <div class="field">
                <Label for="accent">{{ t.accent }}</Label>
                <input id="accent" class="h-9 w-full" type="color" :value="store.active?.accent" @input="onColor" />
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
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuSub>
            <DropdownMenuSubTrigger><LayoutTemplate />{{ t.theme }}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup :model-value="store.active?.theme" @update:model-value="setTheme">
                <DropdownMenuRadioItem v-for="id in CV_THEMES" :key="id" :value="id">
                  {{ t.themes[id] }}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuSub>
            <DropdownMenuSubTrigger><Languages />{{ t.uiLanguage }}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup :model-value="store.uiLang" @update:model-value="setUiLang">
                <DropdownMenuRadioItem value="fr">{{ t.french }}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="en">{{ t.english }}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button type="button" variant="ghost" size="icon" :aria-label="theme === 'dark' ? t.themeToLight : t.themeToDark" @click="applyTheme(theme === 'dark' ? 'light' : 'dark')">
        <Sun v-if="theme === 'dark'" />
        <Moon v-else />
      </Button>
    </div>

    <input ref="fileInput" class="sr-only" type="file" :accept="importAccept" tabindex="-1" @change="onImport" />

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

    <ImportDialog v-model:open="importOpen" :repairs="importRepairs" @confirm="confirmImport" @cancel="cancelImport" />

    <Dialog v-if="aiEnabled" v-model:open="aiOpen">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ t.aiSettings }}</DialogTitle>
          <DialogDescription>{{ t.aiMissingKeyHelp }}</DialogDescription>
        </DialogHeader>
        <AiSettings v-if="aiOpen" @saved="aiOpen = false" />
      </DialogContent>
    </Dialog>
  </header>
</template>
