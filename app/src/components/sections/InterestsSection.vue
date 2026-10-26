<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import { Button } from '@/components/ui/button'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import StringList from '@/components/StringList.vue'
import { useUi } from '@/composables/useUi'
import { focusMovedItem } from '@/lib/focus'
import { itemKey, moveItem, reorderDirection } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const items = computed(() => store.active?.data.interests ?? [])

function addItem() {
  store.update((data) => {
    data.interests.push({ name: '', keywords: [] })
  })
}

async function move(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.interests = moveItem(data.interests, index, direction)
  })
  await focusMovedItem(`interest-${index + direction}`)
}

function remove(index: number) {
  store.update((data) => {
    data.interests.splice(index, 1)
  })
}

function setName(index: number, value: string) {
  store.update((data) => {
    data.interests[index].name = value
  })
}

function setKeywords(index: number, keywords: string[]) {
  store.update((data) => {
    data.interests[index].keywords = keywords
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
  return items.value[index]?.name.trim() || `${t.value.fields.interest} ${index + 1}`
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="interests-heading">
    <div class="card-head">
      <h2 id="interests-heading">{{ t.sections.interests }}</h2>
      <div class="toolbar">
        <AiAssist section="interests" />
        <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addItem">
          <Plus class="size-3.5" />
          {{ t.addInterest }}
        </Button>
      </div>
    </div>
    <p v-if="!items.length" class="empty">{{ t.emptyInterests }}</p>
    <article v-for="(item, index) in items" :key="itemKey(item)" class="entry" @keydown="onKey($event, index)">
      <Field :label="t.fields.interest" :model-value="item.name" @update:model-value="setName(index, $event)" />
      <StringList
        :items="item.keywords || []"
        :legend="t.keywords"
        :add-label="t.addKeyword"
        :item-label="t.fields.keyword"
        :empty-label="t.emptyKeywords"
        :focus-prefix="`interest-${index}-kw`"
        @change="setKeywords(index, $event)"
      />
      <ItemToolbar
        :focus-id="`interest-${index}`"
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
