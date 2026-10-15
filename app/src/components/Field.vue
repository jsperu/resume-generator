<script setup lang="ts">
import { useId } from 'vue'

const props = withDefaults(defineProps<{
  label: string
  modelValue: string
  type?: string
  multiline?: boolean
  autocomplete?: string
  spellcheck?: boolean
  placeholder?: string
  error?: string
  maxlength?: number
  controlRole?: string
}>(), {
  type: 'text',
  multiline: false,
  spellcheck: true,
})

const emit = defineEmits<{ 'update:modelValue': [string], blur: [] }>()
const id = useId()
const errorId = useId()

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <textarea
      v-if="multiline"
      :id="id"
      :value="modelValue"
      rows="5"
      :spellcheck="spellcheck"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      :data-role="controlRole"
      @input="onInput"
      @blur="emit('blur')"
    />
    <input
      v-else
      :id="id"
      :type="type"
      :value="modelValue"
      :autocomplete="autocomplete"
      :spellcheck="spellcheck"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      :data-role="controlRole"
      @input="onInput"
      @blur="emit('blur')"
    />
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
  </div>
</template>
