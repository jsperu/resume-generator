<script setup lang="ts">
import lockupDark from '@/assets/fil/lockup-dark.svg'
import lockup from '@/assets/fil/lockup.svg'

withDefaults(defineProps<{
  height?: number
}>(), {
  height: 48,
})
</script>

<template>
  <span class="inline-flex shrink-0" :style="{ height: `${height}px` }">
    <img class="block h-full w-auto dark:hidden" :src="lockup" width="388" height="230" alt="fil" />
    <img class="hidden h-full w-auto dark:block" :src="lockupDark" width="388" height="230" alt="fil" />
  </span>
</template>
