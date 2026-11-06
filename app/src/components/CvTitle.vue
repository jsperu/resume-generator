<script setup lang="ts">
import { ref, watch } from 'vue'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const input = ref<HTMLInputElement | null>(null)
const draft = ref('')
const editing = ref(false)

watch(() => store.activeId, () => {
  editing.value = false
  draft.value = store.active?.name ?? ''
}, { immediate: true })

watch(() => store.active?.name, (name) => {
  if (!editing.value) draft.value = name ?? ''
})

function begin() {
  editing.value = true
}

function commit() {
  editing.value = false
  const next = draft.value.trim()
  const current = store.active?.name ?? ''
  if (!next || next === current) {
    draft.value = current
    return
  }
  store.renameActive(next)
  draft.value = store.active?.name ?? next
}

function cancel() {
  draft.value = store.active?.name ?? ''
  editing.value = false
  input.value?.blur()
}

function focus() {
  const field = input.value
  if (!field) return
  field.focus()
  field.select()
}

defineExpose({ focus })
</script>

<template>
  <div v-if="store.active" class="flex shrink-0 items-center gap-2 border-b bg-background px-5 py-2.5">
    <div class="grid min-w-[8rem] max-w-full">
      <span class="cv-title invisible col-start-1 row-start-1 whitespace-pre" aria-hidden="true">{{ draft || t.newName }}</span>
      <input
        ref="input"
        v-model="draft"
        class="cv-title col-start-1 row-start-1 w-full"
        type="text"
        maxlength="80"
        spellcheck="false"
        :placeholder="t.newName"
        :aria-label="t.variantName"
        @focus="begin"
        @blur="commit"
        @keydown.enter.prevent="input?.blur()"
        @keydown.escape="cancel"
      />
    </div>
    <span v-if="store.dirty" class="size-1.5 shrink-0 rounded-full bg-[var(--fil-vermillon)]" :title="t.unsavedCv" />
  </div>
</template>

<style scoped>
.cv-title {
  border: 0;
  background: transparent;
  padding: 0.15rem 0.2rem;
  margin: 0;
  font: inherit;
  font-size: 1.35rem;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.3;
  color: inherit;
  outline: none;
}

.cv-title::placeholder {
  color: var(--muted-foreground);
}
</style>
