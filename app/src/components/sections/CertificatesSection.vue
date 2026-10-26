<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, onMounted } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import DateField from '@/components/DateField.vue'
import { Button } from '@/components/ui/button'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import { useUi } from '@/composables/useUi'
import { focusMovedItem } from '@/lib/focus'
import { itemKey, moveItem, reorderDirection, sortCertificatesByRecency } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const items = computed(() => store.active?.data.certificates ?? [])

function ensureSorted() {
  const before = items.value
  const sorted = sortCertificatesByRecency(before)
  if (sorted.every((item, index) => item === before[index])) return
  store.update((data) => {
    data.certificates = sorted
  })
}

onMounted(() => ensureSorted())

function addItem() {
  store.update((data) => {
    data.certificates.unshift({ name: '', issuer: '', date: '' })
  })
}

async function move(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.certificates = moveItem(data.certificates, index, direction)
  })
  await focusMovedItem(`certificate-${index + direction}`)
}

function remove(index: number) {
  store.update((data) => {
    data.certificates.splice(index, 1)
  })
}

function setField(index: number, key: 'name' | 'issuer', value: string) {
  store.update((data) => {
    data.certificates[index][key] = value
  })
}

function setDate(index: number, value: string) {
  store.update((data) => {
    data.certificates[index].date = value
    data.certificates = sortCertificatesByRecency(data.certificates)
  })
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void move(index, direction)
}

function label(index: number) {
  return items.value[index]?.name.trim() || `${t.value.sections.certificates} ${index + 1}`
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="certificates-heading">
    <div class="card-head">
      <h2 id="certificates-heading">{{ t.sections.certificates }}</h2>
      <div class="toolbar">
        <AiAssist section="certificates" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addItem">
          <Plus class="size-3.5" />
          {{ t.addCertificate }}
        </Button>
      </div>
    </div>
    <p v-if="!items.length" class="empty">{{ t.emptyCertificates }}</p>
    <article v-for="(item, index) in items" :key="itemKey(item)" class="entry" @keydown="onKey($event, index)">
      <Field :label="t.fields.certName" :model-value="item.name" @update:model-value="setField(index, 'name', $event)" />
      <div class="grid-2">
        <Field :label="t.fields.issuer" :model-value="item.issuer" @update:model-value="setField(index, 'issuer', $event)" />
        <DateField
          :label="t.fields.certDate"
          :model-value="item.date"
          @update:model-value="setDate(index, $event)"
        />
      </div>
      <ItemToolbar
        :focus-id="`certificate-${index}`"
        :label="label(index)"
        :can-up="index > 0"
        :can-down="index < items.length - 1"
        @up="move(index, -1)"
        @down="move(index, 1)"
        @remove="remove(index)"
      />
    </article>
  </section>
</template>
