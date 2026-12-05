<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import FilLockup from '@/components/FilLockup.vue'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/composables/theme'
import { useUi } from '@/composables/useUi'
import { useResumeStore } from '@/stores/resume'

withDefaults(defineProps<{
  active?: 'docs' | 'changelog' | 'landing' | 'downloads'
}>(), {
  active: 'landing',
})

const store = useResumeStore()
const t = useUi()
const { theme, toggleTheme } = useTheme()
</script>

<template>
  <header class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
    <RouterLink to="/" class="rounded-sm focus-visible:ring-2 focus-visible:ring-ring">
      <FilLockup :height="44" />
    </RouterLink>
    <nav class="hidden items-center gap-6 text-sm text-[var(--fil-graphite)] md:flex dark:text-[var(--fil-lin)]">
      <a
        v-if="active === 'landing'"
        class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]"
        href="#how"
      >
        {{ t.landing.navHow }}
      </a>
      <RouterLink
        class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]"
        :class="active === 'downloads' ? 'text-[var(--fil-encre)] dark:text-[var(--fil-papier)]' : ''"
        to="/downloads"
      >
        {{ t.landing.navDownloads }}
      </RouterLink>
      <RouterLink
        class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]"
        :class="active === 'docs' ? 'text-[var(--fil-encre)] dark:text-[var(--fil-papier)]' : ''"
        to="/docs"
      >
        {{ t.site.navDocs }}
      </RouterLink>
      <RouterLink
        class="hover:text-[var(--fil-encre)] dark:hover:text-[var(--fil-papier)]"
        :class="active === 'changelog' ? 'text-[var(--fil-encre)] dark:text-[var(--fil-papier)]' : ''"
        to="/changelog"
      >
        {{ t.site.navChangelog }}
      </RouterLink>
    </nav>
    <div class="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        class="min-w-11 font-mono text-xs tracking-wide"
        :aria-label="t.uiLanguage"
        @click="store.setUiLang(store.uiLang === 'fr' ? 'en' : 'fr')"
      >
        {{ store.uiLang === 'fr' ? 'FR' : 'EN' }}
      </Button>
      <Button type="button" variant="ghost" size="icon" :aria-label="theme === 'dark' ? t.themeToLight : t.themeToDark" @click="toggleTheme">
        <Sun v-if="theme === 'dark'" />
        <Moon v-else />
      </Button>
      <Button as-child class="ml-1 hidden h-10 rounded-full px-5 sm:inline-flex">
        <RouterLink to="/app">{{ t.landing.navStart }}</RouterLink>
      </Button>
    </div>
  </header>
</template>
