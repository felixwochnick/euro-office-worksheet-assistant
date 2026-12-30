import type { SiteContent } from './types'

const de: SiteContent = {
  name: 'Arbeitsblatt-Assistent',
  meta: {
    title: 'Arbeitsblatt-Assistent: Arbeitsblätter mit KI, direkt in deinem Dokument',
    description:
      'Der Arbeitsblatt-Assistent verbindet deine KI mit Euro-Office, Nextcloud und Microsoft Word. Aufgaben, Lückentexte, Rätsel, Bilder, Diagramme und Noten stehen dann fertig gestaltet in deinem Dokument. Mit Beispielen zum Herunterladen.'
  },
  nav: { examples: 'Beispiele', how: 'So geht’s', programs: 'Programme', download: 'Herunterladen', faq: 'Fragen', server: 'Für Schulen', language: 'Sprache' },
  hero: {
    title: 'Arbeitsblätter mit KI, direkt in deinem Dokument',
    before: 'Mach mir ein Arbeitsblatt über',
    between: 'für die',
    after: '.',
    bank: 'Wortspeicher',
    bankHint: 'Wähle ein Thema und sieh dir das Arbeitsblatt dazu an.',
    text: 'So eine Bitte genügt. Der Assistent verbindet deine KI mit Euro-Office, Nextcloud oder Word, und das Arbeitsblatt steht fertig gestaltet in deinem Dokument. Du änderst, was du möchtest, und druckst es aus.',
    download: 'App herunterladen',
    more: 'Alle Beispiele ansehen'
  },
  connection: {
    title: 'Die Verbindung zwischen KI und Office',
    text: 'Der Arbeitsblatt-Assistent ist selbst keine KI und kein Office-Programm. Beides bringst du mit, er stellt die Verbindung her.',
    ai: { title: 'Deine KI', names: 'Claude, ChatGPT und andere', text: 'Du schreibst ihr, was du brauchst. Sie denkt sich die Aufgaben aus.' },
    reply: 'Fertig. Das Arbeitsblatt steht in deinem Dokument.',
    assistant: 'Lässt die KI dein Dokument lesen und setzt ihre Aufgaben fertig gestaltet hinein.',
    office: { title: 'Dein Office-Programm', names: 'Euro-Office, Nextcloud Office oder Microsoft Word', text: 'Hier steht das Arbeitsblatt. Du änderst und druckst es wie jedes andere Dokument.' }
  },
  examples: {
    title: 'Neun Arbeitsblätter zum Ansehen und Mitnehmen',
    text: 'Eine KI hat sie mit dem Assistenten in Euro-Office geschrieben. Du bekommst genau die Datei, die du hier siehst, und kannst sie in Word oder Euro-Office weiter bearbeiten. Darunter steht jeweils eine Bitte, mit der du ein solches Blatt bekommst.',
    pageAlt: 'Arbeitsblatt „{title}“, Seite {page}',
    view: 'Ansehen',
    word: 'Word-Datei',
    pdf: 'PDF',
    request: 'So könnte deine Bitte lauten',
    pages: 'Seiten',
    items: {
      'hedgehog': {
        title: 'Der Igel im Herbst', subject: 'Sachunterricht', topic: 'den Igel im Herbst', grade: '3. Klasse',
        request: 'Ein Arbeitsblatt für den Sachunterricht in der 3. Klasse über den Igel im Herbst: ein kurzer Lückentext mit Bild, vier Aussagen zum Ankreuzen, ein Merkkasten zum Winterschlaf und Platz für zwei eigene Sätze. Am Ende sollen die Kinder einschätzen, was sie können.'
      },
      'solids': {
        title: 'Geometrische Körper', subject: 'Mathematik', topic: 'geometrische Körper', grade: '4. Klasse',
        request: 'Geometrische Körper für die 4. Klasse: Zuerst sechs Körper benennen, dann Flächen, Kanten und Ecken in eine Tabelle eintragen. Zum Schluss eine Stadt aus Körpern zum Ausmalen.'
      },
      'fable': {
        title: 'Der Fuchs und die Trauben', subject: 'Deutsch', topic: 'die Fabel vom Fuchs', grade: '6. Klasse',
        request: 'Schreib die Fabel vom Fuchs und den Trauben neu für die 6. Klasse, mit Zeilennummern. Dazu drei Fragen zum Ankreuzen, eine Erklärung, was eine Fabel ist, und zwei Schreibaufgaben mit Linien.'
      },
      'water-cycle': {
        title: 'Der Wasserkreislauf', subject: 'Erdkunde', topic: 'den Wasserkreislauf', grade: '5. Klasse',
        request: 'Erstelle ein Arbeitsblatt zum Wasserkreislauf für die 5. Klasse: Lückentext, Begriffe zuordnen, ein Merkkasten und eine Frage zum Erklären. Bitte mit Lösungsblatt.'
      },
      'negative-numbers': {
        title: 'Negative Zahlen', subject: 'Mathematik', topic: 'negative Zahlen', grade: '6. Klasse',
        request: 'Negative Zahlen für die 6. Klasse: eine Zahlengerade mit Lücken, ein Temperaturdiagramm von einem Wintertag mit Fragen, Zahlen vergleichen und Punkte im Koordinatensystem ablesen.'
      },
      'school-day': {
        title: 'My school day', subject: 'Englisch', topic: 'einen Schultag auf Englisch', grade: '5. Klasse',
        request: 'Englisch in der 5. Klasse: ein Blatt zum Schultag im simple present. Lückentext mit den Verben, die Regel mit dem s, Fragen und Antworten verbinden, danach ein kurzes Interview. Mit Lösungen.'
      },
      'ohms-law': {
        title: 'Das ohmsche Gesetz', subject: 'Physik', topic: 'das ohmsche Gesetz', grade: '8. Klasse',
        request: 'Ein Auswertungsblatt zum ohmschen Gesetz für die 8. Klasse in Schwarz-Weiß: Messwerte in einer Tabelle, ein leeres Koordinatensystem, die Formel und eine Rechenaufgabe mit Karopapier.'
      },
      'class-diagram': {
        title: 'Klassen und Vererbung', subject: 'Informatik', topic: 'Klassendiagramme', grade: '11. Klasse',
        request: 'Informatik in der 11. Klasse: ein Klassendiagramm zu einer Bibliothek mit Lücken zum Ausfüllen und einer fehlenden Vererbung. Dazu eine Verständnisfrage und Platz für Java-Code. Bitte mit Lösung.'
      },
      'ode-to-joy': {
        title: 'Freude, schöner Götterfunken', subject: 'Musik', topic: 'die Ode an die Freude', grade: '5. Klasse',
        request: 'Musik in der 5. Klasse: „Freude, schöner Götterfunken“ mit Noten und Text zum Singen, eine Übung zu Notennamen, vier Aussagen zum Ankreuzen und leere Notenzeilen für eine eigene Melodie.'
      }
    }
  },
  how: {
    title: 'In drei Schritten zum ersten Blatt',
    need: 'Du brauchst Euro-Office, Nextcloud Office oder Microsoft Word auf deinem Computer. Öffne das Programm einmal, bevor du anfängst. Du hast noch keines davon?',
    get: 'Nextcloud Office kostenlos herunterladen',
    steps: [
      { title: 'App installieren', text: 'Lade die App für deinen Computer und öffne sie. In Euro-Office und Nextcloud Office fügt sie den Assistenten selbst ein, für Word klickst du einmal auf **Einrichten**.' },
      { title: 'KI verbinden', text: 'Klicke in der App neben deinem KI-Programm auf **Verbinden**. Ein besonderer Schlüssel oder ein Vertrag mit uns ist nicht nötig.' },
      { title: 'Schreiben lassen', text: 'Öffne ein Dokument und darin den Assistenten, in Euro-Office unter **Plugins**, in Word unter **Start**. Dann schreibst du deiner KI, was du brauchst. Das Arbeitsblatt entsteht vor deinen Augen, und mit Strg+Z nimmst du alles zurück.' }
    ],
    alts: [
      'Die App Arbeitsblatt-Assistent, Seite „Übersicht“: Office-Programm und KI sind verbunden',
      'Die App, Seite „KI verbinden“: eine Liste von KI-Programmen mit dem Knopf „Verbinden“',
      'Euro-Office mit einem Arbeitsblatt über den Wasserkreislauf, daneben der Assistent'
    ]
  },
  programs: {
    title: 'Es funktioniert dort, wo du schreibst',
    text: 'Eines dieser Programme genügt.',
    head: ['Dein Programm', 'Was du dafür brauchst', 'So sprichst du mit der KI'],
    rows: [
      ['Euro-Office oder Nextcloud Office auf dem Computer', 'Die App für Windows, macOS oder Linux.', 'In deinem KI-Programm.'],
      ['Microsoft Word', 'Die App für Windows oder macOS und Word 2021 oder neuer, auch aus Microsoft 365.', 'In deinem KI-Programm.'],
      ['Nextcloud im Browser', 'Nichts installieren: Deine Schule richtet den Assistenten einmal ein, du meldest dich mit deinem Nextcloud-Konto an.', 'Im Chat neben dem Dokument oder in deinem KI-Programm.']
    ],
    ai: 'Mit einem Klick verbunden, als Programm auf deinem Computer:',
    aiOther: 'Andere KI-Programme, die sich mit Werkzeugen verbinden lassen (MCP), bekommen eine Adresse zum Kopieren.'
  },
  kit: {
    title: 'Was alles auf ein Blatt passt',
    text: 'Über 40 Bausteine, die die KI passend zu deiner Bitte zusammenstellt. Texte, Tabellen und Formeln änderst du direkt im Dokument, Bilder, Diagramme und Noten über den Assistenten.',
    groups: {
      tasks: {
        label: 'Aufgaben und Rätsel',
        text: 'Lückentexte mit Wortspeicher, Ankreuzen, richtig oder falsch, Zuordnen, Lesetexte mit Zeilennummern, Schreiblinien, Merkkästen, Tippkarten und Notenschlüssel. Kreuzworträtsel und Suchsel werden berechnet und gehen deshalb immer auf.',
        alt: 'Aufgaben auf einem Arbeitsblatt: ein Kreuzworträtsel mit Hinweisen und ein Suchsel mit Wortliste'
      },
      graphics: {
        label: 'Rechnen und Zeichnen',
        text: 'Zahlengerade, Koordinatensystem, Säulen-, Linien- und Kreisdiagramme, Mindmaps, Karopapier und echte Formeln. Achsen und Werte stimmen, weil sie aus den Zahlen gezeichnet werden.',
        alt: 'Mathe-Aufgaben: Zahlengerade mit Lücken, Säulendiagramm, Koordinatensystem mit Dreieck und eine Formel'
      },
      solids: {
        label: 'Geometrische Körper',
        text: 'Würfel, Quader, Kugeln, Zylinder, Kegel, Pyramiden und Prismen, einzeln oder als ganze Stadt. Als Ausmalbild, in Farbe oder als Schrägbild mit gestrichelten Kanten.',
        alt: 'Eine Stadt aus geometrischen Körpern, oben in Farbe und darunter als Ausmalbild'
      },
      pictures: {
        label: 'Bilder',
        text: 'Einfache Zeichnungen für Grundschule und Förderschule, freie Fotos und Bilder aus deinem eigenen Ordner. Wer das Bild gemacht hat, steht automatisch darunter.',
        alt: 'Arbeitsblatt „Tiere im Wald“ mit Bildern von sechs Tieren und den Tiernamen in farbigen Silben'
      },
      diagrams: {
        label: 'Informatik',
        text: 'Klassen-, Sequenz-, Zustands- und Aktivitätsdiagramme, Automaten, Struktogramme, Programmablaufpläne und ER-Diagramme. Jedes auch zum Ausfüllen und mit Lösung.',
        alt: 'Klassendiagramm zu Bankkonten mit Lücken zum Ausfüllen, darunter ein Struktogramm'
      },
      music: {
        label: 'Noten',
        text: 'Melodien mit Liedtext, leere Notenzeilen und deutsche Notennamen wie h und fis. Noten setzt du auch ganz ohne KI, mit Vorlagen und Vorschau.',
        alt: 'Der Kanon „Bruder Jakob“ in vier Notenzeilen mit Liedtext, darunter eine leere Notenzeile'
      }
    }
  },
  designs: {
    title: 'Ein Blatt, drei Gestaltungen',
    text: 'Schriften, Farben und Abstände passen immer zusammen, auch wenn du später Aufgaben ergänzt.',
    themes: [
      { title: 'Klassisch', text: 'Schwarz-weiß und sparsam mit Toner, für Kopien und Tests.' },
      { title: 'Modern', text: 'Klare Schrift mit blauem Akzent, für die weiterführende Schule.' },
      { title: 'Grundschule', text: 'Große Schrift, viel Abstand und freundliche Farben.' }
    ],
    alt: 'Das Arbeitsblatt „Der Igel im Herbst“ in der Gestaltung „{theme}“'
  },
  data: {
    title: 'Was mit deinen Texten passiert',
    items: [
      { title: 'Der Assistent läuft auf deinem Computer', text: 'Er braucht kein Konto und schickt uns nichts. Ins Internet geht er nur, um nach neuen Versionen zu sehen und wenn die KI Bilder sucht. In Word lädt er außerdem einen Baustein von Microsoft. In Nextcloud im Browser läuft er stattdessen auf dem Server deiner Schule.' },
      { title: 'Deine KI liest das geöffnete Dokument', text: 'Nur so kann sie es bearbeiten. Es gelten die Regeln deines KI-Anbieters. Namen und Noten deiner Klasse gehören deshalb nicht in das Dokument.' },
      { title: 'Es geht auch ganz ohne Internet-KI', text: 'Mit einem KI-Modell auf dem eigenen Computer, zum Beispiel in LM Studio, bleiben deine Texte auf dem Gerät. Nur die Suchwörter für Bilder gehen ins Internet, und das kannst du in der App abschalten.' }
    ]
  },
  download: {
    title: 'App herunterladen',
    text: 'Kostenlos und quelloffen. Version {version}.',
    appleChip: 'Apple-Chip',
    intel: 'Intel-Prozessor',
    windowsHint: 'Windows warnt beim ersten Start, weil die App noch keine Signatur hat. Klicke auf **Weitere Informationen** und dann auf **Trotzdem ausführen**.',
    macHint: 'Die meisten Macs ab Ende 2020 haben einen Apple-Chip. Im Apple-Menü unter **Über diesen Mac** kannst du nachsehen.',
    linuxHint: 'Das AppImage musst du vor dem ersten Start ausführbar machen.',
    arm: 'Für ARM-Prozessoren:',
    notes: [
      'Im Programmmenü heißt die App **Worksheet Assistant**.',
      'Neue Versionen meldet die App selbst und installiert sie auf Knopfdruck. Nur die Pakete für Debian und Ubuntu lädst du neu herunter.'
    ],
    server: 'Du möchtest den Assistenten für eine ganze Schule in Nextcloud einrichten? Hier steht, wie das geht.'
  },
  faq: {
    title: 'Häufige Fragen',
    items: [
      {
        label: 'Was kostet das?',
        content: 'Der Assistent ist kostenlos. Das KI-Programm bringst du selbst mit. Ob sich dort in deinem Tarif Werkzeuge verbinden lassen, legt der Anbieter fest.'
      },
      {
        label: 'Kann ich ein fertiges Blatt noch ändern?',
        content: 'Ja, wie jedes andere Dokument. Oder du sagst der KI, was anders werden soll: „Formuliere Aufgabe 1 für die 3. Klasse“ oder „Mach aus Aufgabe 2 einen Lückentext“. Sie ändert dann nur diese Stelle. Auch Diagramme, Körper und Notenzeilen lassen sich so später noch anpassen.'
      },
      {
        label: 'Bekomme ich auch ein Lösungsblatt?',
        content: 'Ja, wenn du darum bittest. Die Lösung steht dann auf einer eigenen Seite im selben Aufbau, bei Lückentexten, Rätseln, Ankreuzaufgaben und Diagrammen.'
      },
      {
        label: 'Darf ich die Bilder verwenden?',
        content: 'Die Zeichnungen von ARASAAC sind für nicht kommerzielle Zwecke frei, also auch für den Unterricht. Fotos von Wikimedia Commons haben freie Lizenzen. Name und Lizenz stehen automatisch unter dem Bild. Für Bilder aus deinem eigenen Ordner bist du selbst verantwortlich.'
      },
      {
        label: 'Der Knopf in Word ist verschwunden. Was nun?',
        content: 'Manche Versionen von Word zeigen ihn nach einem Neustart nicht mehr an. Unter **Start** und dann **Add-Ins** findest du den Arbeitsblatt-Assistenten wieder. Die App muss dabei laufen.'
      },
      {
        label: 'Womit ist das getestet?',
        content: 'Im echten Euro-Office, auf einem Computer mit Linux und im Browser mit Nextcloud. Die App wird außerdem für Windows und macOS automatisch gebaut und geprüft. Microsoft Word ist neu dabei und bisher nur in einer Nachbildung geprüft. Wenn dort etwas nicht stimmt, melde es bitte auf GitHub.'
      },
      {
        label: 'Wer steckt dahinter?',
        content: 'Ein quelloffenes Projekt unter der MIT-Lizenz. Den Quelltext findest du auf GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Arbeitsblatt-Assistent für Schulen: Einrichtung in Nextcloud',
      description: 'So richtest du den Arbeitsblatt-Assistenten für eine ganze Schule in Nextcloud ein: ein kleiner Server, ein Befehl für das Plugin, Anmeldung mit dem Nextcloud-Konto.'
    },
    title: 'Für die ganze Schule in Nextcloud',
    text: 'Diese Seite ist für alle, die Nextcloud verwalten. Ist alles eingerichtet, öffnen Lehrkräfte ein Dokument im Browser, klicken auf **Mit Nextcloud anmelden** und legen los.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Du brauchst eine Nextcloud mit Euro-Office, einen Namen für den Server (zum Beispiel `worksheets.example.org`) und, wenn es den Chat im Dokument geben soll, einen Schlüssel eines KI-Anbieters.',
      steps: [
        { title: 'Server starten', text: 'Er bewahrt den KI-Schlüssel auf, sucht Bilder und verbindet KI-Programme mit den Dokumenten. Mit `AUTH_MODE=nextcloud` melden sich alle mit ihrem Nextcloud-Konto an. Mach ihn über HTTPS erreichbar, auch für WebSockets. Soll es keinen Chat geben, trage `LLM_PROVIDER=none` ein, sonst startet er ohne Schlüssel nicht.', codeLabel: 'Auf dem Server' },
        { title: 'Plugin installieren', text: 'Das Skript kopiert das Plugin in den Euro-Office-Container. Mit `--watch` spielt es das Plugin nach jedem Update von Nextcloud AIO wieder ein. Mit `--server` ist die Adresse schon eingetragen, dann muss sie niemand kennen.', codeLabel: 'Auf dem AIO-Server' },
        { title: 'Ausprobieren', text: 'Öffne ein Dokument, dann **Plugins**, **Arbeitsblatt-Assistent** und **Mit Nextcloud anmelden**. Eigene Bilder legen Lehrkräfte in den Ordner `Arbeitsblatt-Bilder` in ihrer Nextcloud.' }
      ]
    },
    own: {
      title: 'Eigener Document Server',
      text: 'Ohne Nextcloud AIO startest du Euro-Office und den Server zusammen. Das geht auch ganz ohne Nextcloud, dann mit einem gemeinsamen Zugangscode.',
      steps: [
        { title: 'Plugin bauen', text: 'Dabei wird die Adresse deines Servers ins Plugin eingetragen. Für eine neue Version wiederholst du diesen Schritt.', codeLabel: 'Terminal' },
        { title: 'Euro-Office und Server starten', text: 'Der Ordner `deploy/` bringt beides mit. Mach beide Adressen über HTTPS erreichbar, auch für WebSockets. Den Document Server trägst du danach in Nextcloud als externen Server ein, mit demselben `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Anmelden', text: 'Mit Nextcloud wie oben. Ohne Nextcloud fragt das Plugin einmal nach dem Zugangscode, den du als `PROXY_TOKEN` festgelegt hast (mindestens 16 Zeichen).' }
      ]
    },
    assistants: {
      title: 'Eigene KI statt Chat',
      text: 'Lehrkräfte können ihr KI-Programm mit den Dokumenten in Nextcloud verbinden. Die Anleitung dazu steht im Dokument unter **Eigene KI**.',
      steps: [
        { title: 'Einmal freischalten', text: 'Lege in den Verwaltungseinstellungen von Nextcloud unter **Sicherheit** einen OAuth-2.0-Client mit der Weiterleitungsadresse `https://worksheets.example.org/oauth/callback` an. Trage seine ID und sein Geheimnis als `NEXTCLOUD_OAUTH_CLIENT_ID` und `NEXTCLOUD_OAUTH_CLIENT_SECRET` in die `.env` ein und führe den letzten Befehl zum Starten des Servers noch einmal aus.' },
        { title: 'Claude, ChatGPT und Le Chat', text: 'Dort die angezeigte Adresse als eigenen Connector eintragen und mit dem Nextcloud-Konto anmelden. Jede Person erreicht nur ihre eigenen geöffneten Dokumente.' },
        { title: 'Claude Code und andere Programme mit MCP', text: 'Dieselbe Adresse, angemeldet mit dem Nextcloud-Konto. Ohne die Freischaltung geht es mit einem App-Passwort, siehe README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Fragen zur Einrichtung',
      items: [
        {
          label: 'Welche KI kann der Chat im Dokument nutzen?',
          content: 'Mistral als Anbieter in der EU (voreingestellt), OpenAI, Anthropic, jede OpenAI-kompatible Schnittstelle oder ein eigenes Modell mit Ollama. Oder gar keine (`LLM_PROVIDER=none`): Dann arbeiten Lehrkräfte mit ihrem eigenen KI-Programm.'
        },
        {
          label: 'Welche Daten gehen an die KI?',
          content: 'Mit jeder Bitte im Chat der Verlauf des Gesprächs und die Gliederung des Dokuments mit seinen Texten. Der Server speichert weder Gespräche noch Dokumente. Wer nichts nach außen geben will, nutzt ein eigenes Modell.'
        },
        {
          label: 'Wie entzieht man einem Programm den Zugriff?',
          content: 'In Nextcloud unter **Einstellungen**, **Sicherheit**, **Geräte & Sitzungen**. Außerdem lässt sich der Zugriff für KI-Programme im Dokument jederzeit ausschalten.'
        },
        {
          label: 'Was braucht der Server?',
          content: 'Wenig: Er läuft als Docker-Container mit etwa 30 MB Arbeitsspeicher.'
        },
        {
          label: 'Ist die Verbindung mit gehosteten KI-Programmen getestet?',
          content: 'Die Anmeldung und alle Werkzeuge werden automatisch geprüft. Claude, ChatGPT und Le Chat im Browser wurden noch nicht mit einer öffentlich erreichbaren Installation getestet.'
        }
      ]
    },
    readme: 'Alle Einstellungen in der README'
  },
  footer: {
    license: 'Arbeitsblatt-Assistent, MIT-Lizenz.',
    uses: 'Enthält abcjs, dagre und qrcode-generator (MIT) und das ONLYOFFICE-Plugin-SDK (AGPL-3.0).',
    pictures: 'Zeichnungen: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Quelltext auf GitHub',
    releases: 'Alle Versionen',
    changes: 'Was ist neu?',
    imprint: 'Impressum',
    privacy: 'Datenschutz',
    copy: 'Kopieren',
    copied: 'Kopiert'
  }
}

export default de
