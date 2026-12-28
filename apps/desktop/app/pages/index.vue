<script setup lang="ts">
/**
 * Overview: the setup as a checklist on a ruled worksheet: the plugin and one AI assistant.
 */
const { clients, clientsLoading, pluginReady, appDetected, assistantReady, info } = useAssistant()

interface Step {
  done: boolean
  title: string
  text: string
  action: string
  to: string
}

const connected = computed(() => clients.value?.clients.filter(c => c.current).map(c => c.name) ?? [])

const steps = computed<Step[]>(() => [
  {
    done: pluginReady.value,
    title: 'Plugin in der Desktop-App',
    text: pluginReady.value
      ? 'Im Dokument unter Plugins → Arbeitsblatt-Assistent.'
      : appDetected.value
        ? 'Das Plugin fehlt oder ist veraltet.'
        : 'Installiere Euro-Office oder Nextcloud Office (Desktop) und starte es einmal.',
    action: pluginReady.value ? 'Details' : 'Plugin installieren',
    to: '/desktop-app'
  },
  {
    done: assistantReady.value,
    title: 'KI verbinden',
    text: assistantReady.value
      ? `${connected.value.join(', ')} ${connected.value.length === 1 ? 'kann' : 'können'} das geöffnete Dokument bearbeiten.`
      : clientsLoading.value && !clients.value
        ? 'Suche nach KI-Programmen …'
        : 'Claude, ChatGPT, Antigravity und andere bearbeiten dann das geöffnete Dokument.',
    action: assistantReady.value ? 'Details' : 'Verbinden',
    to: '/ki'
  }
])

const open = computed(() => steps.value.filter(s => !s.done).length)
const closeHint = computed(() => {
  if (info.value && !info.value.tray) {
    return 'Wenn du das Fenster schließt, wird es nur minimiert: Der Arbeitsblatt-Assistent läuft weiter, damit deine KI das Dokument erreicht. Beenden kannst du ihn unter Einstellungen.'
  }
  const where = info.value?.platform === 'macos' ? 'in der Menüleiste oben rechts' : 'im Infobereich der Taskleiste'
  return `Das Fenster kannst du schließen: Der Arbeitsblatt-Assistent läuft ${where} weiter, damit deine KI das Dokument erreicht. Beenden kannst du ihn dort oder unter Einstellungen.`
})
</script>

<template>
  <AppPage title="Übersicht">
    <div>
      <h1 class="text-2xl font-semibold text-highlighted">
        {{ open === 2 ? 'Zwei Schritte bis zum ersten Arbeitsblatt' : open ? 'Noch ein Schritt bis zum ersten Arbeitsblatt' : 'Alles bereit' }}
      </h1>
      <p class="mt-1 text-muted">
        {{ open ? 'Danach schreibt deine KI direkt in dein Dokument.' : 'Öffne ein Dokument in der Desktop-App, klicke auf Plugins → Arbeitsblatt-Assistent und sag deiner KI, was du brauchst.' }}
      </p>
    </div>

    <ol class="worksheet overflow-hidden rounded-lg border border-default">
      <li v-for="(step, i) in steps" :key="step.title" class="flex min-h-18 items-center gap-4 pe-4">
        <span class="flex w-13 shrink-0 justify-center self-stretch items-center">
          <UIcon
            :name="step.done ? 'i-lucide-circle-check' : 'i-lucide-circle'"
            class="size-6"
            :class="step.done ? 'text-success' : 'text-dimmed'"
          />
        </span>
        <div class="min-w-0 flex-1 py-3">
          <p class="font-medium text-highlighted">
            {{ i + 1 }}. {{ step.title }}
          </p>
          <p class="text-sm text-muted">{{ step.text }}</p>
        </div>
        <UButton
          :to="step.to"
          :color="step.done ? 'neutral' : 'primary'"
          :variant="step.done ? 'ghost' : 'solid'"
          size="sm"
        >
          {{ step.action }}
        </UButton>
      </li>
    </ol>

    <div class="flex gap-3 text-sm text-muted">
      <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0" />
      <p>{{ closeHint }}</p>
    </div>
  </AppPage>
</template>
