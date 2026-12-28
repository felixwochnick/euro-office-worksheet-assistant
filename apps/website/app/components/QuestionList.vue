<script setup lang="ts">
import type { Question } from '~/content/types'

defineProps<{ items: Question[] }>()
</script>

<template>
  <UAccordion
    :items="items"
    type="multiple"
    :unmount-on-hide="false"
    class="max-w-3xl"
    :ui="{ label: 'text-lg font-bold', trigger: 'py-4', body: 'text-[1.0625rem] max-w-[65ch] text-default' }"
  >
    <template #body="{ item }">
      <RichText :text="item.content" />
    </template>
  </UAccordion>
</template>
