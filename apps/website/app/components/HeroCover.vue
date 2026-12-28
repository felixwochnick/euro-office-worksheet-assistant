<script setup lang="ts">
// The first thing on the page: an exercise book. On its label a sentence with two gaps, below it the word bank. A
// word from the bank fills the gaps in handwriting and brings the cover and the worksheet of that subject.
import { EXAMPLE_IDS, type ExampleId } from '~/content/types'

const emit = defineEmits<{ view: [id: ExampleId] }>()
const c = useContent()
const id = ref<ExampleId>(EXAMPLE_IDS[0])
const item = computed(() => c.value.examples.items[id.value])
</script>

<template>
  <section class="cover relative overflow-hidden" :style="COVERS[id]">
    <!-- spine with two staples -->
    <div class="absolute inset-y-0 left-0 hidden w-8 bg-black/15 xl:block" aria-hidden="true">
      <span class="absolute left-3 top-1/4 h-14 w-1 rounded-full bg-white/60 shadow-sm" />
      <span class="absolute bottom-1/4 left-3 h-14 w-1 rounded-full bg-white/60 shadow-sm" />
    </div>

    <!-- small screens: the sheet comes right below the word bank, so that the choice is seen -->
    <UContainer class="grid gap-x-16 gap-y-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr]">
      <div class="min-w-0">
        <h1 class="text-4xl font-bold leading-[1.12] sm:text-5xl">
          {{ c.hero.title }}
        </h1>

        <div class="label mt-8 bg-white p-1.5 text-[#14213d]">
          <div class="border-2 border-[#14213d]/80 px-4 py-5 sm:px-6">
            <p class="sentence text-xl sm:text-2xl" aria-live="polite">
              {{ c.hero.before }}
              <span :key="`${id}-topic`" class="gap">{{ item.topic }}</span>
              {{ c.hero.between }}
              <span :key="`${id}-grade`" class="gap gap-late">{{ item.grade }}</span>{{ c.hero.after }}
            </p>

            <div class="mt-5 border-t border-[#14213d]/25 pt-4">
              <h2 id="word-bank" class="text-base font-bold">
                {{ c.hero.bank }}
              </h2>
              <p class="sr-only">
                {{ c.hero.bankHint }}
              </p>
              <ul class="mt-1 flex flex-wrap gap-x-5" aria-labelledby="word-bank">
                <li v-for="word in EXAMPLE_IDS" :key="word">
                  <button
                    type="button"
                    :aria-pressed="word === id"
                    class="word cursor-pointer rounded-sm py-1.5 text-left text-base underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pen-600"
                    @click="id = word"
                  >
                    {{ c.examples.items[word].topic }}
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div class="min-w-0 max-lg:order-last">
        <p class="max-w-[58ch] text-lg">
          {{ c.hero.text }}
        </p>
        <div class="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4">
          <a href="#download" class="inline-flex items-center gap-2 rounded-sm bg-white px-5 py-3 text-lg font-bold text-[#14213d] shadow-sm transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-current">
            <UIcon name="i-lucide-download" class="size-5" />{{ c.hero.download }}
          </a>
          <a href="#examples" class="rounded-sm text-lg font-bold underline decoration-2 underline-offset-6 opacity-95 hover:decoration-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current">{{ c.hero.more }}</a>
        </div>
      </div>

      <div class="relative mx-auto w-full max-w-md self-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-none">
        <div class="absolute inset-0 rotate-3 bg-white/85 shadow-md" aria-hidden="true" />
        <button
          :key="id"
          type="button"
          class="sheet page relative block w-full cursor-zoom-in overflow-hidden max-sm:aspect-[7/6] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-current"
          :title="c.examples.view"
          @click="emit('view', id)"
        >
          <SheetImage :id="id" :page="1" sizes="(min-width: 1024px) 460px, (min-width: 480px) 448px, 90vw" eager />
        </button>
      </div>
    </UContainer>
  </section>
</template>

<style scoped>
.label {
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
}

.sentence {
  min-height: 5.7em; /* three lines, on wider screens two: the page does not jump with a longer topic */
  line-height: 1.9;
}

.gap {
  display: inline-block;
  max-width: 100%;
  padding-inline: 0.5em;
  border-bottom: 2px solid #14213d;
  color: #1f3fa8;
  font-family: var(--font-hand);
  font-size: 0.86em;
  line-height: 2;
  text-align: center;
}

.word[aria-pressed='true'] {
  color: #6b7488;
  text-decoration: line-through;
  text-decoration-color: #1f3fa8;
  text-decoration-thickness: 2px;
}

/* A new word is written into the gap, then the sheet of that subject is put on top. */
@media (prefers-reduced-motion: no-preference) {
  .gap {
    animation: write 0.7s ease-out both;
  }

  .gap-late {
    animation-delay: 0.45s;
    animation-duration: 0.45s;
  }

  .page {
    animation: put 0.45s ease-out both;
  }
}

@keyframes write {
  from { clip-path: inset(-20% 100% 0 0); }
  to { clip-path: inset(-20% -5% 0 0); }
}

@keyframes put {
  from { transform: translate(6%, -3%) rotate(3deg); opacity: 0; }
}

@media (min-width: 40rem) {
  .sentence {
    min-height: 3.8em;
  }
}

/* two columns, still narrow: three lines again */
@media (min-width: 64rem) and (max-width: 80rem) {
  .sentence {
    min-height: 5.7em;
  }
}
</style>
