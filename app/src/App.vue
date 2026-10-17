<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import EditorPane from '@/components/EditorPane.vue'
import PreviewPane from '@/components/PreviewPane.vue'
import SectionNav from '@/components/SectionNav.vue'
import { Button } from '@/components/ui/button'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useBanner } from '@/composables/banner'
import { useShell } from '@/composables/shell'
import { useUi } from '@/composables/useUi'
import { blankResume } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const ready = ref(false)
const preview = ref<{ printPreview: () => boolean } | null>(null)
const bannerEl = ref<HTMLElement | null>(null)
const { banner, clear } = useBanner()
const { desktop, mobilePane, navPanel } = useShell()

provide('printPreview', () => preview.value?.printPreview() ?? false)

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
  if (localStorage.getItem('resume-generator.theme') === 'dark') {
    document.documentElement.classList.add('dark')
  }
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
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => window.removeEventListener('keydown', onKey))

function onKey(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || event.shiftKey) return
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
    <a class="skip" href="#editor" @click="showEditor">{{ t.skipEditor }}</a>
    <a class="skip" href="#preview" @click="showPreviewPane">{{ t.skipPreview }}</a>
    <AppHeader />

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
      <Button type="button" variant="outline" size="sm" @click="clear">{{ t.close }}</Button>
    </div>

    <div v-if="!ready" class="loading">{{ t.loading }}</div>

    <ResizablePanelGroup v-else-if="desktop" direction="horizontal" class="min-h-0 flex-1">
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
      <TabsList class="grid w-full grid-cols-3 rounded-none">
        <TabsTrigger value="sections">{{ t.sectionsTab }}</TabsTrigger>
        <TabsTrigger value="edit">{{ t.editPane }}</TabsTrigger>
        <TabsTrigger value="preview">{{ t.previewPane }}</TabsTrigger>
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
  </div>
</template>
