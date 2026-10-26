<script setup lang="ts">
import { ChevronDown, ChevronUp, Trash2 } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { useUi } from '@/composables/useUi'

defineProps<{
  focusId: string
  label: string
  canUp: boolean
  canDown: boolean
}>()

defineEmits<{ up: [], down: [], remove: [] }>()

const t = useUi()
</script>

<template>
  <div :id="focusId" class="toolbar" role="group" :aria-label="label" tabindex="-1">
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      class="size-9"
      :disabled="!canUp"
      :aria-label="`${t.moveUp} ${label}`"
      @click="$emit('up')"
    >
      <ChevronUp />
    </Button>
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      class="size-9"
      :disabled="!canDown"
      :aria-label="`${t.moveDown} ${label}`"
      @click="$emit('down')"
    >
      <ChevronDown />
    </Button>
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      class="size-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
      :aria-label="`${t.remove} ${label}`"
      @click="$emit('remove')"
    >
      <Trash2 />
    </Button>
  </div>
</template>
