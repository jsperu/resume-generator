<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import { useUi } from '@/composables/useUi'
import { categoriesToList, listToCategories, moveItem, reorderDirection, replaceSkillName } from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'
import { useResumeStore } from '@/stores/resume'

const props = defineProps<{ index: number }>()
const store = useResumeStore()
const t = useUi()
const nameError = ref('')
const nameDraft = ref('')

const category = computed(() => categoriesToList(store.active?.data.skills.categories)[props.index])

watch(category, (value) => {
  if (!value) return
  const active = document.activeElement
  if (active instanceof HTMLInputElement && active.dataset.role === 'category-name') return
  nameDraft.value = value.name
}, { immediate: true })

function commitName() {
  const trimmed = nameDraft.value.trim()
  if (!trimmed) {
    nameError.value = t.value.categoryEmpty
    return
  }
  const list = categoriesToList(store.active?.data.skills.categories)
  if (list.some((item, index) => index !== props.index && item.name === trimmed)) {
    nameError.value = t.value.categoryConflict
    return
  }
  nameError.value = ''
  store.update((data) => {
    const next = categoriesToList(data.skills.categories)
    if (!next[props.index]) return
    next[props.index].name = trimmed
    data.skills.categories = listToCategories(next)
  })
}

function onNameInput(value: string) {
  nameDraft.value = value
  nameError.value = ''
}

function setSkill(skillIndex: number, value: string) {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    const current = list[props.index]
    if (!current) return
    const previous = current.skills[skillIndex] ?? ''
    current.skills[skillIndex] = value
    data.skills.categories = listToCategories(list)
    data.skills.expert = replaceSkillName(data.skills.expert, previous, value)
  })
}

function onExpert(skill: string, event: Event) {
  toggleExpert(skill, (event.target as HTMLInputElement).checked)
}

function toggleExpert(skill: string, checked: boolean) {
  if (!skill) return
  store.update((data) => {
    if (checked) {
      if (!data.skills.expert.includes(skill)) data.skills.expert = [...data.skills.expert, skill]
      return
    }
    data.skills.expert = data.skills.expert.filter((item) => item !== skill)
  })
}

async function moveSkill(skillIndex: number, direction: -1 | 1) {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    if (!list[props.index]) return
    list[props.index].skills = moveItem(list[props.index].skills, skillIndex, direction)
    data.skills.categories = listToCategories(list)
  })
  await focusMovedItem(`skill-${props.index}-${skillIndex + direction}`)
}

function onSkillKey(event: KeyboardEvent, skillIndex: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void moveSkill(skillIndex, direction)
}

function addSkill() {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    if (!list[props.index]) return
    list[props.index].skills.push('')
    data.skills.categories = listToCategories(list)
  })
}

function removeSkill(skillIndex: number) {
  store.update((data) => {
    const list = categoriesToList(data.skills.categories)
    const current = list[props.index]
    if (!current) return
    const removed = current.skills[skillIndex]
    current.skills.splice(skillIndex, 1)
    data.skills.categories = listToCategories(list)
    if (removed) data.skills.expert = data.skills.expert.filter((item) => item !== removed)
  })
}

function isExpert(skill: string) {
  return Boolean(skill) && (store.active?.data.skills.expert.includes(skill) ?? false)
}

function skillLabel(skill: string, index: number) {
  return skill.trim() || `${t.value.fields.skill} ${index + 1}`
}
</script>

<template>
  <article v-if="category" class="entry">
    <Field
      :label="t.fields.category"
      :model-value="nameDraft"
      :error="nameError"
      control-role="category-name"
      @update:model-value="onNameInput"
      @blur="commitName"
    />
    <div
      v-for="(skill, skillIndex) in category.skills"
      :key="`${category.name}-${skillIndex}`"
      class="entry entry-compact"
      @keydown="onSkillKey($event, skillIndex)"
    >
      <Field :label="`${t.fields.skill} ${skillIndex + 1}`" :model-value="skill" @update:model-value="setSkill(skillIndex, $event)" />
      <label class="check">
        <input
          type="checkbox"
          :checked="isExpert(skill)"
          :disabled="!skill.trim()"
          :aria-label="`${t.expert} : ${skillLabel(skill, skillIndex)}`"
          @change="onExpert(skill, $event)"
        />
        <span aria-hidden="true">{{ t.expert }}</span>
      </label>
      <ItemToolbar
        :focus-id="`skill-${index}-${skillIndex}`"
        :label="skillLabel(skill, skillIndex)"
        :can-up="skillIndex > 0"
        :can-down="skillIndex < category.skills.length - 1"
        @up="moveSkill(skillIndex, -1)"
        @down="moveSkill(skillIndex, 1)"
        @remove="removeSkill(skillIndex)"
      />
    </div>
    <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addSkill">
      <Plus class="size-3.5" />
      {{ t.addSkill }}
    </Button>
  </article>
</template>
