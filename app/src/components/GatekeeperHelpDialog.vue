<script setup lang="ts">
import FilLockup from '@/components/FilLockup.vue'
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

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const t = useUi()

function dismiss() {
  emit('update:open', false)
}
</script>

<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="max-w-lg gap-0 overflow-hidden border-[var(--fil-lin)] p-0 sm:max-w-xl">
      <DialogHeader class="space-y-3 px-6 pt-6 pb-2">
        <FilLockup :height="40" />
        <DialogTitle class="text-[1.35rem] tracking-[-0.02em]">
          {{ t.gatekeeperHelp.title }}
        </DialogTitle>
        <DialogDescription class="text-[0.98rem] leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
          {{ t.gatekeeperHelp.body }}
        </DialogDescription>
      </DialogHeader>

      <ol class="space-y-4 px-6 py-4">
        <li
          v-for="(step, index) in t.gatekeeperHelp.steps"
          :key="index"
          class="flex gap-3"
        >
          <span
            class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--fil-vermillon)] font-mono text-[0.75rem] font-semibold text-white"
          >
            {{ index + 1 }}
          </span>
          <div class="min-w-0">
            <p class="font-medium tracking-[-0.01em] text-[var(--fil-encre)] dark:text-[var(--fil-papier)]">
              {{ step.title }}
            </p>
            <p class="mt-1 text-sm leading-relaxed text-[var(--fil-graphite)] dark:text-[var(--fil-lin)]">
              {{ step.body }}
            </p>
          </div>
        </li>
      </ol>

      <!-- Visual strip: right-click → Open -->
      <div
        class="mx-6 mb-2 grid grid-cols-3 gap-2 rounded-xl border border-[var(--fil-lin)] bg-[var(--fil-papier)] p-3 dark:border-[var(--fil-nuit)] dark:bg-[var(--fil-nuit)]"
        aria-hidden="true"
      >
        <div class="flex flex-col items-center gap-1.5 text-center">
          <svg viewBox="0 0 72 56" class="h-14 w-full text-[var(--fil-encre)] dark:text-[var(--fil-papier)]">
            <rect x="18" y="6" width="36" height="34" rx="7" fill="currentColor" opacity="0.08" stroke="currentColor" stroke-width="1.5" />
            <path d="M28 16 H44 V20 H28 V24 H46 V28 H28 V32 H38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <circle cx="40" cy="32" r="1.6" fill="var(--fil-vermillon)" />
          </svg>
          <span class="font-mono text-[0.65rem] tracking-wide text-[var(--fil-vermillon)] uppercase">Fil</span>
        </div>
        <div class="flex flex-col items-center gap-1.5 text-center">
          <svg viewBox="0 0 72 56" class="h-14 w-full">
            <rect x="14" y="10" width="44" height="36" rx="6" fill="white" stroke="var(--fil-encre)" stroke-width="1.5" class="dark:fill-[var(--fil-encre)] dark:stroke-[var(--fil-papier)]" />
            <rect x="18" y="14" width="36" height="10" rx="3" fill="var(--fil-vermillon)" />
            <text x="36" y="21.5" text-anchor="middle" font-size="6" fill="#fff" font-family="sans-serif" font-weight="600">Ouvrir</text>
            <text x="22" y="32" font-size="5.5" fill="var(--fil-graphite)" font-family="sans-serif">Déplacer…</text>
            <text x="22" y="40" font-size="5.5" fill="var(--fil-graphite)" font-family="sans-serif">Infos</text>
          </svg>
          <span class="font-mono text-[0.65rem] tracking-wide text-[var(--fil-vermillon)] uppercase">Clic droit</span>
        </div>
        <div class="flex flex-col items-center gap-1.5 text-center">
          <svg viewBox="0 0 72 56" class="h-14 w-full">
            <rect x="10" y="12" width="52" height="32" rx="6" fill="white" stroke="var(--fil-encre)" stroke-width="1.5" class="dark:fill-[var(--fil-encre)] dark:stroke-[var(--fil-papier)]" />
            <rect x="36" y="30" width="20" height="8" rx="2" fill="var(--fil-vermillon)" />
            <text x="46" y="36" text-anchor="middle" font-size="5" fill="#fff" font-family="sans-serif" font-weight="600">Ouvrir</text>
          </svg>
          <span class="font-mono text-[0.65rem] tracking-wide text-[var(--fil-vermillon)] uppercase">Confirmer</span>
        </div>
      </div>

      <DialogFooter class="px-6 py-4">
        <Button class="rounded-full px-6" type="button" @click="dismiss">
          {{ t.gatekeeperHelp.dismiss }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
