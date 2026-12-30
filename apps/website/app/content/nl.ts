import type { SiteContent } from './types'

const nl: SiteContent = {
  name: 'Werkblad-assistent',
  meta: {
    title: 'Werkblad-assistent: werkbladen maken met AI, direct in je document',
    description:
      'De Werkblad-assistent verbindt je AI met Euro-Office, Nextcloud en Microsoft Word. Opdrachten, invulteksten, puzzels, afbeeldingen, diagrammen en muzieknoten verschijnen in je document, klaar om te printen. Met voorbeelden om te downloaden.'
  },
  nav: { examples: 'Voorbeelden', how: 'Zo werkt het', programs: 'Programma’s', download: 'Downloaden', faq: 'Vragen', server: 'Voor scholen', language: 'Taal' },
  hero: {
    title: 'Werkbladen maken met AI, direct in je document',
    before: 'Maak een werkblad over',
    between: 'voor',
    after: '.',
    bank: 'Woordenbank',
    bankHint: 'Kies een onderwerp en bekijk het werkblad dat erbij hoort.',
    text: 'Zo’n vraag is genoeg. De assistent verbindt je AI met Euro-Office, Nextcloud of Word, en het werkblad verschijnt netjes opgemaakt in je document. Jij past aan wat je wilt en print het.',
    download: 'Download de app',
    more: 'Bekijk alle voorbeelden'
  },
  connection: {
    title: 'De verbinding tussen je AI en je Office-programma',
    text: 'De Werkblad-assistent is zelf geen AI en geen Office-programma. Die heb je zelf, de assistent verbindt ze.',
    ai: { title: 'Je AI', names: 'Claude, ChatGPT en andere', text: 'Je schrijft wat je nodig hebt. De AI bedenkt de opdrachten.' },
    reply: 'Klaar. Het werkblad staat in je document.',
    assistant: 'Laat de AI je document lezen en zet de opdrachten er netjes opgemaakt in.',
    office: { title: 'Je Office-programma', names: 'Euro-Office, Nextcloud Office of Microsoft Word', text: 'Hier staat het werkblad. Je past het aan en print het zoals elk ander document.' }
  },
  examples: {
    title: 'Negen werkbladen om te bekijken en te downloaden',
    text: 'Een AI heeft ze met de assistent in Euro-Office gemaakt. Je krijgt precies het bestand dat je hier ziet en kunt er in Word of Euro-Office mee verder werken. Bij elk werkblad staat een vraag waarmee je zelf zo’n blad krijgt. Deze voorbeelden zijn in het Engels, maar de AI schrijft in de taal waarin je je vraag stelt.',
    pageAlt: 'Werkblad “{title}”, pagina {page}',
    view: 'Bekijken',
    word: 'Word-bestand',
    pdf: 'PDF',
    request: 'Zo vraag je om een werkblad als dit',
    pages: 'pagina’s',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Natuur', topic: 'de egel in de herfst', grade: 'groep 5',
        request: 'Een werkblad natuur voor groep 5 over de egel in de herfst: een korte invultekst met een plaatje, juist of onjuist, een onthoudkader en schrijflijnen. Aan het eind geven de kinderen zelf aan wat ze al kunnen.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Rekenen', topic: 'ruimtefiguren', grade: 'groep 6',
        request: 'Ruimtefiguren voor groep 6: zes figuren om te benoemen, een tabel voor vlakken, ribben en hoekpunten, en een stad van ruimtefiguren om in te kleuren.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'Engels', topic: 'de fabel van de vos', grade: 'groep 8',
        request: 'Vertel de fabel van de vos en de druiven na in het Engels voor groep 8, met regelnummers. Voeg drie meerkeuzevragen toe, een uitleg over wat een fabel is, en twee schrijfopdrachten met lijnen.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Aardrijkskunde', topic: 'de waterkringloop', grade: 'groep 7',
        request: 'Maak een werkblad over de waterkringloop voor groep 7: een invultekst, begrippen verbinden met hun uitleg, een onthoudkader en een vraag waarbij leerlingen zelf iets uitleggen. Graag met antwoordenblad.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Rekenen', topic: 'negatieve getallen', grade: 'groep 8',
        request: 'Negatieve getallen voor groep 8: een getallenlijn om aan te vullen, een temperatuurgrafiek van een winterdag met vragen, getallen vergelijken en punten aflezen in een assenstelsel.'
      },
      'school-day': {
        title: 'My school day', subject: 'Engels', topic: 'een schooldag in het Engels', grade: 'beginners',
        request: 'Engels voor beginners: een werkblad over de schooldag in de present simple. Een invultekst met de werkwoorden, de regel met de s, vragen en antwoorden bij elkaar zoeken en daarna een kort interview. Met antwoorden.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Natuurkunde', topic: 'de wet van Ohm', grade: 'klas 2',
        request: 'Een werkblad voor klas 2 om metingen bij de wet van Ohm uit te werken, in zwart-wit: de meetwaarden in een tabel, een leeg assenstelsel, de formule en een rekenopgave met ruitjespapier.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Informatica', topic: 'klassendiagrammen', grade: '5 havo/vwo',
        request: 'Informatica, 5 havo/vwo: een klassendiagram van een bibliotheek met lege plekken om in te vullen en één overerving die ontbreekt. Voeg een vraag over de begrippen toe en ruimte voor Java-code. Graag met antwoorden.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Muziek', topic: 'de Ode aan de vreugde', grade: 'groep 7',
        request: 'Muziek in groep 7: de Ode aan de vreugde met noten en de oorspronkelijke Duitse tekst om te zingen, een oefening met notennamen, vier uitspraken om te beoordelen en lege notenbalken voor een eigen melodie.'
      }
    }
  },
  how: {
    title: 'In drie stappen naar je eerste werkblad',
    need: 'Je hebt Euro-Office, Nextcloud Office of Microsoft Word op je computer nodig. Open dat programma één keer voordat je begint. Heb je er nog geen?',
    get: 'Download Nextcloud Office gratis',
    steps: [
      { title: 'Installeer de app', text: 'Download de app voor je computer en open hem. De app zet de assistent zelf in Euro-Office en Nextcloud Office. Voor Word klik je één keer op **Einrichten** (instellen).' },
      { title: 'Verbind je AI', text: 'Klik in de app naast je AI-programma op **Verbinden**. Je hebt geen speciale sleutel nodig en ook geen contract met ons.' },
      { title: 'Laat je AI schrijven', text: 'Open een document en daarin de assistent, in Euro-Office onder **Plug-ins**, in Word onder **Start**. Vertel je AI dan wat je nodig hebt. Het werkblad ontstaat voor je ogen, en met Ctrl+Z maak je alles weer ongedaan.' }
    ],
    alts: [
      'De app van de Werkblad-assistent, pagina “Übersicht” (overzicht): het Office-programma en de AI zijn verbonden',
      'De app, pagina “KI verbinden” (AI verbinden): een lijst met AI-programma’s, elk met een knop om het te verbinden',
      'Euro-Office met een werkblad over de waterkringloop, met de assistent ernaast'
    ],
    note: 'De app is voorlopig alleen in het Duits. De assistent in het document spreekt Duits en Engels, en je AI schrijft werkbladen in elke taal.'
  },
  programs: {
    title: 'Het werkt waar jij schrijft',
    text: 'Eén van deze programma’s is genoeg.',
    head: ['Jouw programma', 'Wat je nodig hebt', 'Zo praat je met de AI'],
    rows: [
      ['Euro-Office of Nextcloud Office op je computer', 'De app voor Windows, macOS of Linux.', 'In je AI-programma.'],
      ['Microsoft Word', 'De app voor Windows of macOS en Word 2021 of nieuwer, ook uit Microsoft 365.', 'In je AI-programma.'],
      ['Nextcloud in de browser', 'Je hoeft niets te installeren: je school stelt de assistent één keer in en jij logt in met je Nextcloud-account.', 'In de chat naast het document of in je AI-programma.']
    ],
    ai: 'Met één klik verbonden, als programma op je computer:',
    aiOther: 'Voor andere AI-programma’s die met tools kunnen werken (MCP) is er een adres om te kopiëren.'
  },
  kit: {
    title: 'Wat er allemaal op een werkblad past',
    text: 'Meer dan 40 bouwstenen, waarmee de AI maakt wat jij vraagt. Teksten, tabellen en formules pas je zelf aan in het document, afbeeldingen, diagrammen en muzieknoten via de assistent.',
    groups: {
      tasks: {
        label: 'Opdrachten en puzzels',
        text: 'Invulteksten met een woordenbank, meerkeuzevragen, juist of onjuist, combineeropdrachten, leesteksten met regelnummers, schrijflijnen, onthoudkaders, tipkaartjes en normeringstabellen. Kruiswoordpuzzels en woordzoekers worden berekend en zijn dus altijd op te lossen.',
        alt: 'Opdrachten op een werkblad: een kruiswoordpuzzel met omschrijvingen en een woordzoeker met een woordenlijst'
      },
      graphics: {
        label: 'Rekenen en tekenen',
        text: 'Getallenlijnen, assenstelsels, staaf-, lijn- en cirkeldiagrammen, mindmaps, ruitjespapier en echte formules. De assen en waarden kloppen, omdat ze op basis van de getallen worden getekend.',
        alt: 'Rekenopdrachten: een getallenlijn met lege vakjes, een staafdiagram, een assenstelsel met een driehoek en een formule'
      },
      solids: {
        label: 'Ruimtefiguren',
        text: 'Kubussen, balken, bollen, cilinders, kegels, piramides en prisma’s, los of samen als een hele stad. Als kleurplaat, in kleur of in scheve projectie met gestippelde ribben.',
        alt: 'Een stad van ruimtefiguren, bovenaan in kleur en daaronder als kleurplaat'
      },
      pictures: {
        label: 'Afbeeldingen',
        text: 'Eenvoudige tekeningen voor de basisschool en het speciaal onderwijs, vrij te gebruiken foto’s en afbeeldingen uit je eigen map. Wie de afbeelding heeft gemaakt, staat er automatisch onder.',
        alt: 'Werkblad “Animals in the forest” (dieren in het bos) met afbeeldingen van zes dieren en hun namen in gekleurde lettergrepen'
      },
      diagrams: {
        label: 'Informatica',
        text: 'Klassen-, sequentie-, toestands- en activiteitendiagrammen, automaten, Nassi-Shneiderman-diagrammen (PSD’s), stroomdiagrammen en ER-diagrammen. Allemaal ook als invuloefening en met antwoorden.',
        alt: 'Klassendiagram van bankrekeningen met lege plekken om in te vullen, daaronder een Nassi-Shneiderman-diagram'
      },
      music: {
        label: 'Muziek',
        text: 'Melodieën met liedtekst en lege notenbalken. Je kunt ook helemaal zonder AI noten schrijven, met sjablonen en een voorbeeldweergave.',
        alt: 'De canon “Are you sleeping” (Vader Jacob) op vier notenbalken met tekst, daaronder een lege notenbalk'
      }
    }
  },
  designs: {
    title: 'Eén werkblad, drie stijlen',
    text: 'Lettertypen, kleuren en witruimte passen altijd bij elkaar, ook als je later opdrachten toevoegt.',
    themes: [
      { title: 'Klassiek', text: 'Zwart-wit en zuinig met toner, voor kopieën en toetsen.' },
      { title: 'Modern', text: 'Heldere letters met een blauw accent, voor het voortgezet onderwijs.' },
      { title: 'Basisschool', text: 'Grote letters, veel ruimte en vrolijke kleuren.' }
    ],
    alt: 'Het werkblad “The Hedgehog in Fall” in de stijl “{theme}”'
  },
  data: {
    title: 'Wat er met je teksten gebeurt',
    items: [
      { title: 'De assistent draait op je eigen computer', text: 'Je hebt er geen account voor nodig en hij stuurt ons niets. Hij gaat alleen het internet op om te kijken of er een nieuwe versie is en als de AI afbeeldingen zoekt. In Word laadt hij ook een onderdeel van Microsoft. Met Nextcloud in de browser draait hij op de server van je school.' },
      { title: 'Je AI leest het geopende document', text: 'Alleen zo kan de AI het bewerken. Daarbij gelden de regels van je AI-aanbieder. Zet dus geen namen of cijfers van je leerlingen in het document.' },
      { title: 'Het kan ook zonder online AI', text: 'Met een AI-model op je eigen computer, bijvoorbeeld in LM Studio, blijven al je teksten op je apparaat. Alleen de zoekwoorden voor afbeeldingen gaan het internet op, en dat kun je in de app uitzetten.' }
    ]
  },
  download: {
    title: 'Download de app',
    text: 'Gratis en open source. Versie {version}.',
    appleChip: 'Apple-chip',
    intel: 'Intel-processor',
    windowsHint: 'Windows geeft de eerste keer een waarschuwing, omdat de app nog niet digitaal ondertekend is. Klik op **Meer informatie** en dan op **Toch uitvoeren**.',
    macHint: 'De meeste Macs vanaf eind 2020 hebben een Apple-chip. In het Apple-menu onder **Over deze Mac** kun je het nakijken.',
    linuxHint: 'Maak de AppImage uitvoerbaar voordat je hem voor het eerst start.',
    arm: 'Voor ARM-processors:',
    notes: [
      'In de lijst met programma’s heet de app **Worksheet Assistant**.',
      'De app laat het weten als er een nieuwe versie is en installeert die met één klik. Alleen de pakketten voor Debian en Ubuntu download je opnieuw.'
    ],
    server: 'Wil je de assistent voor een hele school instellen in Nextcloud? Hier lees je hoe dat gaat.'
  },
  faq: {
    title: 'Veelgestelde vragen',
    items: [
      {
        label: 'Wat kost het?',
        content: 'De assistent is gratis. Voor het AI-programma zorg je zelf. Of je daar met jouw abonnement tools kunt verbinden, bepaalt de aanbieder.'
      },
      {
        label: 'Kan ik een werkblad achteraf nog aanpassen?',
        content: 'Ja, net als elk ander document. Of je vertelt de AI wat er anders moet: “Herschrijf opdracht 1 voor groep 5” of “Maak van opdracht 2 een invultekst”. De AI verandert dan alleen dat stuk. Ook diagrammen, ruimtefiguren en notenbalken kun je later nog zo aanpassen.'
      },
      {
        label: 'Krijg ik ook een antwoordenblad?',
        content: 'Ja, als je erom vraagt. De antwoorden staan dan op een aparte pagina met dezelfde indeling. Dat werkt bij invulteksten, puzzels, meerkeuzevragen en diagrammen.'
      },
      {
        label: 'Mag ik de afbeeldingen gebruiken?',
        content: 'De tekeningen van ARASAAC zijn vrij voor niet-commercieel gebruik, dus ook voor je lessen. Foto’s van Wikimedia Commons hebben een vrije licentie. De naam van de maker en de licentie staan automatisch onder de afbeelding. Voor afbeeldingen uit je eigen map ben je zelf verantwoordelijk.'
      },
      {
        label: 'De knop in Word is verdwenen. Wat nu?',
        content: 'Sommige versies van Word laten de knop na een herstart niet meer zien. Via **Start** en dan **Invoegtoepassingen** vind je de assistent terug. Hij heet daar **Worksheet Assistant**. De app moet dan wel geopend zijn.'
      },
      {
        label: 'Waarmee is het getest?',
        content: 'In het echte Euro-Office, op een computer met Linux en in de browser met Nextcloud. De app wordt ook voor Windows en macOS automatisch gebouwd en gecontroleerd. De ondersteuning voor Microsoft Word is nieuw en tot nu toe alleen in een simulatie getest. Klopt daar iets niet? Meld het dan op GitHub.'
      },
      {
        label: 'Wie zit hierachter?',
        content: 'Het is een opensourceproject met een MIT-licentie. De broncode vind je op GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Werkblad-assistent voor scholen: installatie in Nextcloud',
      description: 'Zo stel je de Werkblad-assistent in voor een hele school in Nextcloud: een kleine server, één commando voor de plug-in en inloggen met het Nextcloud-account.'
    },
    title: 'Voor de hele school in Nextcloud',
    text: 'Deze pagina is voor wie Nextcloud beheert. Is alles ingesteld? Dan openen leraren een document in de browser, klikken op **Sign in with Nextcloud** en gaan aan de slag.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Je hebt een Nextcloud met Euro-Office nodig, een naam voor de server (bijvoorbeeld `worksheets.example.org`) en, als je de chat in het document wilt, een sleutel van een AI-aanbieder.',
      steps: [
        { title: 'Start de server', text: 'De server bewaart de AI-sleutel, zoekt afbeeldingen en verbindt AI-programma’s met de documenten. Met `AUTH_MODE=nextcloud` logt iedereen in met het eigen Nextcloud-account. Maak de server bereikbaar via HTTPS, ook voor WebSockets. Wil je geen chat, vul dan `LLM_PROVIDER=none` in; anders start hij niet zonder sleutel.', codeLabel: 'Op de server' },
        { title: 'Installeer de plug-in', text: 'Het script kopieert de plug-in naar de Euro-Office-container. Met `--watch` zet het de plug-in na elke update van Nextcloud AIO weer terug. Met `--server` is het adres al ingevuld, zodat niemand het hoeft te kennen.', codeLabel: 'Op de AIO-server' },
        { title: 'Probeer het uit', text: 'Open een document en kies **Plug-ins**, **Werkblad-assistent** en **Sign in with Nextcloud**. Eigen afbeeldingen zetten leraren in de map `Arbeitsblatt-Bilder` in hun Nextcloud.' }
      ]
    },
    own: {
      title: 'Je eigen Document Server',
      text: 'Zonder Nextcloud AIO start je Euro-Office en de server samen. Dat kan ook helemaal zonder Nextcloud, met een gedeelde toegangscode.',
      steps: [
        { title: 'Bouw de plug-in', text: 'Zo komt het adres van je server in de plug-in te staan. Herhaal deze stap voor elke nieuwe versie.', codeLabel: 'Terminal' },
        { title: 'Start Euro-Office en de server', text: 'In de map `deploy/` vind je allebei. Maak beide adressen bereikbaar via HTTPS, ook voor WebSockets. Vul de Document Server daarna in Nextcloud in als externe server, met hetzelfde `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Log in', text: 'Met Nextcloud zoals hierboven. Zonder Nextcloud vraagt de plug-in één keer om de toegangscode die je als `PROXY_TOKEN` hebt ingesteld (minstens 16 tekens).' }
      ]
    },
    assistants: {
      title: 'Je eigen AI in plaats van de chat',
      text: 'Leraren kunnen hun AI-programma verbinden met de documenten in Nextcloud. De uitleg staat in het document onder **Own AI**.',
      steps: [
        { title: 'Eén keer toestaan', text: 'Maak in de beheerinstellingen van Nextcloud, onder **Beveiliging**, een OAuth 2.0-client aan met het omleidingsadres `https://worksheets.example.org/oauth/callback`. Zet de ID en het geheim als `NEXTCLOUD_OAUTH_CLIENT_ID` en `NEXTCLOUD_OAUTH_CLIENT_SECRET` in het bestand `.env` en voer de laatste opdracht om de server te starten nog een keer uit.' },
        { title: 'Claude, ChatGPT en Le Chat', text: 'Voeg het adres dat daar staat toe als aangepaste connector en log in met het Nextcloud-account. Iedereen kan alleen bij de eigen geopende documenten.' },
        { title: 'Claude Code en andere programma’s met MCP', text: 'Hetzelfde adres, ingelogd met het Nextcloud-account. Zonder de instelling uit stap 1 kan het met een appwachtwoord, zie de README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Vragen over de installatie',
      items: [
        {
          label: 'Welke AI kan de chat in het document gebruiken?',
          content: 'Mistral als aanbieder in de EU (standaard), OpenAI, Anthropic, elke interface die met OpenAI compatibel is of een eigen model met Ollama. Of helemaal geen (`LLM_PROVIDER=none`): dan werken leraren met hun eigen AI-programma.'
        },
        {
          label: 'Welke gegevens gaan naar de AI?',
          content: 'Bij elke vraag in de chat gaan het gesprek tot dan toe en de opbouw van het document met de teksten mee. De server bewaart geen gesprekken en geen documenten. Mag er niets de school uit, gebruik dan een eigen model.'
        },
        {
          label: 'Hoe trek je de toegang van een programma in?',
          content: 'In Nextcloud via **Instellingen**, **Beveiliging**, **Apparaten en sessies**. In het document kun je de toegang voor AI-programma’s ook op elk moment uitzetten.'
        },
        {
          label: 'Wat heeft de server nodig?',
          content: 'Heel weinig: hij draait als Docker-container met ongeveer 30 MB werkgeheugen.'
        },
        {
          label: 'Is de verbinding met AI-programma’s in de cloud getest?',
          content: 'Het inloggen en alle tools worden automatisch getest. Claude, ChatGPT en Le Chat in de browser zijn nog niet getest met een installatie die via internet bereikbaar is.'
        }
      ]
    },
    readme: 'Alle instellingen in de README'
  },
  footer: {
    license: 'Werkblad-assistent, MIT-licentie.',
    uses: 'Bevat abcjs, dagre en qrcode-generator (MIT) en de plug-in-SDK van ONLYOFFICE (AGPL-3.0).',
    pictures: 'Tekeningen: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Broncode op GitHub',
    releases: 'Alle versies',
    changes: 'Wat is er nieuw?',
    imprint: 'Colofon',
    privacy: 'Privacy',
    copy: 'Kopiëren',
    copied: 'Gekopieerd'
  }
}

export default nl
