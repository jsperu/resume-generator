<script setup lang="ts">
import { Eye, List, Pencil } from '@lucide/vue'
import { onMounted, onUnmounted, provide, ref, watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import CvTitle from '@/components/CvTitle.vue'
import FilLoader from '@/components/FilLoader.vue'
import BannerBar from '@/components/BannerBar.vue'
import EditorPane from '@/components/EditorPane.vue'
import GatekeeperHelpDialog from '@/components/GatekeeperHelpDialog.vue'
import PreviewPane from '@/components/PreviewPane.vue'
import SectionNav from '@/components/SectionNav.vue'
import WelcomeScreen from '@/components/WelcomeScreen.vue'
import { isTauriShell } from '@/platform'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useBanner } from '@/composables/banner'
import { useScreen } from '@/composables/screen'
import { useShell } from '@/composables/shell'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const { show } = useBanner()
const ready = ref(false)
const gatekeeperHelpOpen = ref(false)
const preview = ref<{ printPreview: () => boolean } | null>(null)
const titleBar = ref<{ focus: () => void } | null>(null)
provide('focusCvTitle', () => titleBar.value?.focus())
const { screen, showWelcome, showEditor: openEditor } = useScreen()
const { desktop, mobilePane, navPanel } = useShell()

const GATEKEEPER_HELP_KEY = 'fil.gatekeeper-help.seen'

provide('printPreview', () => preview.value?.printPreview() ?? false)

watch(() => store.uiLang, (lang) => {
  document.documentElement.lang = lang
  document.title = `Fil — ${t.value.appTitle}`
}, { immediate: true })

onMounted(async () => {
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
  store.ensureLoaded()
  if (!store.savedVariants.length) {
    showWelcome()
    try {
      await store.seedExample(t.value.exampleName)
      openEditor()
      showEditor()
    } catch {
      // L'accueil reste disponible si l'exemple ne charge pas.
    }
  } else if (screen.value === 'editor') {
    showEditor()
  } else {
    showWelcome()
  }
  store.enablePreview()
  ready.value = true
  if (isTauriShell() && !localStorage.getItem(GATEKEEPER_HELP_KEY)) {
    gatekeeperHelpOpen.value = true
  }
  window.addEventListener('keydown', onKey)
})

watch(gatekeeperHelpOpen, (open) => {
  if (!open && isTauriShell()) {
    localStorage.setItem(GATEKEEPER_HELP_KEY, '1')
  }
})

onUnmounted(() => window.removeEventListener('keydown', onKey))

function onKey(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey) return
  const key = event.key.toLowerCase()

  if (key === 's') {
    event.preventDefault()
    if (screen.value !== 'editor') return
    if (!store.saveActive()) return
    show({ tone: 'ok', title: t.value.saved, errors: [] })
    return
  }

  if (key !== 'z') return
  const target = event.target as HTMLElement | null
  const tag = target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return
  if (store.undo()) event.preventDefault()
}

function showEditor() {
  if (!desktop.value) mobilePane.value = 'edit'
}

function showPreviewPane() {
  if (!desktop.value) mobilePane.value = 'preview'
}
</script>

<template>
  <div class="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
    <GatekeeperHelpDialog v-model:open="gatekeeperHelpOpen" />
    <div v-if="!ready" class="grid h-full place-items-center">
      <FilLoader :label="t.loading" />
    </div>
    <WelcomeScreen v-else-if="screen === 'welcome'" />

    <template v-else>
      <a class="skip" href="#editor" @click="showEditor">{{ t.skipEditor }}</a>
      <a class="skip" href="#preview" @click="showPreviewPane">{{ t.skipPreview }}</a>
      <AppHeader />
      <BannerBar />
      <CvTitle ref="titleBar" />

      <ResizablePanelGroup v-if="desktop" direction="horizontal" class="min-h-0 flex-1">
        <ResizablePanel ref="navPanel" :default-size="20" :min-size="14" :collapsible="true" :collapsed-size="0">
          <SectionNav />
        </ResizablePanel>
        <ResizableHandle with-handle />
        <ResizablePanel :default-size="42" :min-size="28">
          <main id="editor" tabindex="-1" class="pane-scroll">
            <EditorPane />
          </main>
        </ResizablePanel>
        <ResizableHandle with-handle />
        <ResizablePanel :default-size="38" :min-size="22" :collapsible="true" :collapsed-size="0">
          <aside id="preview" tabindex="-1" class="flex h-full min-h-0 flex-col" :aria-label="t.previewTitle">
            <PreviewPane ref="preview" />
          </aside>
        </ResizablePanel>
      </ResizablePanelGroup>

      <Tabs v-else v-model="mobilePane" class="min-h-0 flex-1 gap-0">
        <TabsList class="grid h-12 w-full grid-cols-3 rounded-none">
          <TabsTrigger value="sections" class="gap-1.5">
            <List class="size-3.5" />
            {{ t.sectionsTab }}
          </TabsTrigger>
          <TabsTrigger value="edit" class="gap-1.5">
            <Pencil class="size-3.5" />
            {{ t.editPane }}
          </TabsTrigger>
          <TabsTrigger value="preview" class="gap-1.5">
            <Eye class="size-3.5" />
            {{ t.previewPane }}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sections" class="min-h-0 flex-1 overflow-hidden">
          <SectionNav />
        </TabsContent>
        <TabsContent value="edit" class="min-h-0 flex-1 overflow-hidden">
          <main id="editor" tabindex="-1" class="pane-scroll">
            <EditorPane />
          </main>
        </TabsContent>
        <TabsContent value="preview" class="min-h-0 flex-1 overflow-hidden">
          <aside id="preview" tabindex="-1" class="flex h-full min-h-0 flex-col" :aria-label="t.previewTitle">
            <PreviewPane ref="preview" />
          </aside>
        </TabsContent>
      </Tabs>
    </template>
  </div>
</template>
