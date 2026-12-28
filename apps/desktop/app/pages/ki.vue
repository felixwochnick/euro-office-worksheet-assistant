<script setup lang="ts">
/** Connect the teacher's AI assistants (over MCP): they edit the document open in the desktop app. */
import type { AssistantClient, ClientsStatus } from '~/utils/types'

const { clients, clientsLoading, refreshClients, assistantReady, info } = useAssistant()
const toast = useToast()
const busy = ref('')
/** What to do after connecting, per assistant. */
const hints = ref<Record<string, string>>({})

onMounted(() => {
  refreshClients()
})

const ICONS: Record<string, string> = {
  'claude-desktop': 'i-lucide-message-circle',
  'claude-code': 'i-lucide-square-terminal',
  'chatgpt': 'i-lucide-message-square-text',
  'antigravity': 'i-lucide-rocket',
  'cursor': 'i-lucide-mouse-pointer-2',
  'vscode': 'i-lucide-code-xml',
  'lm-studio': 'i-lucide-hard-drive'
}

const found = computed(() => clients.value?.clients.filter(c => c.installed || c.registered) ?? [])
const missing = computed(() => clients.value?.clients.filter(c => !c.installed && !c.registered) ?? [])

function badge(c: AssistantClient) {
  if (c.error) return { label: 'Problem', color: 'error' as const }
  if (c.current) return { label: 'Verbunden', color: 'success' as const }
  if (c.other) return { label: 'Anderer Server', color: 'warning' as const }
  if (c.registered) return { label: 'Verbindung erneuern', color: 'warning' as const }
  return { label: 'Nicht verbunden', color: 'neutral' as const }
}

async function change(c: AssistantClient, action: 'add' | 'remove') {
  busy.value = c.id
  try {
    const res = await companion<{ status: ClientsStatus }>('clients', { client: c.id, action })
    clients.value = res.status
    hints.value = { ...hints.value, [c.id]: action === 'add' ? c.hint : '' }
    toast.add({ title: action === 'add' ? `${c.name} ist verbunden` : `${c.name} ist getrennt`, color: 'success', icon: 'i-lucide-circle-check' })
  } catch (err) {
    toast.add({ title: 'Das hat nicht geklappt', description: errorText(err), color: 'error', icon: 'i-lucide-circle-alert' })
  } finally {
    busy.value = ''
  }
}

const json = computed(() => clients.value
  ? JSON.stringify({ mcpServers: { 'worksheet-assistant': { command: clients.value.stdio_command[0], args: clients.value.stdio_command.slice(1) } } }, null, 2)
  : '')
const EXAMPLE = 'Erstelle in meinem geöffneten Dokument ein Arbeitsblatt zu den Bundesländern mit Lückentext, Zuordnung und Lösung.'
</script>

<template>
  <AppPage title="KI verbinden">
    <p class="text-muted">
      Deine KI schreibt direkt in das Dokument, das du gerade offen hast: Arbeitsblätter erstellen, Aufgaben
      einfügen, Noten setzen. Du nutzt dafür das KI-Programm, das du schon hast – ein API-Schlüssel ist nicht nötig.
    </p>

    <div v-if="clientsLoading && !clients" class="flex items-center gap-3 py-6 text-muted">
      <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
      <span>Suche nach KI-Programmen auf diesem Computer …</span>
    </div>

    <template v-if="clients">
      <ul v-if="found.length" class="divide-y divide-default rounded-lg border border-default">
        <li v-for="c in found" :key="c.id" class="space-y-2 p-4">
          <div class="flex items-center gap-3">
            <UIcon :name="ICONS[c.id] ?? 'i-lucide-bot'" class="size-5 shrink-0 text-muted" />
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">{{ c.name }}</p>
            </div>
            <UBadge :color="badge(c).color" variant="subtle" :label="badge(c).label" />
            <UButton
              v-if="!c.current"
              icon="i-lucide-plug"
              :loading="busy === c.id"
              :disabled="info?.temporary || !!busy"
              @click="change(c, 'add')"
            >
              {{ c.other ? 'Ersetzen' : c.registered ? 'Erneuern' : 'Verbinden' }}
            </UButton>
            <UButton v-else color="neutral" variant="ghost" :loading="busy === c.id" :disabled="!!busy" @click="change(c, 'remove')">
              Trennen
            </UButton>
          </div>
          <p v-if="c.error" class="selectable text-sm text-error">{{ c.error }}</p>
          <p v-else-if="c.other" class="text-sm text-muted">
            Unter dem Namen „worksheet-assistant“ ist hier schon ein anderer Server eingetragen, zum Beispiel der deiner Schule:
            <span class="selectable break-all">{{ c.other }}</span>. „Ersetzen“ verbindet stattdessen diese App.
          </p>
          <p v-else-if="hints[c.id]" class="flex items-center gap-2 text-sm text-info">
            <UIcon name="i-lucide-rotate-cw" class="size-4 shrink-0" />{{ hints[c.id] }}
          </p>
        </li>
      </ul>
      <UAlert
        v-else
        color="neutral"
        variant="subtle"
        icon="i-lucide-search-x"
        title="Kein KI-Programm gefunden"
        description="Installiere zum Beispiel Claude (claude.ai/download) oder ChatGPT (chatgpt.com/download), starte es einmal und komm dann hierher zurück."
      />
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <p v-if="missing.length" class="min-w-0 flex-1">Nicht gefunden: {{ missing.map(c => c.name).join(', ') }}</p>
        <UButton size="sm" color="neutral" variant="outline" icon="i-lucide-refresh-cw" :loading="clientsLoading" @click="refreshClients">Neu suchen</UButton>
      </div>

      <section v-if="assistantReady" class="space-y-3">
        <h2 class="font-semibold text-highlighted">So geht es weiter</h2>
        <ol class="list-decimal space-y-1 ps-5 text-muted">
          <li>Ein Dokument öffnen und dort den <b class="text-default">Arbeitsblatt-Assistenten</b> anklicken: in Euro-Office unter Plugins, in Word unter Start.</li>
          <li>In deinem KI-Programm schreiben, was du brauchst – zum Beispiel:</li>
        </ol>
        <CopyField :value="EXAMPLE" prose />
      </section>

      <UCollapsible class="space-y-3">
        <UButton color="neutral" variant="link" class="px-0" trailing-icon="i-lucide-chevron-down">Ein anderes KI-Programm verbinden</UButton>
        <template #content>
          <div class="space-y-3">
            <p class="text-sm text-muted">Jedes Programm, das MCP-Server unterstützt, funktioniert. Adresse (Streamable HTTP, ohne Anmeldung, nur auf diesem Computer erreichbar):</p>
            <CopyField :value="clients.mcp_url" />
            <p class="text-sm text-muted">Oder als Programm, das die KI selbst startet:</p>
            <CopyField :value="json" multiline />
          </div>
        </template>
      </UCollapsible>
    </template>
  </AppPage>
</template>
