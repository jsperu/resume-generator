<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import { Button } from '@/components/ui/button'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import { useUi } from '@/composables/useUi'
import { focusMovedItem } from '@/lib/focus'
import { itemKey, moveItem, reorderDirection } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const items = computed(() => store.active?.data.languages ?? [])

function addItem() {
  store.update((data) => {
    data.languages.push({ language: '', fluency: '' })
  })
}

async function move(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.languages = moveItem(data.languages, index, direction)
  })
  await focusMovedItem(`language-${index + direction}`)
}

function remove(index: number) {
  store.update((data) => {
    data.languages.splice(index, 1)
  })
}

function setField(index: number, key: 'language' | 'fluency', value: string) {
  store.update((data) => {
    data.languages[index][key] = value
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
  return items.value[index]?.language.trim() || `${t.value.fields.language} ${index + 1}`
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="languages-heading">
    <div class="card-head">
      <h2 id="languages-heading">{{ t.sections.languages }}</h2>
      <div class="toolbar">
        <AiAssist section="languages" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addItem">
          <Plus class="size-3.5" />
          {{ t.addLanguage }}
        </Button>
      </div>
    </div>
    <p v-if="!items.length" class="empty">{{ t.emptyLanguages }}</p>
    <article v-for="(item, index) in items" :key="itemKey(item)" class="entry" @keydown="onKey($event, index)">
      <div class="grid-2">
        <Field :label="t.fields.language" :model-value="item.language" @update:model-value="setField(index, 'language', $event)" />
        <Field :label="t.fields.fluency" :model-value="item.fluency" @update:model-value="setField(index, 'fluency', $event)" />
      </div>
      <ItemToolbar
        :focus-id="`language-${index}`"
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
