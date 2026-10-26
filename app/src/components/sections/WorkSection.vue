<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Plus } from '@lucide/vue'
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
  sortWorkByRecency,
  type WorkItem,
} from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const jobs = computed(() => store.active?.data.work ?? [])
const activeTab = ref('0')

watch(jobs, (items) => {
  const max = Math.max(items.length - 1, 0)
  if (Number(activeTab.value) > max) activeTab.value = String(max)
})

function blankJob(): WorkItem {
  return {
    position: '',
    name: '',
    location: '',
    startDate: '',
    endDate: '',
    summary: '',
    highlights: [],
  }
}

function focusAfterSort(id: string) {
  const next = jobs.value.findIndex((job) => itemKey(job) === id)
  if (next >= 0) activeTab.value = String(next)
}

function ensureSorted(focusId?: string) {
  const before = jobs.value
  const sorted = sortWorkByRecency(before)
  if (sorted.every((job, index) => job === before[index])) {
    if (focusId) focusAfterSort(focusId)
    return
  }
  store.update((data) => {
    data.work = sorted
  })
  if (focusId) focusAfterSort(focusId)
}

onMounted(() => ensureSorted())

function addJob() {
  const job = blankJob()
  store.update((data) => {
    data.work.unshift(job)
  })
  activeTab.value = '0'
}

async function moveJob(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.work = moveItem(data.work, index, direction)
  })
  activeTab.value = String(index + direction)
  await focusMovedItem(`work-${index + direction}`)
}

function removeJob(index: number) {
  store.update((data) => {
    data.work.splice(index, 1)
  })
}

function setJob<K extends 'position' | 'name' | 'location' | 'summary'>(index: number, key: K, value: string) {
  store.update((data) => {
    data.work[index][key] = value
  })
}

function setStart(index: number, value: string) {
  const id = itemKey(jobs.value[index])
  store.update((data) => {
    const job = data.work[index]
    job.startDate = value
    if (job.endDate) job.endDate = clampCvDate(job.endDate, value, '')
    data.work = sortWorkByRecency(data.work)
  })
  focusAfterSort(id)
}

function setEnd(index: number, value: string) {
  const id = itemKey(jobs.value[index])
  store.update((data) => {
    const job = data.work[index]
    job.endDate = clampCvDate(value, job.startDate, '')
    data.work = sortWorkByRecency(data.work)
  })
  focusAfterSort(id)
}

function setHighlights(index: number, items: string[]) {
  store.update((data) => {
    data.work[index].highlights = items
  })
}

function onCurrent(index: number, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const id = itemKey(jobs.value[index])
  store.update((data) => {
    const job = data.work[index]
    if (checked) job.endDate = ''
    else if (!job.endDate) job.endDate = job.startDate || currentMonth()
    data.work = sortWorkByRecency(data.work)
  })
  focusAfterSort(id)
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void moveJob(index, direction)
}

function jobLabel(job: WorkItem, index: number) {
  return job.position.trim() || job.name.trim() || `${t.value.sections.work} ${index + 1}`
}

function jobMeta(job: WorkItem) {
  const company = job.name.trim()
  const range = formatCvDateRange(job.startDate, job.endDate, t.value.datePresent)
  if (company && range) return `${company} · ${range}`
  return company || range
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="work-heading">
    <div class="card-head">
      <h2 id="work-heading">{{ t.sections.work }}</h2>
      <div class="toolbar">
        <AiAssist section="work" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addJob">
          <Plus class="size-3.5" />
          {{ t.addWork }}
        </Button>
      </div>
    </div>
    <p v-if="!jobs.length" class="empty">{{ t.emptyWork }}</p>
    <Tabs v-else v-model="activeTab" class="gap-3">
      <TabsList class="item-tabs !flex !h-auto !w-full">
        <TabsTrigger
          v-for="(job, index) in jobs"
          :key="itemKey(job)"
          :value="String(index)"
          class="item-tab !h-auto !flex-none"
        >
          <span class="item-tab-title">{{ jobLabel(job, index) }}</span>
          <span v-if="jobMeta(job)" class="item-tab-meta">{{ jobMeta(job) }}</span>
        </TabsTrigger>
      </TabsList>
      <TabsContent v-for="(job, index) in jobs" :key="`${itemKey(job)}-panel`" :value="String(index)">
    <article class="entry" @keydown="onKey($event, index)">
      <div class="grid-2">
        <Field :label="t.fields.position" :model-value="job.position" @update:model-value="setJob(index, 'position', $event)" />
        <Field :label="t.fields.company" :model-value="job.name" @update:model-value="setJob(index, 'name', $event)" />
      </div>
      <Field :label="t.fields.location" :model-value="job.location" @update:model-value="setJob(index, 'location', $event)" />
      <div class="grid-2">
        <DateField
          :label="t.fields.start"
          :model-value="job.startDate"
          :max="job.endDate"
          @update:model-value="setStart(index, $event)"
        />
        <div class="field" :class="{ 'field-check-only': job.endDate === '' }">
          <DateField
            v-if="job.endDate !== ''"
            :label="t.fields.end"
            :model-value="job.endDate"
            :min="job.startDate"
            @update:model-value="setEnd(index, $event)"
          />
          <label class="check">
            <input type="checkbox" :checked="job.endDate === ''" @change="onCurrent(index, $event)" />
            <span>{{ t.currentRole }}</span>
          </label>
        </div>
      </div>
      <Field :label="t.fields.summary" :model-value="job.summary || ''" multiline @update:model-value="setJob(index, 'summary', $event)" />
      <StringList
        :items="job.highlights || []"
        :legend="t.highlights"
        :add-label="t.addHighlight"
        :item-label="t.fields.highlight"
        :empty-label="t.emptyHighlights"
        :focus-prefix="`work-${index}-hl`"
        @change="setHighlights(index, $event)"
      />
      <AiAssist section="workItem" :index="index" />
      <ItemToolbar
        :focus-id="`work-${index}`"
        :label="jobLabel(job, index)"
        :can-up="index > 0"
        :can-down="index < jobs.length - 1"
        @up="moveJob(index, -1)"
        @down="moveJob(index, 1)"
        @remove="removeJob(index)"
      />
    </article>
      </TabsContent>
    </Tabs>
  </section>
</template>
