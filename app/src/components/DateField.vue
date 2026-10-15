<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{
  label: string
  modelValue: string
}>()

const emit = defineEmits<{ 'update:modelValue': [string] }>()
const id = useId()
const monthInput = computed(() => props.modelValue === '' || /^\d{4}-\d{2}$/.test(props.modelValue))

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <input
      v-if="monthInput"
      :id="id"
      type="month"
      :value="modelValue"
      @input="onInput"
    />
    <input
      v-else
      :id="id"
      type="text"
      inputmode="numeric"
      spellcheck="false"
      autocomplete="off"
      :value="modelValue"
      @input="onInput"
    />
  </div>
</template>
