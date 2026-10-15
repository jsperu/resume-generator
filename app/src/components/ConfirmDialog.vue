<script setup lang="ts">
import { ref, useId } from 'vue'

defineProps<{
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  danger?: boolean
}>()

const emit = defineEmits<{ confirm: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()

function open() {
  dialog.value?.showModal()
}

function close() {
  dialog.value?.close()
}

function onConfirm() {
  emit('confirm')
  close()
}

function onBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) close()
}

defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="modal" :aria-labelledby="titleId" @click="onBackdrop">
    <h2 :id="titleId">{{ title }}</h2>
    <p>{{ body }}</p>
    <div class="modal-actions">
      <button type="button" class="btn" autofocus @click="close">{{ cancelLabel }}</button>
      <button type="button" class="btn" :class="{ 'btn-danger': danger, 'btn-primary': !danger }" @click="onConfirm">
        {{ confirmLabel }}
      </button>
    </div>
  </dialog>
</template>
