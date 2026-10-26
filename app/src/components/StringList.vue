<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { useId } from 'vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { moveItem, reorderDirection } from '@/lib/cv'
import { focusMovedItem } from '@/lib/focus'

const props = defineProps<{
  items: string[]
  legend: string
  addLabel: string
  itemLabel: string
  emptyLabel: string
  focusPrefix: string
}>()

const emit = defineEmits<{ change: [string[]] }>()
const legendId = useId()

async function move(index: number, direction: -1 | 1) {
  emit('change', moveItem(props.items, index, direction))
  await focusMovedItem(`${props.focusPrefix}-${index + direction}`)
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void move(index, direction)
}

function add() {
  emit('change', [...props.items, ''])
}

function remove(index: number) {
  emit('change', props.items.filter((_, itemIndex) => itemIndex !== index))
}

function entryLabel(index: number, value: string) {
  return value.trim() || `${props.itemLabel} ${index + 1}`
}
</script>

<template>
  <div class="stack">
    <p :id="legendId" class="stack-label">{{ legend }}</p>
    <p v-if="!items.length" class="empty">{{ emptyLabel }}</p>
    <div
      v-for="(item, index) in items"
      :key="`${focusPrefix}-${index}`"
      class="entry entry-compact"
      @keydown="onKey($event, index)"
    >
      <div class="field">
        <label class="sr-only" :for="`${focusPrefix}-input-${index}`">{{ itemLabel }} {{ index + 1 }}</label>
        <Input
          :id="`${focusPrefix}-input-${index}`"
          :model-value="item"
          :aria-describedby="legendId"
          @update:model-value="emit('change', props.items.map((current, itemIndex) => itemIndex === index ? String($event) : current))"
        />
      </div>
      <ItemToolbar
        :focus-id="`${focusPrefix}-${index}`"
        :label="entryLabel(index, item)"
        :can-up="index > 0"
        :can-down="index < items.length - 1"
        @up="move(index, -1)"
        @down="move(index, 1)"
        @remove="remove(index)"
      />
    </div>
    <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="add">
      <Plus class="size-3.5" />
      {{ addLabel }}
    </Button>
  </div>
</template>
