<script setup lang="ts">
import { computed } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import Field from '@/components/Field.vue'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const tagline = computed(() => store.active?.data.basics.tagline ?? '')

function setTagline(value: string) {
  store.update((data) => {
    data.basics.tagline = value
  })
}
</script>

<template>
  <section v-if="store.active" class="card" aria-labelledby="tagline-heading">
    <div class="card-head">
      <h2 id="tagline-heading">{{ t.sections.tagline }}</h2>
      <AiAssist section="tagline" />
    </div>
    <Field :label="t.fields.tagline" :model-value="tagline" @update:model-value="setTagline" />
  </section>
</template>
