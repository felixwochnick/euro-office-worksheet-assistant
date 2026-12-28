import type { SiteContent } from './types'

const de: SiteContent = {
  name: 'Arbeitsblatt-Assistent',
  meta: {
    title: 'Arbeitsblatt-Assistent: Arbeitsblätter mit KI, direkt in deinem Dokument',
    description:
      'Sag deiner KI, was du brauchst. Der Arbeitsblatt-Assistent setzt Aufgaben, Lückentexte, Rätsel, Bilder, Diagramme und Noten fertig gestaltet in dein Dokument, in Euro-Office, Nextcloud und Microsoft Word. Mit Beispielen zum Herunterladen.'
  },
  nav: { examples: 'Beispiele', how: 'So geht’s', programs: 'Programme', download: 'Herunterladen', faq: 'Fragen', server: 'Für Schulen', language: 'Sprache' },
  hero: {
    title: 'Arbeitsblätter mit KI, direkt in deinem Dokument',
    before: 'Mach mir ein Arbeitsblatt über',
    between: 'für',
    after: '.',
    bank: 'Wortspeicher',
    bankHint: 'Wähle ein Thema und sieh dir das Arbeitsblatt dazu an.',
    text: 'So eine Bitte genügt. Deine KI schreibt das Arbeitsblatt in Euro-Office, Nextcloud oder Word, fertig gestaltet. Du änderst, was du möchtest, und druckst es aus.',
    download: 'App herunterladen',
    more: 'Alle Beispiele ansehen'
  },
  examples: {
    title: 'Neun Arbeitsblätter zum Ansehen und Mitnehmen',
    text: 'Eine KI hat sie mit dem Assistenten in Euro-Office geschrieben. Du bekommst genau die Datei, die du hier siehst, und kannst sie in Word oder Euro-Office weiter bearbeiten. Darunter steht jeweils eine Bitte, mit der du ein solches Blatt bekommst.',
    pageAlt: 'Arbeitsblatt „{title}“, Seite {page}',
    view: 'Ansehen',
    word: 'Word-Datei',
    pdf: 'PDF',
    request: 'Die Bitte an die KI',
    pages: 'Seiten',
    items: {
      'hedgehog': {
        title: 'Der Igel im Herbst', subject: 'Sachunterricht', topic: 'den Igel im Herbst', grade: 'Klasse 3',
        request: 'Ein Arbeitsblatt für den Sachunterricht in Klasse 3 über den Igel im Herbst: ein kurzer Lückentext mit Bild, vier Aussagen zum Ankreuzen, ein Merkkasten zum Winterschlaf und Platz für zwei eigene Sätze. Am Ende sollen die Kinder einschätzen, was sie können.'
      },
      'solids': {
        title: 'Geometrische Körper', subject: 'Mathematik', topic: 'geometrische Körper', grade: 'Klasse 4',
        request: 'Klasse 4, geometrische Körper: Zuerst sechs Körper benennen, dann Flächen, Kanten und Ecken in eine Tabelle eintragen. Zum Schluss eine Stadt aus Körpern zum Ausmalen.'
      },
      'fable': {
        title: 'Der Fuchs und die Trauben', subject: 'Deutsch', topic: 'die Fabel vom Fuchs', grade: 'Klasse 6',
        request: 'Schreib die Fabel vom Fuchs und den Trauben neu für Klasse 6, mit Zeilennummern. Dazu drei Fragen zum Ankreuzen, eine Erklärung, was eine Fabel ist, und zwei Schreibaufgaben mit Linien.'
      },
      'water-cycle': {
        title: 'Der Wasserkreislauf', subject: 'Erdkunde', topic: 'den Wasserkreislauf', grade: 'Klasse 5',
        request: 'Erstelle ein Arbeitsblatt zum Wasserkreislauf für Klasse 5: Lückentext, Begriffe zuordnen, ein Merkkasten und eine Frage zum Erklären. Bitte mit Lösungsblatt.'
      },
      'negative-numbers': {
        title: 'Negative Zahlen', subject: 'Mathematik', topic: 'negative Zahlen', grade: 'Klasse 6',
        request: 'Negative Zahlen für Klasse 6: eine Zahlengerade mit Lücken, ein Temperaturdiagramm von einem Wintertag mit Fragen, Zahlen vergleichen und Punkte im Koordinatensystem ablesen.'
      },
      'school-day': {
        title: 'My school day', subject: 'Englisch', topic: 'einen Schultag auf Englisch', grade: 'Klasse 5',
        request: 'Englisch, Klasse 5: ein Blatt zum Schultag im simple present. Lückentext mit den Verben, die Regel mit dem s, Fragen und Antworten verbinden, danach ein kurzes Interview. Mit Lösungen.'
      },
      'ohms-law': {
        title: 'Das ohmsche Gesetz', subject: 'Physik', topic: 'das ohmsche Gesetz', grade: 'Klasse 8',
        request: 'Ein Auswertungsblatt zum ohmschen Gesetz für Klasse 8 in Schwarz-Weiß: Messwerte in einer Tabelle, ein leeres Koordinatensystem, die Formel und eine Rechenaufgabe mit Karopapier.'
      },
      'class-diagram': {
        title: 'Klassen und Vererbung', subject: 'Informatik', topic: 'Klassendiagramme', grade: 'Klasse 11',
        request: 'Informatik, Klasse 11: ein Klassendiagramm zu einer Bibliothek mit Lücken zum Ausfüllen und einer fehlenden Vererbung. Dazu eine Verständnisfrage und Platz für Java-Code. Bitte mit Lösung.'
      },
      'ode-to-joy': {
        title: 'Freude, schöner Götterfunken', subject: 'Musik', topic: 'die Ode an die Freude', grade: 'Klasse 5',
        request: 'Musik in Klasse 5: „Freude, schöner Götterfunken“ mit Noten und Text zum Singen, eine Übung zu Notennamen, vier Aussagen zum Ankreuzen und leere Notenzeilen für eine eigene Melodie.'
      }
    }
  },
  how: {
    title: 'In drei Schritten zum ersten Blatt',
    steps: [
      { title: 'App installieren', text: 'Lade die App für deinen Computer und öffne sie. Sie richtet Euro-Office und Nextcloud Office selbst ein, für Word klickst du einmal auf **Einrichten**.' },
      { title: 'KI verbinden', text: 'Klicke in der App neben deinem KI-Programm auf **Verbinden**. Ein besonderer Schlüssel oder ein Vertrag mit uns ist nicht nötig.' },
      { title: 'Schreiben lassen', text: 'Öffne ein Dokument und den Assistenten darin. Dann schreibst du deiner KI, was du brauchst. Das Arbeitsblatt entsteht vor deinen Augen, und mit Strg+Z nimmst du alles zurück.' }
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
    ai: 'Mit einem Klick verbunden:',
    aiOther: 'Andere KI-Programme, die sich mit Werkzeugen verbinden lassen (MCP), bekommen eine Adresse zum Kopieren.'
  },
  kit: {
    title: 'Was alles auf ein Blatt passt',
    text: 'Über 40 Bausteine, die die KI passend zu deiner Bitte zusammenstellt. Alles bleibt im Dokument änderbar.',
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
      { title: 'Es geht auch ganz ohne Internet-KI', text: 'Mit einem KI-Modell auf dem eigenen Computer, zum Beispiel in LM Studio, verlässt kein Text das Gerät.' }
    ]
  },
  download: {
    title: 'App herunterladen',
    text: 'Kostenlos und quelloffen. Version {version}.',
    windows: 'Windows',
    macArm: 'Mac ab 2020 (Apple‑Chip)',
    macIntel: 'Mac mit Intel-Prozessor',
    linux: 'Linux (AppImage)',
    otherLinux: 'Weitere Pakete für Linux:',
    notes: [
      'Im Programmmenü heißt die App **Worksheet Assistant**.',
      'Windows warnt beim ersten Start, weil die App noch keine Signatur hat. Klicke auf **Weitere Informationen** und dann auf **Trotzdem ausführen**.',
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
        content: 'Ja, wie jedes andere Dokument. Oder du sagst der KI, was anders werden soll: „Formuliere Aufgabe 1 für Klasse 3“ oder „Mach aus Aufgabe 2 einen Lückentext“. Sie ändert dann nur diese Stelle. Auch Diagramme, Körper und Notenzeilen lassen sich so später noch anpassen.'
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
        { title: 'Server starten', text: 'Er bewahrt den KI-Schlüssel auf, sucht Bilder und verbindet KI-Programme mit den Dokumenten. Mit `AUTH_MODE=nextcloud` melden sich alle mit ihrem Nextcloud-Konto an. Mach ihn über HTTPS erreichbar.', codeLabel: 'Auf dem Server' },
        { title: 'Plugin installieren', text: 'Das Skript kopiert das Plugin in den Euro-Office-Container. Mit `--watch` spielt es das Plugin nach jedem Update von Nextcloud AIO wieder ein. Mit `--server` ist die Adresse schon eingetragen, dann muss sie niemand kennen.', codeLabel: 'Auf dem AIO-Server' },
        { title: 'Ausprobieren', text: 'Öffne ein Dokument, dann **Plugins**, **Arbeitsblatt-Assistent** und **Mit Nextcloud anmelden**. Eigene Bilder legen Lehrkräfte in den Ordner `Arbeitsblatt-Bilder` in ihrer Nextcloud.' }
      ]
    },
    own: {
      title: 'Eigener Document Server',
      text: 'Ohne Nextcloud AIO startest du Euro-Office und den Server zusammen. Das geht auch ganz ohne Nextcloud, dann mit einem gemeinsamen Zugangscode.',
      steps: [
        { title: 'Plugin bauen', text: 'Lade das Archiv der aktuellen Version oder baue das Plugin selbst.', codeLabel: 'Terminal' },
        { title: 'Euro-Office und Server starten', text: 'Der Ordner `deploy/` bringt beides mit. Den Document Server trägst du danach in Nextcloud als externen Server ein.', codeLabel: 'Terminal' },
        { title: 'Anmelden', text: 'Mit Nextcloud wie oben. Ohne Nextcloud fragt das Plugin einmal nach dem Zugangscode, den du als `PROXY_TOKEN` festgelegt hast.' }
      ]
    },
    assistants: {
      title: 'Eigene KI statt Chat',
      text: 'Lehrkräfte können ihr KI-Programm mit den Dokumenten in Nextcloud verbinden. Die Anleitung dazu steht im Dokument unter **Eigene KI**.',
      steps: [
        { title: 'Claude, ChatGPT und Le Chat', text: 'Dort die angezeigte Adresse als eigenen Connector eintragen und mit dem Nextcloud-Konto anmelden. Jede Person erreicht nur ihre eigenen geöffneten Dokumente.' },
        { title: 'Claude Code und andere Programme mit MCP', text: 'Dieselbe Adresse, angemeldet mit dem Nextcloud-Konto oder einem App-Passwort.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Fragen zur Einrichtung',
      items: [
        {
          label: 'Welche KI kann der Chat im Dokument nutzen?',
          content: 'Mistral als Anbieter in der EU (voreingestellt), OpenAI, Anthropic, jede OpenAI-kompatible Schnittstelle oder ein eigenes Modell mit Ollama. Oder gar keine: Dann arbeiten Lehrkräfte mit ihrem eigenen KI-Programm.'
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
    copy: 'Kopieren',
    copied: 'Kopiert'
  }
}

export default de
