<script setup lang="ts">
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useUi } from '@/composables/useUi'

const open = defineModel<boolean>('open', { required: true })
defineProps<{ repairs: string[] }>()
const emit = defineEmits<{ confirm: [], cancel: [] }>()
const t = useUi()

function onCancel() {
  open.value = false
  emit('cancel')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{{ t.importer.title }}</DialogTitle>
        <DialogDescription>{{ t.importer.body }}</DialogDescription>
      </DialogHeader>
      <ul class="repairs">
        <li v-for="line in repairs" :key="line">{{ line }}</li>
      </ul>
      <DialogFooter>
        <Button type="button" variant="outline" @click="onCancel">{{ t.cancel }}</Button>
        <Button type="button" @click="emit('confirm')">{{ t.importer.confirm }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
