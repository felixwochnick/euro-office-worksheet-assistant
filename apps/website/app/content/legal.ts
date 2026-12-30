import { REPO } from '~/utils/site'

/**
 * Legal notice and privacy policy, in German and English (the other languages show the English text).
 * Keep the facts in step with what the site and the app really do: storage of the site (utils/language.ts, colour mode,
 * scroll position), update check (apps/desktop/src-tauri/src/updates.rs), hosts of the pictures (apps/server/src/images.ts),
 * Office.js (scripts/build.sh).
 */
export interface LegalSection {
  title: string
  text?: string[]
  list?: string[]
  links?: { label: string, url: string }[]
  /** Show who runs the site (utils/site.ts) below the text. */
  owner?: boolean
}

export interface LegalText {
  meta: { title: string, description: string }
  title: string
  intro: string
  sections: LegalSection[]
  updated?: string
}

export interface LegalContent {
  labels: { account: string, email: string }
  imprint: LegalText
  privacy: LegalText
}

const ISSUES = `${REPO}/issues`
const GITHUB_PRIVACY = 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement'

const de: LegalContent = {
  labels: { account: 'GitHub-Konto', email: 'E-Mail' },
  imprint: {
    meta: {
      title: 'Impressum: Arbeitsblatt-Assistent',
      description: 'Wer hinter der Webseite des Arbeitsblatt-Assistenten steht und wie du uns erreichst.'
    },
    title: 'Impressum',
    intro: 'Der Arbeitsblatt-Assistent ist ein kostenloses Open-Source-Projekt unter der MIT-Lizenz.',
    sections: [
      { title: 'Verantwortlich für diese Webseite', owner: true },
      {
        title: 'Fragen und Fehler',
        text: ['Fragen zur App stellst du am besten auf GitHub. Dort meldest du auch Fehler. Was du schreibst, ist öffentlich.'],
        links: [{ label: 'Meldungen auf GitHub', url: ISSUES }]
      }
    ]
  },
  privacy: {
    meta: {
      title: 'Datenschutzerklärung: Arbeitsblatt-Assistent',
      description: 'Welche Daten beim Besuch der Webseite und beim Benutzen des Arbeitsblatt-Assistenten anfallen und wer sie bekommt.'
    },
    title: 'Datenschutz\u00ADerklärung', // may break on narrow phones
    intro: 'Diese Webseite verwendet keine Cookies, keine Besucherstatistik und keine Werbung. Schriften, Bilder und Beispieldateien kommen von der Seite selbst und nicht von anderen Anbietern.',
    sections: [
      { title: 'Wer verantwortlich ist', owner: true },
      {
        title: 'Wenn du die Webseite öffnest',
        text: [
          'Die Webseite liegt bei GitHub Pages, einem Dienst von GitHub (GitHub, Inc. in den USA und GitHub B.V. in den Niederlanden). Beim Öffnen einer Seite überträgt dein Browser technisch notwendige Daten an GitHub, vor allem deine IP-Adresse. GitHub speichert die IP-Adresse aus Sicherheitsgründen. Wir bekommen diese Protokolle nicht.',
          'Rechtsgrundlage ist Art. 6 Abs. 1 Buchstabe f DSGVO. Das berechtigte Interesse besteht darin, die Webseite sicher und zuverlässig bereitzustellen.',
          'Die Daten können in den USA verarbeitet werden. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert und verwendet Standardvertragsklauseln der Europäischen Kommission. Wie lange GitHub Daten aufbewahrt, steht in der Datenschutzerklärung von GitHub.'
        ],
        links: [{ label: 'Datenschutzerklärung von GitHub (Englisch)', url: GITHUB_PRIVACY }]
      },
      {
        title: 'Was die Seite in deinem Browser speichert',
        text: [
          'Die Seite merkt sich, ob du die helle oder die dunkle Ansicht verwendest, und die Sprache, die du im Menü gewählt hast. Bis du den Tab schließt, merkt sie sich außerdem, wie weit du gescrollt hast. Die deutsche Startseite liest die Sprache deines Browsers, um gleich die passende Fassung zu öffnen.',
          'Das alles geschieht nur in deinem Browser und wird nicht übertragen. In den Einstellungen deines Browsers kannst du die gespeicherten Angaben löschen.'
        ]
      },
      {
        title: 'Links und Downloads',
        text: ['Die App, der Quelltext und die Fehlermeldungen liegen auf GitHub. Wenn du einen Link zu GitHub oder zu einer anderen Webseite öffnest, gelten die Datenschutzregeln der jeweiligen Seite.']
      },
      {
        title: 'Wenn du uns schreibst',
        text: ['Wir verwenden deine Nachricht und deine Adresse nur, um dir zu antworten, und löschen beides, wenn es dafür nicht mehr gebraucht wird. Rechtsgrundlage ist Art. 6 Abs. 1 Buchstabe f DSGVO. Meldungen auf GitHub sind öffentlich. Schreib dort keine Namen von Kindern und keine anderen vertraulichen Angaben hinein.']
      },
      {
        title: 'Was die App überträgt',
        text: ['Der Arbeitsblatt-Assistent läuft auf deinem Computer, braucht kein Konto und schickt uns keine Daten. Er verbindet sich nur mit diesen Diensten. Sie erhalten dabei auch deine IP-Adresse:'],
        list: [
          '**GitHub:** kurz nach dem Start und danach alle sechs Stunden, um nach einer neuen Version zu sehen, und wenn du sie installierst.',
          '**ARASAAC und Wikimedia Commons:** wenn deine KI Bilder sucht. Übertragen werden die Suchwörter. In der App kannst du das unter **Bilder** abschalten.',
          '**Microsoft:** wenn du den Assistenten in Word öffnest. Word lädt dann den Baustein Office.js.'
        ]
      },
      {
        title: 'Deine KI und die Nextcloud deiner Schule',
        text: [
          'Dein KI-Programm liest das geöffnete Dokument. Was der Anbieter mit den Texten macht, legt er in seinen eigenen Regeln fest. Namen und Noten deiner Klasse gehören deshalb nicht in das Dokument.',
          'In Nextcloud im Browser läuft der Assistent auf dem Server deiner Schule. Für die Daten dort ist die Schule verantwortlich.'
        ]
      },
      {
        title: 'Deine Rechte',
        text: [
          'Du hast das Recht auf Auskunft über deine Daten, auf Berichtigung, auf Löschung und auf Einschränkung der Verarbeitung (Art. 15 bis 18 DSGVO). Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO).',
          '**Widerspruch: Du kannst der Verarbeitung deiner Daten auf Grundlage berechtigter Interessen jederzeit aus Gründen widersprechen, die sich aus deiner besonderen Situation ergeben (Art. 21 DSGVO).**',
          'Über die Protokolle von GitHub kann nur GitHub selbst Auskunft geben.'
        ]
      }
    ],
    updated: 'Stand: 30. Dezember 2026'
  }
}

