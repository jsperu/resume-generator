<script setup lang="ts">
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
    <button
      type="button"
      class="btn"
      :disabled="!canUp"
      :aria-label="`${t.moveUp} ${label}`"
      @click="$emit('up')"
    >
      {{ t.moveUp }}
    </button>
    <button
      type="button"
      class="btn"
      :disabled="!canDown"
      :aria-label="`${t.moveDown} ${label}`"
      @click="$emit('down')"
    >
      {{ t.moveDown }}
    </button>
    <button
      type="button"
      class="btn btn-danger"
      :aria-label="`${t.remove} ${label}`"
      @click="$emit('remove')"
    >
      {{ t.remove }}
    </button>
  </div>
</template>
