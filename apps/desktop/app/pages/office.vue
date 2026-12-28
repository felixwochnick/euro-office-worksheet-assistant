<script setup lang="ts">
/** The office programs: the plugin in Euro-Office / Nextcloud Office, the add-in in Microsoft Word. */
const { state, word, info, refresh, refreshWord, appDetected } = useAssistant()
const toast = useToast()
const busy = ref<'' | 'plugin' | 'word'>('')
const wordError = ref('')

onMounted(refreshWord)

function appStatus(a: NonNullable<typeof state.value>['apps'][number]) {
  if (!a.detected) return { label: 'Nicht gefunden', color: 'neutral' as const }
  if (!a.installed) return { label: 'Plugin fehlt', color: 'warning' as const }
  if (a.version !== state.value?.plugin_version || !a.configured) return { label: `Update auf ${state.value?.plugin_version}`, color: 'warning' as const }
  return { label: 'Eingerichtet', color: 'success' as const }
}

const wordStatus = computed(() => {
  if (word.value?.state === 'ready') return { label: 'Eingerichtet', color: 'success' as const }
  if (word.value?.state === 'repair') return { label: 'Funktioniert gerade nicht', color: 'warning' as const }
  return word.value?.installed ? { label: 'Nicht eingerichtet', color: 'warning' as const } : { label: 'Nicht gefunden', color: 'neutral' as const }
})
const pluginMissing = computed(() => !state.value?.apps.some(a => appStatus(a).color === 'success'))
const mac = computed(() => info.value?.platform === 'macos')
const wordMessage = computed(() => wordError.value || word.value?.message || '')

async function install() {
  busy.value = 'plugin'
  try {
    const result = await companion<{ installed: Array<{ app: string }> }>('install', { force: !appDetected.value })
    await refresh()
    if (result.installed.length) {
      toast.add({ title: 'Eingerichtet', description: 'Öffne ein neues Dokument in Euro-Office oder starte das Programm neu.', color: 'success', icon: 'i-lucide-circle-check' })
    } else {
      toast.add({ title: 'Kein Euro-Office gefunden', color: 'warning', icon: 'i-lucide-triangle-alert' })
    }
  } catch (err) {
    toast.add({ title: 'Einrichten fehlgeschlagen', description: errorText(err), color: 'error', icon: 'i-lucide-circle-alert' })
  } finally {
    busy.value = ''
  }
}

async function setUpWord(action: 'add' | 'remove') {
  busy.value = 'word'
  wordError.value = ''
  try {
    const result = await companion<{ status: typeof word.value }>('word', { action })
    word.value = result.status
    toast.add(action === 'add'
      ? { title: 'Word ist eingerichtet', description: 'Starte Word neu, wenn es gerade offen ist.', color: 'success', icon: 'i-lucide-circle-check' }
      : { title: 'Aus Word entfernt', color: 'neutral', icon: 'i-lucide-check' })
  } catch (err) {
    wordError.value = errorText(err)
    await refreshWord()
  } finally {
    busy.value = ''
  }
}

async function openFolder(path: string) {
  try {
    await call('open_folder', { path })
  } catch (err) {
    toast.add({ title: 'Der Ordner lässt sich nicht öffnen', description: errorText(err), color: 'error', icon: 'i-lucide-circle-alert' })
  }
}
const parent = (file: string) => file.replace(/[\\/][^\\/]*$/, '')
</script>

