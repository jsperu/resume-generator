<script setup lang="ts">
withDefaults(defineProps<{
  size?: number
  label?: string
}>(), {
  size: 48,
  label: '',
})
</script>

<template>
  <span class="fil-loader" :role="label ? 'status' : undefined" :aria-hidden="label ? undefined : true">
    <svg :width="size" :height="size" viewBox="0 0 48 48" aria-hidden="true">
      <path class="fil-loader-line" d="M6 8 H37 V16 H6 V24 H42 V32 H6 V40 H24" />
      <circle class="fil-loader-dot" cx="31" cy="40" r="3" />
    </svg>
    <span v-if="label" class="fil-loader-label">{{ label }}</span>
  </span>
</template>

<style scoped>
.fil-loader {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  color: var(--foreground);
}

.fil-loader-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 4.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 184 184;
  animation: fil-draw 3.4s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
}

.fil-loader-dot {
  fill: var(--fil-vermillon, #ff4f2e);
  transform-origin: 31px 40px;
  animation: fil-drop 3.4s infinite;
}

.fil-loader-label {
  font-family: var(--fil-font-mono, "Geist Mono", ui-monospace, monospace);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

@keyframes fil-draw {
  0% { stroke-dashoffset: 184; }
  44% { stroke-dashoffset: 0; }
  76% { stroke-dashoffset: 0; }
  97%, 100% { stroke-dashoffset: -184; }
}

@keyframes fil-drop {
  0%, 41% { transform: translateY(-54px); opacity: 1; }
  53% { transform: translateY(0); }
  56% { transform: translateY(0) scale(1.2, 0.8); }
  59% { transform: translateY(-3px); }
  63% { transform: translateY(0); }
  85% { opacity: 1; }
  95%, 100% { opacity: 0; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .fil-loader-line,
  .fil-loader-dot {
    animation: none;
  }

  .fil-loader-line {
    stroke-dashoffset: 0;
  }

  .fil-loader-dot {
    opacity: 1;
    transform: none;
  }
}
</style>
