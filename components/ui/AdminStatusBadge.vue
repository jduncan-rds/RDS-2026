<script setup lang="ts">
defineProps<{ state: string }>()
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 whitespace-nowrap font-ui text-xs font-medium px-2.5 py-1 rounded-full border',
      shippingStateClass[state] ?? shippingStateClass.unknown,
    ]"
  >
    <span aria-hidden="true">{{ state === 'shipped' ? '✓' : state === 'waiting' ? '⏳' : state === 'robert' ? '🖼' : '•' }}</span>
    {{ shippingStateLabel[state] ?? 'Paid' }}
  </span>
</template>
