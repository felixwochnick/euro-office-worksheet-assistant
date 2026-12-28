<script setup lang="ts">
// The number of a step, as the assistant numbers the tasks of a worksheet.
defineProps<{ value: number }>()
</script>

<template>
  <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-pen-600 text-lg font-bold leading-none text-white">{{ value }}</span>
</template>
