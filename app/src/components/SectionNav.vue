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
        <p v-else-if="store.savedVariants.some((variant) => variant.id === store.activeId)" class="empty">{{ t.saved }}</p>
        <p class="empty">{{ t.localOnly }}</p>
      </SidebarFooter>
    </Sidebar>
  </SidebarProvider>
</template>
