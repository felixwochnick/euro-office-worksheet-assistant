<script setup lang="ts">
// For the people who run Nextcloud at a school.
import type { Step } from '~/content/types'

const c = useContent()
usePageMeta(() => c.value.server.meta)

// Commands are the same in every language.
const parts = computed<{ id: string, title: string, text: string, steps: Step[], code: (string | undefined)[] }[]>(() => [
  {
    id: 'nextcloud',
    ...c.value.server.nextcloud,
    code: [
      `mkdir worksheet-server && cd worksheet-server
curl -fsSLO ${RAW}/apps/server/compose.release.yml
curl -fsSL ${RAW}/apps/server/.env.example -o .env
nano .env   # AUTH_MODE=nextcloud, NEXTCLOUD_URL, PUBLIC_URL, CORS_ORIGINS, LLM_API_KEY (or LLM_PROVIDER=none)
docker compose -f compose.release.yml up -d`,
      `curl -fsSL ${RAW}/scripts/install-aio.sh \\
  | sudo bash -s -- --watch --server https://worksheets.example.org`
    ]
  },
  {
    id: 'own',
    ...c.value.server.own,
    code: [
      `git clone ${REPO}.git && cd euro-office-worksheet-assistant
bash scripts/build.sh --server https://worksheets.example.org   # -> dist/worksheet-assistant/`,
      `cd deploy && cp .env.example .env
nano .env   # JWT_SECRET, PUBLIC_URL, CORS_ORIGINS, LLM_API_KEY (or LLM_PROVIDER=none)
            # Nextcloud: AUTH_MODE=nextcloud, NEXTCLOUD_URL / token: PROXY_TOKEN
docker compose up -d`
    ]
  },
  {
    id: 'assistants',
    ...c.value.server.assistants,
    code: [undefined, undefined, 'claude mcp add --transport http worksheet-assistant https://worksheets.example.org/mcp']
  }
])
</script>

<template>
  <div>
    <section class="cover" :style="COVERS['ohms-law']">
      <UContainer class="py-14 sm:py-20">
        <h1 class="max-w-[20ch] text-4xl font-bold leading-[1.12] sm:text-5xl">
          {{ c.server.title }}
        </h1>
        <p class="mt-6 max-w-[62ch] text-xl">
          <RichText :text="c.server.text" />
        </p>
      </UContainer>
    </section>

    <PageSection v-for="(part, n) in parts" :id="part.id" :key="part.id" :title="part.title" :text="part.text" :class="n % 2 && 'bg-elevated/60'">
      <ol class="max-w-4xl space-y-10">
        <li v-for="(step, i) in part.steps" :key="i" class="flex gap-4">
          <PartNumber :value="i + 1" />
          <div class="min-w-0 flex-1 space-y-3">
            <h3 class="text-xl font-bold leading-9">
              {{ step.title }}
            </h3>
            <p class="max-w-[68ch]">
              <RichText :text="step.text" />
            </p>
            <CodeBlock v-if="part.code[i]" :code="part.code[i]!" :label="step.codeLabel" />
          </div>
        </li>
      </ol>
    </PageSection>

    <PageSection id="faq" :title="c.server.faq.title" class="bg-elevated/60">
      <QuestionList :items="c.server.faq.items" />
      <p class="mt-8">
        <ULink :to="`${REPO}#installation`" class="font-bold text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary">{{ c.server.readme }}</ULink>
      </p>
    </PageSection>
  </div>
</template>
