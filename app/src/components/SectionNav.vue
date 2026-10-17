<script setup lang="ts">
import { computed } from 'vue'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

const store = useResumeStore()
const t = useUi()
const { section, selectSection } = useShell()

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

function onVariant(value: unknown) {
  if (typeof value === 'string') store.setActive(value)
}
</script>

<template>
  <SidebarProvider class="h-full !min-h-0 !w-full">
    <Sidebar collapsible="none" class="h-full !w-full border-r">
      <SidebarHeader class="gap-2 p-3">
        <Label for="variant">{{ t.variant }}</Label>
        <Select :model-value="store.activeId" @update:model-value="onVariant">
          <SelectTrigger id="variant" class="w-full">
            <SelectValue :placeholder="t.variant" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="variant in store.variants" :key="variant.id" :value="variant.id">
              {{ variant.name }}
            </SelectItem>
          </SelectContent>
        </Select>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{{ t.sectionsLabel }}</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem v-for="item in items" :key="item[0]">
              <SidebarMenuButton type="button" :is-active="section === item[0]" @click="selectSection(item[0])">
                {{ item[1] }}
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter class="p-3">
        <p class="empty">{{ t.saved }}</p>
        <p class="empty">{{ t.localOnly }}</p>
      </SidebarFooter>
    </Sidebar>
  </SidebarProvider>
</template>
