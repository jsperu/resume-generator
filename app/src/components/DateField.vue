<script setup lang="ts">
import { computed, useId } from 'vue'
import { Label } from '@/components/ui/label'
import { useUi } from '@/composables/useUi'
import { clampCvDate, formatCvDate, parseCvDate } from '@/lib/cv'

const props = withDefaults(defineProps<{
  label: string
  modelValue: string
  /** month = AAAA-MM, year = AAAA */
  precision?: 'month' | 'year'
  min?: string
  max?: string
}>(), {
  precision: 'month',
  min: '',
  max: '',
})

const emit = defineEmits<{ 'update:modelValue': [string] }>()

const t = useUi()
const yearId = useId()
const monthId = useId()

const parsed = computed(() => parseCvDate(props.modelValue))
const year = computed(() => parsed.value?.year ?? null)
const month = computed(() => parsed.value?.month ?? null)

const minParsed = computed(() => parseCvDate(props.min))
const maxParsed = computed(() => parseCvDate(props.max))

const years = computed(() => {
  const now = new Date().getFullYear()
  const list: number[] = []
  for (let value = now + 1; value >= now - 60; value -= 1) list.push(value)
  return list.filter((value) => {
    if (minParsed.value && value < minParsed.value.year) return false
    if (maxParsed.value && value > maxParsed.value.year) return false
    return true
  })
})

const months = computed(() => {
  const list = t.value.months.map((label, index) => ({ value: index + 1, label }))
  const selectedYear = year.value
  if (selectedYear == null) return list
  return list.filter((entry) => {
    if (minParsed.value?.year === selectedYear && minParsed.value.month != null && entry.value < minParsed.value.month) {
      return false
    }
    if (maxParsed.value?.year === selectedYear && maxParsed.value.month != null && entry.value > maxParsed.value.month) {
      return false
    }
    return true
  })
})

const selectClass = 'border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30'

function commit(nextYear: number | null, nextMonth: number | null) {
  if (nextYear == null) {
    emit('update:modelValue', '')
    return
  }
  const raw = props.precision === 'year'
    ? formatCvDate(nextYear, null)
    : formatCvDate(nextYear, nextMonth ?? 1)
  emit('update:modelValue', clampCvDate(raw, props.min, props.max))
}

function onYear(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (!value) {
    commit(null, null)
    return
  }
  const nextYear = Number(value)
  let nextMonth = month.value
  if (props.precision === 'month' && nextMonth == null) nextMonth = 1
  commit(nextYear, nextMonth)
}

function onMonth(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (!value || year.value == null) return
  commit(year.value, Number(value))
}
</script>

<template>
  <div class="field">
    <Label :for="precision === 'year' ? yearId : monthId">{{ label }}</Label>
    <div class="flex gap-2">
      <select
        v-if="precision === 'month'"
        :id="monthId"
        :class="selectClass"
        :aria-label="t.monthPlaceholder"
        :value="month ?? ''"
        @change="onMonth"
      >
        <option value="" disabled>{{ t.monthPlaceholder }}</option>
        <option v-for="entry in months" :key="entry.value" :value="entry.value">{{ entry.label }}</option>
      </select>
      <select
        :id="yearId"
        :class="[selectClass, precision === 'month' ? 'max-w-28' : '']"
        :aria-label="t.yearPlaceholder"
        :value="year ?? ''"
        @change="onYear"
      >
        <option value="">{{ t.yearPlaceholder }}</option>
        <option v-for="entry in years" :key="entry" :value="entry">{{ entry }}</option>
      </select>
    </div>
  </div>
</template>
