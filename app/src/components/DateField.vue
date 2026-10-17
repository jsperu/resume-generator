<script setup lang="ts">
import { computed, useId } from 'vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const props = defineProps<{
  label: string
  modelValue: string
}>()

const emit = defineEmits<{ 'update:modelValue': [string] }>()
const id = useId()
const monthInput = computed(() => props.modelValue === '' || /^\d{4}-\d{2}$/.test(props.modelValue))

function onUpdate(value: string | number) {
  emit('update:modelValue', String(value))
}
</script>

<template>
  <div class="field">
    <Label :for="id">{{ label }}</Label>
    <Input
      v-if="monthInput"
      :id="id"
      type="month"
      :model-value="modelValue"
      @update:model-value="onUpdate"
    />
    <Input
      v-else
      :id="id"
      type="text"
      inputmode="numeric"
      spellcheck="false"
      autocomplete="off"
      :model-value="modelValue"
      @update:model-value="onUpdate"
    />
  </div>
</template>
