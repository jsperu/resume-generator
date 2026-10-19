<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { useBanner } from '@/composables/banner'
import { useUi } from '@/composables/useUi'

const { banner, clear } = useBanner()
const t = useUi()
const bannerEl = ref<HTMLElement | null>(null)

watch(banner, async (value) => {
  if (!value) return
  await nextTick()
  bannerEl.value?.focus()
})
</script>

<template>
  <div
    v-if="banner"
    ref="bannerEl"
    tabindex="-1"
    class="banner"
    :class="banner.tone === 'error' ? 'banner-error' : 'banner-ok'"
    :role="banner.tone === 'error' ? 'alert' : 'status'"
  >
    <div>
      <p>{{ banner.title }}</p>
      <ul v-if="banner.errors.length">
        <li v-for="error in banner.errors" :key="error">{{ error }}</li>
      </ul>
    </div>
    <Button type="button" variant="outline" size="sm" @click="clear">{{ t.close }}</Button>
  </div>
</template>
