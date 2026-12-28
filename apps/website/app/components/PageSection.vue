<script setup lang="ts">
// A section of a page: heading and an introduction on the left edge, then the content.
defineProps<{ id?: string, title: string, text?: string }>()
</script>

<template>
  <section :id="id" :aria-labelledby="id && `${id}-title`" class="py-14 sm:py-20">
    <UContainer>
      <h2 :id="id && `${id}-title`" class="max-w-[24ch] text-3xl font-bold leading-tight sm:text-4xl">
        {{ title }}
      </h2>
      <p v-if="text" class="mt-4 max-w-[62ch] text-lg text-muted">
        <RichText :text="text" />
      </p>
      <div class="mt-10">
        <slot />
      </div>
    </UContainer>
  </section>
</template>