const en: LegalContent = {
  labels: { account: 'GitHub account', email: 'Email' },
  imprint: {
    meta: {
      title: 'Legal notice: Worksheet Assistant',
      description: 'Who runs the website of the Worksheet Assistant and how to reach us.'
    },
    title: 'Legal notice',
    intro: 'The Worksheet Assistant is a free open source project under the MIT license.',
    sections: [
      { title: 'Responsible for this website', owner: true },
      {
        title: 'Questions and problems',
        text: ['GitHub is the best place for questions about the app and for reporting problems. What you write there is public.'],
        links: [{ label: 'Issues on GitHub', url: ISSUES }]
      }
    ]
  },
  privacy: {
    meta: {
      title: 'Privacy policy: Worksheet Assistant',
      description: 'Which data is processed when you visit the website and use the Worksheet Assistant, and who receives it.'
    },
    title: 'Privacy policy',
    intro: 'This website uses no cookies, no visitor statistics and no advertising. Fonts, pictures and example files come from the site itself, not from other providers.',
    sections: [
      { title: 'Who is responsible', owner: true },
      {
        title: 'When you open the website',
        text: [
          'The website is hosted on GitHub Pages, a service of GitHub (GitHub, Inc. in the USA and GitHub B.V. in the Netherlands). When you open a page, your browser sends technically necessary data to GitHub, above all your IP address. GitHub stores the IP address for security purposes. We do not receive these logs.',
          'The legal basis is Art. 6(1)(f) GDPR. The legitimate interest is to provide the website securely and reliably.',
          'The data may be processed in the USA. GitHub is certified under the EU-U.S. Data Privacy Framework and uses standard contractual clauses of the European Commission. GitHub’s privacy statement says how long GitHub keeps data.'
        ],
        links: [{ label: 'GitHub’s privacy statement', url: GITHUB_PRIVACY }]
      },
      {
        title: 'What the site stores in your browser',
        text: [
          'The site remembers whether you use the light or the dark view, and the language you chose in the menu. Until you close the tab, it also remembers how far you scrolled. The German start page reads the language of your browser to open the right version straight away.',
          'All of this happens in your browser only and is not transmitted. You can delete the stored data in the settings of your browser.'
        ]
      },
      {
        title: 'Links and downloads',
        text: ['The app, the source code and the issues are on GitHub. When you open a link to GitHub or to another website, the privacy rules of that site apply.']
      },
      {
        title: 'When you write to us',
        text: ['We use your message and your address only to answer you, and delete both when they are no longer needed for that. The legal basis is Art. 6(1)(f) GDPR. Issues on GitHub are public. Do not write names of children or other confidential details there.']
      },
      {
        title: 'What the app transmits',
        text: ['The Worksheet Assistant runs on your computer, needs no account and sends us no data. It only connects to these services, which also receive your IP address:'],
        list: [
          '**GitHub:** shortly after the start and every six hours after that, to look for a new version, and when you install it.',
          '**ARASAAC and Wikimedia Commons:** when your AI looks for pictures. The search words are transmitted. You can switch this off in the app under **Bilder** (pictures).',
          '**Microsoft:** when you open the assistant in Word. Word then loads the component Office.js.'
        ]
      },
      {
        title: 'Your AI and your school’s Nextcloud',
        text: [
          'Your AI program reads the open document. What the provider does with the texts is set out in its own rules. Names and grades of your class therefore do not belong in the document.',
          'In Nextcloud in the browser, the assistant runs on your school’s server. The school is responsible for the data there.'
        ]
      },
      {
        title: 'Your rights',
        text: [
          'You have the right of access to your data, to rectification, to erasure and to restriction of processing (Art. 15 to 18 GDPR). You can also lodge a complaint with a data protection supervisory authority (Art. 77 GDPR).',
          '**Objection: you can object at any time, on grounds relating to your particular situation, to the processing of your data based on legitimate interests (Art. 21 GDPR).**',
          'Only GitHub itself can give information about GitHub’s logs.'
        ]
      }
    ],
    updated: 'Last updated: 30 December 2026'
  }
}

export const LEGAL = { de, en }
