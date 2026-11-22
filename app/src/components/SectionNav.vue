<script setup lang="ts">
import {
  Award,
  Briefcase,
  GraduationCap,
  Heart,
  Languages,
  MessageSquareQuote,
  User,
  Wrench,
} from '@lucide/vue'
import { computed, type Component } from 'vue'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { useShell, type SectionId } from '@/composables/shell'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const t = useUi()
const store = useResumeStore()
const { section, selectSection } = useShell()

const lastSavedLabel = computed(() => {
  const iso = store.active?.updatedAt
  if (!iso) return ''
  if (!store.savedVariants.some((variant) => variant.id === store.activeId)) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const time = date.toLocaleString(store.uiLang === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
  return t.value.lastSavedAt(time)
})

const icons: Record<SectionId, Component> = {
  profile: User,
  tagline: MessageSquareQuote,
  skills: Wrench,
  work: Briefcase,
  education: GraduationCap,
  certificates: Award,
  languages: Languages,
  interests: Heart,
}

const items = computed(() => [
  ['profile', t.value.sections.basics],
  ['tagline', t.value.sections.tagline],
  ['skills', t.value.sections.skills],
  ['work', t.value.sections.work],
  ['education', t.value.sections.education],
  ['certificates', t.value.sections.certificates],
  ['languages', t.value.sections.languages],
  ['interests', t.value.sections.interests],
] as [SectionId, string][])
</script>

<template>
  <SidebarProvider class="h-full !min-h-0 !w-full">
    <Sidebar collapsible="none" class="h-full !w-full border-r">
      <SidebarHeader class="p-3">
        <p class="text-sm font-medium">{{ t.sectionsLabel }}</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel class="sr-only">{{ t.sectionsLabel }}</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem v-for="item in items" :key="item[0]">
              <SidebarMenuButton type="button" :is-active="section === item[0]" @click="selectSection(item[0])">
                <component :is="icons[item[0]]" />
                <span>{{ item[1] }}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter class="p-3">
        <p v-if="store.dirty" class="empty">{{ t.unsavedCv }}</p>
        <template v-else-if="store.savedVariants.some((variant) => variant.id === store.activeId)">
          <p class="empty">{{ t.saved }}</p>
          <p v-if="lastSavedLabel" class="empty">{{ lastSavedLabel }}</p>
        </template>
        <p class="empty">{{ t.localOnly }}</p>
      </SidebarFooter>
    </Sidebar>
  </SidebarProvider>
</template>