<template>
  <AppPage title="Office-Programme">
    <p class="text-muted">
      Hier kommt der Arbeitsblatt-Assistent in dein Office-Programm. Eines davon genügt.
    </p>

    <section class="space-y-4 rounded-lg border border-default p-5" data-office="euro-office">
      <div v-for="a in state?.apps" :key="a.id" class="flex items-start gap-4">
        <UIcon name="i-lucide-file-text" class="mt-0.5 size-5 shrink-0 text-muted" />
        <div class="min-w-0 flex-1">
          <h2 class="font-semibold text-highlighted">{{ a.name }}</h2>
          <p class="text-sm text-muted">
            {{ a.detected ? 'Wird bei jedem Start dieser App aktuell gehalten.' : 'Installiere Euro-Office oder Nextcloud Office (Desktop) und starte es einmal.' }}
          </p>
          <p v-if="a.detected" class="selectable truncate text-xs text-dimmed" :title="a.plugin_dir">{{ a.plugin_dir }}</p>
        </div>
        <UBadge :color="appStatus(a).color" variant="subtle" :label="appStatus(a).label" />
      </div>
      <UButton
        icon="i-lucide-download"
        :loading="busy === 'plugin'"
        :disabled="!!busy"
        :color="pluginMissing && appDetected ? 'primary' : 'neutral'"
        :variant="pluginMissing && appDetected ? 'solid' : 'subtle'"
        @click="install"
      >
        {{ pluginMissing ? 'Einrichten' : 'Noch einmal einrichten' }}
      </UButton>
      <ol v-if="appDetected" class="list-decimal space-y-1 ps-5 text-sm text-muted">
        <li>Ein Dokument öffnen, nach dem Einrichten ein neues.</li>
        <li>Oben auf <b class="text-default">Plugins</b> und dann auf <b class="text-default">Arbeitsblatt-Assistent</b> klicken.</li>
      </ol>
    </section>

    <section v-if="word?.supported" class="space-y-4 rounded-lg border border-default p-5" data-office="word">
      <div class="flex items-start gap-4">
        <UIcon name="i-lucide-file-type" class="mt-0.5 size-5 shrink-0 text-muted" />
        <div class="min-w-0 flex-1">
          <h2 class="font-semibold text-highlighted">Microsoft Word</h2>
          <p class="text-sm text-muted">Word 2021 oder neuer, auch aus Microsoft 365, auf diesem Computer installiert.</p>
        </div>
        <UBadge :color="wordStatus.color" variant="subtle" :label="wordStatus.label" />
      </div>

      <UAlert
        v-if="wordMessage"
        :color="wordError ? 'error' : 'warning'"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :description="wordMessage"
      />
      <div v-if="word.problem === 'manifest' && word.manifest_file && word.manifest_folder" class="flex flex-wrap gap-2">
        <UButton color="neutral" variant="subtle" size="sm" icon="i-lucide-folder-open" @click="openFolder(parent(word.manifest_file))">Datei zeigen</UButton>
        <UButton color="neutral" variant="subtle" size="sm" icon="i-lucide-folder-open" @click="openFolder(word.manifest_folder)">Ordner von Word öffnen</UButton>
      </div>

      <p v-if="word.state !== 'ready' && word.problem !== 'port'" class="text-sm text-muted">
        {{ mac ? 'macOS fragt dabei nach deinem Passwort' : 'Windows fragt dabei, ob du ein Zertifikat installieren möchtest' }}:
        Word lädt den Assistenten von diesem Computer und verlangt dafür eine gesicherte Verbindung. Das Zertifikat gilt nur hier.
        {{ mac ? '' : 'Antworte bitte mit „Ja“.' }}
      </p>

      <template v-if="word.state === 'ready'">
        <ol class="list-decimal space-y-1 ps-5 text-sm text-muted">
          <li>Word starten und ein Dokument öffnen. Diese App muss dabei laufen.</li>
          <li>Unter <b class="text-default">Start</b> auf <b class="text-default">Arbeitsblatt-Assistent</b> klicken.</li>
        </ol>
        <p class="text-sm text-muted">
          Der Knopf fehlt? Manche Versionen von Word zeigen ihn nach einem Neustart nicht mehr. Dann
          <b class="text-default">Start → Add-Ins → Arbeitsblatt-Assistent</b> wählen.
        </p>
      </template>

      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="word.state !== 'ready'"
          :icon="word.problem === 'port' ? 'i-lucide-refresh-cw' : 'i-lucide-download'"
          :loading="busy === 'word'"
          :disabled="!!busy"
          @click="setUpWord('add')"
        >
          {{ word.problem === 'port' ? 'Noch einmal versuchen' : word.state === 'repair' ? 'Reparieren' : 'Einrichten' }}
        </UButton>
        <UButton
          v-if="word.state !== 'off'"
          color="neutral"
          variant="ghost"
          :disabled="!!busy"
          :loading="busy === 'word' && word.state === 'ready'"
          @click="setUpWord('remove')"
        >
          Aus Word entfernen
        </UButton>
      </div>
    </section>
  </AppPage>
</template>
