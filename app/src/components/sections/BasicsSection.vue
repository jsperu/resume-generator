<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed } from 'vue'
import AiAssist from '@/components/AiAssist.vue'
import { Button } from '@/components/ui/button'
import Field from '@/components/Field.vue'
import ItemToolbar from '@/components/ItemToolbar.vue'
import { useUi } from '@/composables/useUi'
import { focusMovedItem } from '@/lib/focus'
import { itemKey, moveItem, reorderDirection, type Profile } from '@/lib/cv'
import { useResumeStore } from '@/stores/resume'

const store = useResumeStore()
const t = useUi()
const basics = computed(() => store.active?.data.basics)

function setField<K extends 'name' | 'label' | 'email' | 'phone' | 'url' | 'summary'>(key: K, value: string) {
  store.update((data) => {
    data.basics[key] = value
  })
}

function setLocation(key: 'postalCode' | 'city' | 'region' | 'countryCode', value: string) {
  store.update((data) => {
    data.basics.location[key] = value
  })
}

function setProfile(index: number, key: keyof Profile, value: string) {
  store.update((data) => {
    data.basics.profiles[index][key] = value
  })
}

async function moveProfile(index: number, direction: -1 | 1) {
  store.update((data) => {
    data.basics.profiles = moveItem(data.basics.profiles, index, direction)
  })
  await focusMovedItem(`profile-${index + direction}`)
}

function onKey(event: KeyboardEvent, index: number) {
  const direction = reorderDirection(event)
  if (!direction) return
  event.preventDefault()
  event.stopPropagation()
  void moveProfile(index, direction)
}

function addProfile() {
  store.update((data) => {
    data.basics.profiles.push({ network: '', url: '' })
  })
}

function removeProfile(index: number) {
  store.update((data) => {
    data.basics.profiles.splice(index, 1)
  })
}

function profileLabel(profile: Profile, index: number) {
  return profile.network.trim() || `${t.value.fields.profileNetwork} ${index + 1}`
}
</script>

<template>
  <section v-if="basics" class="card" aria-labelledby="basics-heading">
    <div class="card-head">
      <h2 id="basics-heading">{{ t.sections.basics }}</h2>
      <AiAssist section="profile" />
    </div>
    <div class="grid-2">
      <Field :label="t.fields.name" :model-value="basics.name" autocomplete="name" @update:model-value="setField('name', $event)" />
      <Field :label="t.fields.label" :model-value="basics.label" autocomplete="organization-title" @update:model-value="setField('label', $event)" />
    </div>
    <div class="grid-2">
      <Field :label="t.fields.email" type="email" :model-value="basics.email" autocomplete="email" :spellcheck="false" @update:model-value="setField('email', $event)" />
      <Field :label="t.fields.phone" type="tel" :model-value="basics.phone" autocomplete="tel" :spellcheck="false" @update:model-value="setField('phone', $event)" />
    </div>
    <Field :label="t.fields.url" type="url" :model-value="basics.url" autocomplete="url" placeholder="https://" :spellcheck="false" @update:model-value="setField('url', $event)" />
    <div class="grid-2">
      <Field :label="t.fields.postalCode" :model-value="basics.location.postalCode" autocomplete="postal-code" :spellcheck="false" @update:model-value="setLocation('postalCode', $event)" />
      <Field :label="t.fields.city" :model-value="basics.location.city" autocomplete="address-level2" @update:model-value="setLocation('city', $event)" />
      <Field :label="t.fields.region" :model-value="basics.location.region" autocomplete="address-level1" @update:model-value="setLocation('region', $event)" />
      <Field :label="t.fields.country" :model-value="basics.location.countryCode" autocomplete="country" :spellcheck="false" :maxlength="8" @update:model-value="setLocation('countryCode', $event)" />
    </div>

    <div class="stack">
      <h3>{{ t.profiles }}</h3>
      <p v-if="!basics.profiles.length" class="empty">{{ t.emptyProfiles }}</p>
      <article
        v-for="(profile, index) in basics.profiles"
        :key="itemKey(profile)"
        class="entry"
        @keydown="onKey($event, index)"
      >
        <div class="grid-2">
          <Field :label="t.fields.profileNetwork" :model-value="profile.network" @update:model-value="setProfile(index, 'network', $event)" />
          <Field :label="t.fields.profileUrl" type="url" :model-value="profile.url" :spellcheck="false" placeholder="https://" @update:model-value="setProfile(index, 'url', $event)" />
        </div>
        <ItemToolbar
          :focus-id="`profile-${index}`"
          :label="profileLabel(profile, index)"
          :can-up="index > 0"
          :can-down="index < basics.profiles.length - 1"
          @up="moveProfile(index, -1)"
          @down="moveProfile(index, 1)"
          @remove="removeProfile(index)"
        />
      </article>
      <Button type="button" variant="outline" size="sm" class="gap-1.5" @click="addProfile">
        <Plus class="size-3.5" />
        {{ t.addProfile }}
      </Button>
    </div>

    <Field :label="t.fields.summary" :model-value="basics.summary" multiline @update:model-value="setField('summary', $event)" />
  </section>
</template>
