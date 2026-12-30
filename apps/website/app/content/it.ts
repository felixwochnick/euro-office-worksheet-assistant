import type { SiteContent } from './types'

const it: SiteContent = {
  name: 'Assistente schede',
  meta: {
    title: 'Assistente schede: schede didattiche con l’IA, direttamente nel tuo documento',
    description:
      'L’Assistente schede collega la tua IA a Euro-Office, Nextcloud e Microsoft Word. Esercizi, testi da completare, giochi enigmistici, immagini, diagrammi e musica compaiono nel tuo documento, pronti per la stampa. Con esempi da scaricare.'
  },
  nav: { examples: 'Esempi', how: 'Come funziona', programs: 'Programmi', download: 'Scarica', faq: 'Domande', server: 'Per le scuole', language: 'Lingua' },
  hero: {
    title: 'Schede didattiche con l’IA, direttamente nel tuo documento',
    before: 'Preparami una scheda per studiare',
    between: 'con la',
    after: '.',
    bank: 'Banca delle parole',
    bankHint: 'Scegli un argomento per vedere la scheda.',
    text: 'Basta una richiesta così. L’assistente collega la tua IA a Euro-Office, Nextcloud o Word, e la scheda compare nel tuo documento, già impaginata. Tu cambi quello che vuoi e la stampi.',
    download: 'Scarica l’app',
    more: 'Guarda tutti gli esempi'
  },
  connection: {
    title: 'Il collegamento tra la tua IA e il tuo programma da ufficio',
    text: 'L’Assistente schede non è un’IA e nemmeno un programma da ufficio. Quelli li metti tu, lui li collega.',
    ai: { title: 'La tua IA', names: 'Claude, ChatGPT e altre', text: 'Le scrivi che cosa ti serve. Lei pensa agli esercizi.' },
    reply: 'Fatto. La scheda è nel tuo documento.',
    assistant: 'Permette all’IA di leggere il tuo documento e vi inserisce gli esercizi, già impaginati.',
    office: { title: 'Il tuo programma da ufficio', names: 'Euro-Office, Nextcloud Office o Microsoft Word', text: 'La scheda è qui. La modifichi e la stampi come qualsiasi altro documento.' }
  },
  examples: {
    title: 'Nove schede da guardare e scaricare',
    text: 'Le ha scritte un’IA con l’assistente in Euro-Office. Scarichi esattamente il file che vedi qui e puoi continuare a lavorarci in Word o in Euro-Office. Sotto ogni scheda trovi una richiesta per ottenerne una simile. Queste schede sono in inglese, ma l’IA scrive nella lingua in cui glielo chiedi.',
    pageAlt: 'Scheda “{title}”, pagina {page}',
    view: 'Guarda',
    word: 'File Word',
    pdf: 'PDF',
    request: 'Una richiesta per avere una scheda simile',
    pages: 'pagine',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Scienze', topic: 'il riccio in autunno', grade: 'terza primaria',
        request: 'Una scheda di scienze per la terza primaria sul riccio in autunno: un breve testo da completare con un’immagine, vero o falso, un riquadro “Ricorda” e righe per scrivere. Alla fine un’autovalutazione per i bambini.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Matematica', topic: 'i solidi geometrici', grade: 'quarta primaria',
        request: 'Solidi geometrici per la quarta primaria: sei solidi di cui scrivere il nome, una tabella per facce, spigoli e vertici e una città fatta di solidi da colorare.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'Inglese', topic: 'la favola della volpe e l’uva', grade: 'prima media',
        request: 'Racconta in inglese la favola della volpe e l’uva per la prima media, con i numeri di riga. Aggiungi tre domande a scelta multipla, una spiegazione di che cos’è una favola e due esercizi di scrittura con le righe.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Geografia', topic: 'il ciclo dell’acqua', grade: 'quinta primaria',
        request: 'Crea una scheda sul ciclo dell’acqua per la quinta primaria: un testo da completare, termini da abbinare, un riquadro “Ricorda” e una domanda in cui bisogna spiegare qualcosa. Con le soluzioni, per favore.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Matematica', topic: 'i numeri negativi', grade: 'prima media',
        request: 'Numeri negativi per la prima media: una retta dei numeri da completare, un grafico con le temperature di una giornata d’inverno e alcune domande, numeri da confrontare e punti da leggere sul piano cartesiano.'
      },
      'school-day': {
        title: 'My school day', subject: 'Inglese', topic: 'la giornata scolastica in inglese', grade: 'quinta primaria',
        request: 'Inglese, quinta primaria: una scheda sulla giornata a scuola al present simple. Un testo da completare con i verbi, la regola della s, domande e risposte da abbinare e poi una breve intervista. Con le soluzioni.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Fisica', topic: 'la legge di Ohm', grade: 'terza media',
        request: 'Una scheda in bianco e nero per analizzare un esperimento sulla legge di Ohm in terza media: le misure in una tabella, un piano cartesiano vuoto, la formula e un problema con la carta a quadretti per i calcoli.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Informatica', topic: 'i diagrammi delle classi', grade: 'terza superiore',
        request: 'Informatica, terza superiore: il diagramma delle classi di una biblioteca, con parti da completare e un’ereditarietà mancante. Aggiungi una domanda sui concetti e lo spazio per scrivere codice Java. Con la soluzione, per favore.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Musica', topic: 'l’Inno alla gioia', grade: 'quinta primaria',
        request: 'Musica in quinta primaria: l’Inno alla gioia con le note e il testo originale tedesco da cantare, un esercizio sui nomi delle note, quattro frasi vere o false e pentagrammi vuoti per inventare una melodia.'
      }
    }
  },
  how: {
    title: 'La tua prima scheda in tre passi',
    need: 'Ti serve Euro-Office, Nextcloud Office o Microsoft Word sul tuo computer. Apri il programma una volta prima di cominciare. Non ne hai ancora nessuno?',
    get: 'Scarica gratis Nextcloud Office',
    steps: [
      { title: 'Installa l’app', text: 'Scarica l’app per il tuo computer e aprila. Aggiunge da sola l’assistente a Euro-Office e Nextcloud Office. Per Word fai clic una volta su **Einrichten** (configura).' },
      { title: 'Collega la tua IA', text: 'Nell’app fai clic su **Verbinden** (collega) accanto al tuo programma di IA. Non ti servono chiavi particolari né un contratto con noi.' },
      { title: 'Lasciala scrivere', text: 'Apri un documento e, al suo interno, l’assistente: in Euro-Office è in **Componenti**, in Word nella scheda **Home**. Poi di’ alla tua IA che cosa ti serve. La scheda prende forma davanti ai tuoi occhi e con Ctrl+Z puoi annullare tutto.' }
    ],
    alts: [
      'L’app Worksheet Assistant, pagina “Übersicht” (panoramica): il programma di scrittura e l’IA sono collegati',
      'L’app, pagina “KI verbinden” (collega l’IA): un elenco di programmi di IA con un pulsante per collegare ciascuno',
      'Euro-Office con una scheda sul ciclo dell’acqua e, accanto, l’assistente'
    ],
    note: 'Per ora l’app è in tedesco. L’assistente nel documento è in tedesco e in inglese, e la tua IA scrive schede in qualsiasi lingua.'
  },
  programs: {
    title: 'Funziona dove scrivi tu',
    text: 'Basta uno di questi programmi.',
    head: ['Il tuo programma', 'Che cosa ti serve', 'Come parli con l’IA'],
    rows: [
      ['Euro-Office o Nextcloud Office sul tuo computer', 'L’app per Windows, macOS o Linux.', 'Nel tuo programma di IA.'],
      ['Microsoft Word', 'L’app per Windows o macOS e Word 2021 o successivo, anche quello di Microsoft 365.', 'Nel tuo programma di IA.'],
      ['Nextcloud nel browser', 'Niente da installare: la tua scuola configura l’assistente una volta sola e tu accedi con il tuo account Nextcloud.', 'Nella chat accanto al documento o nel tuo programma di IA.']
    ],
    ai: 'Si collegano con un clic, come programmi sul tuo computer:',
    aiOther: 'Per gli altri programmi di IA che si possono collegare a strumenti (MCP) c’è un indirizzo da copiare.'
  },
  kit: {
    title: 'Tutto quello che puoi mettere in una scheda',
    text: 'Più di 40 elementi che l’IA combina in base alla tua richiesta. Testi, tabelle e formule li modifichi direttamente nel documento; immagini, diagrammi e spartiti con l’assistente.',
    groups: {
      tasks: {
        label: 'Esercizi e giochi',
        text: 'Testi da completare con la banca delle parole, scelta multipla, vero o falso, abbinamenti, letture con i numeri di riga, righe per scrivere, riquadri “Ricorda”, schede con suggerimenti e tabelle per i voti. Cruciverba e crucipuzzle vengono calcolati, quindi si possono sempre risolvere.',
        alt: 'Esercizi di una scheda: un cruciverba con le definizioni e un crucipuzzle con l’elenco delle parole'
      },
      graphics: {
        label: 'Matematica e disegno',
        text: 'Rette dei numeri, piani cartesiani, grafici a colonne, a linee e a torta, mappe mentali, carta a quadretti e formule vere. Assi e valori sono corretti perché vengono disegnati a partire dai numeri.',
        alt: 'Esercizi di matematica: una retta dei numeri da completare, un grafico a colonne, un piano cartesiano con un triangolo e una formula'
      },
      solids: {
        label: 'Solidi geometrici',
        text: 'Cubi, parallelepipedi, sfere, cilindri, coni, piramidi e prismi, uno alla volta o tutti insieme in una città. Da colorare, già a colori oppure in assonometria cavaliera con gli spigoli nascosti tratteggiati.',
        alt: 'Una città di solidi geometrici, in alto a colori e sotto da colorare'
      },
      pictures: {
        label: 'Immagini',
        text: 'Disegni semplici per la scuola primaria e per il sostegno, foto libere e immagini dalla tua cartella. Il nome dell’autore compare automaticamente sotto ogni immagine.',
        alt: 'Scheda “Animals in the forest” con le immagini di sei animali e i loro nomi con le sillabe colorate'
      },
      diagrams: {
        label: 'Informatica',
        text: 'Diagrammi delle classi, di sequenza, di stato e di attività, automi, diagrammi di Nassi-Shneiderman, diagrammi di flusso e diagrammi ER. Tutti anche da completare e con la soluzione.',
        alt: 'Diagramma delle classi di alcuni conti bancari con parti da completare e, sotto, un diagramma di Nassi-Shneiderman'
      },
      music: {
        label: 'Musica',
        text: 'Melodie con il testo e pentagrammi vuoti. Puoi scrivere musica anche senza IA, con modelli e anteprima.',
        alt: 'Il canone “Are you sleeping” (Fra Martino) su quattro pentagrammi con il testo e, sotto, un pentagramma vuoto'
      }
    }
  },
  designs: {
    title: 'Una scheda, tre stili',
    text: 'Caratteri, colori e spazi stanno sempre bene insieme, anche se aggiungi altri esercizi più tardi.',
    themes: [
      { title: 'Classico', text: 'In bianco e nero e con poco toner, per fotocopie e verifiche.' },
      { title: 'Moderno', text: 'Caratteri nitidi con un tocco di blu, per la scuola secondaria.' },
      { title: 'Scuola primaria', text: 'Caratteri grandi, molto spazio e colori allegri.' }
    ],
    alt: 'La scheda “The Hedgehog in Fall” nello stile “{theme}”'
  },
  data: {
    title: 'Che cosa succede ai tuoi testi',
    items: [
      { title: 'L’assistente funziona sul tuo computer', text: 'Non ha bisogno di un account e non ci manda nulla. Si collega a internet solo per vedere se c’è una nuova versione e quando l’IA cerca immagini. In Word carica anche un componente di Microsoft. Con Nextcloud nel browser funziona invece sul server della tua scuola.' },
      { title: 'La tua IA legge il documento aperto', text: 'Solo così può modificarlo. Valgono le regole del tuo fornitore di IA. Perciò non scrivere nel documento i nomi e i voti dei tuoi alunni.' },
      { title: 'Funziona anche senza un’IA online', text: 'Con un modello di IA sul tuo computer, per esempio in LM Studio, i tuoi testi restano sul dispositivo. Solo le parole per cercare le immagini passano da internet, e puoi disattivarlo nell’app.' }
    ]
  },
  download: {
    title: 'Scarica l’app',
    text: 'Gratuita e open source. Versione {version}.',
    appleChip: 'Chip Apple',
    intel: 'Processore Intel',
    windowsHint: 'Al primo avvio Windows mostra un avviso, perché l’app non ha ancora una firma digitale. Fai clic su **Ulteriori informazioni** e poi su **Esegui comunque**.',
    macHint: 'La maggior parte dei Mac da fine 2020 in poi ha un chip Apple. Puoi controllare nel menu Apple, alla voce **Informazioni su questo Mac**.',
    linuxHint: 'Rendi eseguibile l’AppImage prima del primo avvio.',
    arm: 'Per processori ARM:',
    notes: [
      'Nell’elenco dei programmi l’app si chiama **Worksheet Assistant**.',
      'L’app ti avvisa quando c’è una nuova versione e la installa con un clic. Solo i pacchetti per Debian e Ubuntu vanno scaricati di nuovo.'
    ],
    server: 'Vuoi configurare l’assistente per un’intera scuola in Nextcloud? Ecco come si fa.'
  },
  faq: {
    title: 'Domande frequenti',
    items: [
      {
        label: 'Quanto costa?',
        content: 'L’assistente è gratuito. Il programma di IA lo metti tu. Dipende dal fornitore se il tuo abbonamento permette di collegare strumenti.'
      },
      {
        label: 'Posso ancora modificare una scheda finita?',
        content: 'Sì, come qualsiasi altro documento. Oppure di’ all’IA che cosa vuoi cambiare: “Riformula l’esercizio 1 per la terza primaria” o “Trasforma l’esercizio 2 in un testo da completare”. In quel caso cambia solo quella parte. Allo stesso modo puoi modificare in seguito anche diagrammi, solidi e pentagrammi.'
      },
      {
        label: 'C’è anche una pagina con le soluzioni?',
        content: 'Sì, se la chiedi. Le soluzioni sono su una pagina a parte con la stessa impaginazione, per testi da completare, giochi, scelta multipla e diagrammi.'
      },
      {
        label: 'Posso usare le immagini?',
        content: 'I disegni di ARASAAC sono liberi per usi non commerciali, quindi anche per le lezioni. Le foto di Wikimedia Commons hanno licenze libere. Il nome dell’autore e la licenza compaiono automaticamente sotto l’immagine. Per le immagini della tua cartella la responsabilità è tua.'
      },
      {
        label: 'Il pulsante in Word è sparito. Che cosa faccio?',
        content: 'Alcune versioni di Word non lo mostrano più dopo un riavvio. Lo ritrovi in **Home** e poi in **Componenti aggiuntivi**. Lì l’assistente si chiama **Worksheet Assistant**. L’app deve essere in funzione.'
      },
      {
        label: 'Con che cosa è stato provato?',
        content: 'Nel vero Euro-Office, su un computer con Linux e nel browser con Nextcloud. Inoltre l’app viene generata e controllata automaticamente per Windows e macOS. Microsoft Word è una novità e finora è stato provato solo in una simulazione. Se lì qualcosa non va, segnalalo su GitHub, per favore.'
      },
      {
        label: 'Chi c’è dietro?',
        content: 'Un progetto open source con licenza MIT. Il codice sorgente è su GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Assistente schede per le scuole: configurazione in Nextcloud',
      description: 'Come configurare l’Assistente schede per un’intera scuola in Nextcloud: un piccolo server, un comando per il plugin e l’accesso con l’account Nextcloud.'
    },
    title: 'Per tutta la scuola in Nextcloud',
    text: 'Questa pagina è per chi gestisce Nextcloud. A configurazione finita, gli insegnanti aprono un documento nel browser, fanno clic su **Sign in with Nextcloud** (accedi con Nextcloud) e cominciano.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Ti servono un Nextcloud con Euro-Office, un nome per il server (per esempio `worksheets.example.org`) e, se vuoi la chat nel documento, una chiave di un fornitore di IA.',
      steps: [
        { title: 'Avvia il server', text: 'Custodisce la chiave dell’IA, cerca le immagini e collega i programmi di IA ai documenti. Con `AUTH_MODE=nextcloud` ognuno accede con il proprio account Nextcloud. Rendi il server raggiungibile via HTTPS, anche per i WebSocket. Se non vuoi la chat, imposta `LLM_PROVIDER=none`, altrimenti senza una chiave non parte.', codeLabel: 'Sul server' },
        { title: 'Installa il plugin', text: 'Lo script copia il plugin nel container di Euro-Office. Con `--watch` lo reinstalla dopo ogni aggiornamento di Nextcloud AIO. Con `--server` l’indirizzo è già impostato e nessuno deve conoscerlo.', codeLabel: 'Sul server AIO' },
        { title: 'Provalo', text: 'Apri un documento, poi **Componenti**, **Assistente schede** e **Sign in with Nextcloud**. Gli insegnanti mettono le proprie immagini nella cartella `Arbeitsblatt-Bilder` del loro Nextcloud.' }
      ]
    },
    own: {
      title: 'Il tuo Document Server',
      text: 'Senza Nextcloud AIO avvii insieme Euro-Office e il server. Funziona anche senza Nextcloud, con un codice di accesso condiviso.',
      steps: [
        { title: 'Compila il plugin', text: 'Così l’indirizzo del tuo server viene scritto nel plugin. Ripeti questo passo per ogni nuova versione.', codeLabel: 'Terminale' },
        { title: 'Avvia Euro-Office e il server', text: 'La cartella `deploy/` contiene entrambi. Rendi i due indirizzi raggiungibili via HTTPS, anche per i WebSocket. Poi inserisci il Document Server in Nextcloud come server esterno, con lo stesso `JWT_SECRET`.', codeLabel: 'Terminale' },
        { title: 'Accedi', text: 'Con Nextcloud come sopra. Senza Nextcloud il plugin chiede una sola volta il codice di accesso che hai impostato come `PROXY_TOKEN` (almeno 16 caratteri).' }
      ]
    },
    assistants: {
      title: 'La tua IA al posto della chat',
      text: 'Gli insegnanti possono collegare il proprio programma di IA ai documenti in Nextcloud. La guida è nel documento, alla voce **Own AI** (la tua IA).',
      steps: [
        { title: 'Abilita l’accesso una volta', text: 'Nelle impostazioni di amministrazione di Nextcloud, alla voce **Sicurezza**, crea un client OAuth 2.0 con l’indirizzo di reindirizzamento `https://worksheets.example.org/oauth/callback`. Inserisci l’ID e il segreto nel file `.env` come `NEXTCLOUD_OAUTH_CLIENT_ID` e `NEXTCLOUD_OAUTH_CLIENT_SECRET`, poi esegui di nuovo l’ultimo comando per avviare il server.' },
        { title: 'Claude, ChatGPT e Le Chat', text: 'Aggiungi l’indirizzo indicato lì come connettore personalizzato e accedi con l’account Nextcloud. Ognuno raggiunge solo i propri documenti aperti.' },
        { title: 'Claude Code e altri programmi con MCP', text: 'Lo stesso indirizzo, con l’account Nextcloud. Senza la configurazione del passo 1 va bene una password di applicazione, vedi il README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Domande sulla configurazione',
      items: [
        {
          label: 'Quale IA può usare la chat nel documento?',
          content: 'Mistral come fornitore nell’UE (l’impostazione predefinita), OpenAI, Anthropic, qualsiasi interfaccia compatibile con OpenAI o un tuo modello con Ollama. Oppure nessuna (`LLM_PROVIDER=none`): in quel caso gli insegnanti lavorano con il proprio programma di IA.'
        },
        {
          label: 'Quali dati arrivano all’IA?',
          content: 'A ogni richiesta nella chat, la conversazione fino a quel momento e la struttura del documento con i suoi testi. Il server non salva né conversazioni né documenti. Se nulla deve uscire dalla scuola, usa un tuo modello.'
        },
        {
          label: 'Come si toglie l’accesso a un programma?',
          content: 'In Nextcloud, in **Impostazioni**, **Sicurezza**, **Dispositivi e sessioni**. L’accesso dei programmi di IA si può anche disattivare nel documento in qualsiasi momento.'
        },
        {
          label: 'Di che cosa ha bisogno il server?',
          content: 'Di molto poco: funziona come container Docker con circa 30 MB di memoria.'
        },
        {
          label: 'Il collegamento con i programmi di IA nel cloud è stato provato?',
          content: 'L’accesso e tutti gli strumenti vengono provati automaticamente. Claude, ChatGPT e Le Chat nel browser non sono ancora stati provati con un’installazione raggiungibile da internet.'
        }
      ]
    },
    readme: 'Tutte le impostazioni nel README'
  },
  footer: {
    license: 'Assistente schede, licenza MIT.',
    uses: 'Contiene abcjs, dagre e qrcode-generator (MIT) e l’SDK per plugin di ONLYOFFICE (AGPL-3.0).',
    pictures: 'Disegni: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Codice sorgente su GitHub',
    releases: 'Tutte le versioni',
    changes: 'Novità',
    imprint: 'Note legali',
    privacy: 'Privacy',
    copy: 'Copia',
    copied: 'Copiato'
  }
}

export default it
