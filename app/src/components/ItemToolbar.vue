<script setup lang="ts">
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
    <Button type="button" variant="outline" size="sm" :disabled="!canUp" :aria-label="`${t.moveUp} ${label}`" @click="$emit('up')">
      {{ t.moveUp }}
    </Button>
    <Button type="button" variant="outline" size="sm" :disabled="!canDown" :aria-label="`${t.moveDown} ${label}`" @click="$emit('down')">
      {{ t.moveDown }}
    </Button>
    <Button type="button" variant="destructive" size="sm" :aria-label="`${t.remove} ${label}`" @click="$emit('remove')">
      {{ t.remove }}
    </Button>
  </div>
</template>
