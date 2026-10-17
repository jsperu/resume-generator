<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import DateField from '@/components/DateField.vue'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import StringList from '@/components/StringList.vue'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUi } from '@/composables/useUi'
import { currentMonth, itemKey, moveItem, reorderDirection, type EducationItem } from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const items = computed(() => store.active?.data.education ?? [])
const activeTab = ref('0')

watch(items, (list) => {
  const max = Math.max(list.length - 1, 0)
  if (Number(activeTab.value) > max) activeTab.value = String(max)
})

function addItem() {
  store.update((data) => {
    data.education.push({
      institution: '',
      studyType: '',
      area: '',
      startDate: '',
      endDate: currentMonth(),
      courses: [],
    })
  })
  activeTab.value = String(Math.max((store.active?.data.education.length ?? 1) - 1, 0))
}

async function move(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.education = moveItem(data.education, index, direction)
  })
  activeTab.value = String(index + direction)
  await focusMovedItem(`education-${index + direction}`)
}

function remove(index: number) {
  store.update((data) => {
    data.education.splice(index, 1)
  })
}

function setField(index: number, key: 'institution' | 'studyType' | 'area' | 'startDate' | 'endDate', value: string) {
  store.update((data) => {
    data.education[index][key] = value
  })
}

function setCourses(index: number, courses: string[]) {
  store.update((data) => {
    data.education[index].courses = courses
  })
}

function onCurrent(index: number, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  store.update((data) => {
    const item = data.education[index]
    if (checked) item.endDate = ''
    else if (!item.endDate) item.endDate = item.startDate || currentMonth()
  })
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void move(index, direction)
}

function label(item: EducationItem, index: number) {
  return item.studyType.trim() || item.institution.trim() || `${t.value.sections.education} ${index + 1}`
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="education-heading">
    <div class="card-head">
      <h2 id="education-heading">{{ t.sections.education }}</h2>
      <div class="toolbar">
        <AiAssist section="education" />
        <Button type="button" variant="outline" size="sm" @click="addItem">{{ t.addEducation }}</Button>
      </div>
    </div>
    <p v-if="!items.length" class="empty">{{ t.emptyEducation }}</p>
    <Tabs v-else v-model="activeTab">
      <TabsList class="h-auto flex-wrap justify-start">
        <TabsTrigger v-for="(item, index) in items" :key="itemKey(item)" :value="String(index)">
          {{ label(item, index) }}
        </TabsTrigger>
      </TabsList>
      <TabsContent v-for="(item, index) in items" :key="`${itemKey(item)}-panel`" :value="String(index)">
    <article class="entry" @keydown="onKey($event, index)">
      <div class="grid-2">
        <Field :label="t.fields.studyType" :model-value="item.studyType || ''" @update:model-value="setField(index, 'studyType', $event)" />
        <Field :label="t.fields.area" :model-value="item.area || ''" @update:model-value="setField(index, 'area', $event)" />
      </div>
      <Field :label="t.fields.institution" :model-value="item.institution" @update:model-value="setField(index, 'institution', $event)" />
      <div class="grid-2">
        <DateField :label="t.fields.start" :model-value="item.startDate || ''" @update:model-value="setField(index, 'startDate', $event)" />
        <div class="field">
          <label class="check check-block">
            <input type="checkbox" :checked="item.endDate === ''" @change="onCurrent(index, $event)" />
            {{ t.currentStudy }}
          </label>
          <DateField
            v-if="item.endDate !== ''"
            :label="t.fields.end"
            :model-value="item.endDate || ''"
            @update:model-value="setField(index, 'endDate', $event)"
          />
        </div>
      </div>
      <StringList
        :items="item.courses || []"
        :legend="t.courses"
        :add-label="t.addCourse"
        :item-label="t.fields.course"
        :empty-label="t.emptyCourses"
        :focus-prefix="`education-${index}-course`"
        @change="setCourses(index, $event)"
      />
      <ItemToolbar
        :focus-id="`education-${index}`"
        :label="label(item, index)"
        :can-up="index > 0"
        :can-down="index < items.length - 1"
        @up="move(index, -1)"
        @down="move(index, 1)"
        @remove="remove(index)"
      />
    </article>
      </TabsContent>
    </Tabs>
  </section>
</template>
