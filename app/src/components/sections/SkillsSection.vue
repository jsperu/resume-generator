<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import { Button } from '@/components/ui/button'
import ItemToolbar from '@/components/ItemToolbar.vue'
import SkillCategoryEditor from '@/components/sections/SkillCategoryEditor.vue'
import { useUi } from '@/composables/useUi'
import { categoriesToList, listToCategories, moveItem, reorderDirection } from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const categories = computed(() => categoriesToList(store.active?.data.skills.categories))

function uniqueName(base: string) {
  const names = new Set(categories.value.map((category) => category.name))
  if (!names.has(base)) return base
  let index = 2
  while (names.has(`${base} ${index}`)) index += 1
  return `${base} ${index}`
}

function addCategory() {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    list.push({ name: uniqueName(t.value.addCategoryName), skills: [''] })
    data.skills.categories = listToCategories(list)
  })
}

async function moveCategory(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.skills.categories = listToCategories(moveItem(categoriesToList(data.skills.categories), index, direction))
  })
  await focusMovedItem(`category-${index + direction}`)
}

function removeCategory(index: number) {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    const removed = new Set(list[index]?.skills ?? [])
    list.splice(index, 1)
    data.skills.categories = listToCategories(list)
    data.skills.expert = data.skills.expert.filter((skill) => !removed.has(skill) || list.some((category) => category.skills.includes(skill)))
  })
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void moveCategory(index, direction)
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="skills-heading">
    <div class="card-head">
      <h2 id="skills-heading">{{ t.sections.skills }}</h2>
      <div class="toolbar">
        <AiAssist section="skills" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addCategory">
          <Plus class="size-3.5" />
          {{ t.addCategory }}
        </Button>
      </div>
    </div>
    <p v-if="!categories.length" class="empty">{{ t.emptySkills }}</p>
    <div v-for="(category, index) in categories" :key="category.name" @keydown="onKey($event, index)">
      <SkillCategoryEditor :index="index" />
      <ItemToolbar
        :focus-id="`category-${index}`"
        :label="category.name"
        :can-up="index > 0"
        :can-down="index < categories.length - 1"
        @up="moveCategory(index, -1)"
        @down="moveCategory(index, 1)"
        @remove="removeCategory(index)"
      />
    </div>
  </section>
</template>
