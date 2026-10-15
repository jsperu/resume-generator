<script setup lang="ts">
import { computed } from 'vue'
import DateField from '@/components/DateField.vue'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import StringList from '@/components/StringList.vue'
import { useUi } from '@/composables/useUi'
import { currentMonth, itemKey, moveItem, reorderDirection, type WorkItem } from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const jobs = computed(() => store.active?.data.work ?? [])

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

function addJob() {
  store.update((data) => {
    data.work.push(blankJob())
  })
}

async function moveJob(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.work = moveItem(data.work, index, direction)
  })
  await focusMovedItem(`work-${index + direction}`)
}

function removeJob(index: number) {
  store.update((data) => {
    data.work.splice(index, 1)
  })
}

function setJob<K extends 'position' | 'name' | 'location' | 'summary' | 'startDate'>(index: number, key: K, value: string) {
  store.update((data) => {
    data.work[index][key] = value
  })
}

function setEnd(index: number, value: string) {
  store.update((data) => {
    data.work[index].endDate = value
  })
}

function setHighlights(index: number, items: string[]) {
  store.update((data) => {
    data.work[index].highlights = items
  })
}

function onCurrent(index: number, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  store.update((data) => {
    const job = data.work[index]
    if (checked) job.endDate = ''
    else if (!job.endDate) job.endDate = job.startDate || currentMonth()
  })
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
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="work-heading">
    <div class="card-head">
      <h2 id="work-heading">{{ t.sections.work }}</h2>
      <button type="button" class="btn" @click="addJob">{{ t.addWork }}</button>
    </div>
    <p v-if="!jobs.length" class="empty">{{ t.emptyWork }}</p>
    <article v-for="(job, index) in jobs" :key="itemKey(job)" class="entry" @keydown="onKey($event, index)">
      <div class="grid-2">
        <Field :label="t.fields.position" :model-value="job.position" @update:model-value="setJob(index, 'position', $event)" />
        <Field :label="t.fields.company" :model-value="job.name" @update:model-value="setJob(index, 'name', $event)" />
      </div>
      <Field :label="t.fields.location" :model-value="job.location" @update:model-value="setJob(index, 'location', $event)" />
      <div class="grid-2">
        <DateField :label="t.fields.start" :model-value="job.startDate" @update:model-value="setJob(index, 'startDate', $event)" />
        <div class="field">
          <label class="check check-block">
            <input type="checkbox" :checked="job.endDate === ''" @change="onCurrent(index, $event)" />
            {{ t.currentRole }}
          </label>
          <DateField
            v-if="job.endDate !== ''"
            :label="t.fields.end"
            :model-value="job.endDate"
            @update:model-value="setEnd(index, $event)"
          />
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
  </section>
</template>
