<script setup lang="ts">
import { useId } from 'vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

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

function onUpdate(value: string | number) {
  emit('update:modelValue', String(value))
}
</script>

<template>
  <div class="field">
    <Label :for="id">{{ label }}</Label>
    <Textarea
      v-if="multiline"
      :id="id"
      :model-value="modelValue"
      rows="5"
      :spellcheck="props.spellcheck"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      :data-role="controlRole"
      @update:model-value="onUpdate"
      @blur="emit('blur')"
    />
    <Input
      v-else
      :id="id"
      :type="type"
      :model-value="modelValue"
      :autocomplete="autocomplete"
      :spellcheck="props.spellcheck"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      :data-role="controlRole"
      @update:model-value="onUpdate"
      @blur="emit('blur')"
    />
    <p v-if="error" :id="errorId" class="field-error">{{ error }}</p>
  </div>
</template>
