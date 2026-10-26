<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, onMounted, ref, watch } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import DateField from '@/components/DateField.vue'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import StringList from '@/components/StringList.vue'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUi } from '@/composables/useUi'
import {
  clampCvDate,
  currentMonth,
  formatCvDateRange,
  itemKey,
  moveItem,
  reorderDirection,
  sortEducationByRecency,
  type EducationItem,
} from '@/lib/cv'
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

function focusAfterSort(id: string) {
  const next = items.value.findIndex((item) => itemKey(item) === id)
  if (next >= 0) activeTab.value = String(next)
}

function ensureSorted() {
  const before = items.value
  const sorted = sortEducationByRecency(before)
  if (sorted.every((item, index) => item === before[index])) return
  store.update((data) => {
    data.education = sorted
  })
}

onMounted(() => ensureSorted())

function addItem() {
  store.update((data) => {
    data.education.unshift({
      institution: '',
      studyType: '',
      area: '',
      startDate: '',
      endDate: currentMonth(),
      courses: [],
    })
    data.education = sortEducationByRecency(data.education)
  })
  activeTab.value = '0'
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

function setField(index: number, key: 'institution' | 'studyType' | 'area', value: string) {
  store.update((data) => {
    data.education[index][key] = value
  })
}

function setStart(index: number, value: string) {
  const id = itemKey(items.value[index])
  store.update((data) => {
    const item = data.education[index]
    item.startDate = value
    if (item.endDate) item.endDate = clampCvDate(item.endDate, value, '')
    data.education = sortEducationByRecency(data.education)
  })
  focusAfterSort(id)
}

function setEnd(index: number, value: string) {
  const id = itemKey(items.value[index])
  store.update((data) => {
    const item = data.education[index]
    item.endDate = clampCvDate(value, item.startDate, '')
    data.education = sortEducationByRecency(data.education)
  })
  focusAfterSort(id)
}

function setCourses(index: number, courses: string[]) {
  store.update((data) => {
    data.education[index].courses = courses
  })
}

function onCurrent(index: number, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const id = itemKey(items.value[index])
  store.update((data) => {
    const item = data.education[index]
    if (checked) item.endDate = ''
    else if (!item.endDate) item.endDate = item.startDate || currentMonth()
    data.education = sortEducationByRecency(data.education)
  })
  focusAfterSort(id)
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

function meta(item: EducationItem) {
  const place = item.institution.trim()
  const range = formatCvDateRange(item.startDate, item.endDate, t.value.datePresent)
  if (place && range) return `${place} · ${range}`
  return place || range
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="education-heading">
    <div class="card-head">
      <h2 id="education-heading">{{ t.sections.education }}</h2>
      <div class="toolbar">
        <AiAssist section="education" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addItem">
          <Plus class="size-3.5" />
          {{ t.addEducation }}
        </Button>
      </div>
    </div>
    <p v-if="!items.length" class="empty">{{ t.emptyEducation }}</p>
    <Tabs v-else v-model="activeTab" class="gap-3">
      <TabsList class="item-tabs !flex !h-auto !w-full">
        <TabsTrigger
          v-for="(item, index) in items"
          :key="itemKey(item)"
          :value="String(index)"
          class="item-tab !h-auto !flex-none"
        >
          <span class="item-tab-title">{{ label(item, index) }}</span>
          <span v-if="meta(item)" class="item-tab-meta">{{ meta(item) }}</span>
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
        <DateField
          :label="t.fields.start"
          :model-value="item.startDate || ''"
          :max="item.endDate || ''"
          @update:model-value="setStart(index, $event)"
        />
        <div class="field" :class="{ 'field-check-only': item.endDate === '' }">
          <DateField
            v-if="item.endDate !== ''"
            :label="t.fields.end"
            :model-value="item.endDate || ''"
            :min="item.startDate || ''"
            @update:model-value="setEnd(index, $event)"
          />
          <label class="check">
            <input type="checkbox" :checked="item.endDate === ''" @change="onCurrent(index, $event)" />
            <span>{{ t.currentStudy }}</span>
          </label>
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
