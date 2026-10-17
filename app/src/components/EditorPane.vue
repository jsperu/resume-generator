<script setup lang="ts">
import BasicsSection from '@/components/sections/BasicsSection.vue'
import CertificatesSection from '@/components/sections/CertificatesSection.vue'
import EducationSection from '@/components/sections/EducationSection.vue'
import InterestsSection from '@/components/sections/InterestsSection.vue'
import LanguagesSection from '@/components/sections/LanguagesSection.vue'
import SkillsSection from '@/components/sections/SkillsSection.vue'
import TaglineSection from '@/components/sections/TaglineSection.vue'
import WorkSection from '@/components/sections/WorkSection.vue'
import { useShell } from '@/composables/shell'

const { section } = useShell()
</script>

<template>
  <BasicsSection v-if="section === 'profile'" />
  <TaglineSection v-else-if="section === 'tagline'" />
  <SkillsSection v-else-if="section === 'skills'" />
  <WorkSection v-else-if="section === 'work'" />
  <EducationSection v-else-if="section === 'education'" />
  <CertificatesSection v-else-if="section === 'certificates'" />
  <LanguagesSection v-else-if="section === 'languages'" />
  <InterestsSection v-else />
</template>
