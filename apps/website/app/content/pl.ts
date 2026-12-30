import type { SiteContent } from './types'

const pl: SiteContent = {
  name: 'Asystent kart pracy',
  meta: {
    title: 'Asystent kart pracy: karty pracy z AI, prosto w twoim dokumencie',
    description:
      'Asystent kart pracy łączy twoją AI z Euro-Office, Nextcloud i Microsoft Word. Zadania, teksty z lukami, łamigłówki, obrazki, diagramy i nuty pojawiają się w dokumencie, gotowe do druku. Z przykładami do pobrania.'
  },
  nav: { examples: 'Przykłady', how: 'Jak to działa', programs: 'Programy', download: 'Pobierz', faq: 'Pytania', server: 'Dla szkół', language: 'Język' },
  hero: {
    title: 'Karty pracy z\u00a0AI, prosto w\u00a0twoim dokumencie',
    before: 'Przygotuj mi kartę pracy o',
    between: 'dla',
    after: '.',
    bank: 'Bank słów',
    bankHint: 'Wybierz temat i zobacz kartę pracy, która do niego należy.',
    text: 'Takie polecenie wystarczy. Asystent łączy twoją AI z Euro-Office, Nextcloud lub Wordem, a karta pracy pojawia się w dokumencie, od razu sformatowana. Zmieniasz, co chcesz, i drukujesz.',
    download: 'Pobierz aplikację',
    more: 'Zobacz wszystkie przykłady'
  },
  connection: {
    title: 'Połączenie między twoją AI a programem biurowym',
    text: 'Asystent kart pracy sam nie jest ani AI, ani programem biurowym. Jedno i drugie masz u siebie, a on je łączy.',
    ai: { title: 'Twoja AI', names: 'Claude, ChatGPT i inne', text: 'Piszesz jej, czego potrzebujesz. Ona wymyśla zadania.' },
    reply: 'Gotowe. Karta pracy jest w twoim dokumencie.',
    assistant: 'Pozwala AI czytać twój dokument i wstawia do niego zadania, od razu sformatowane.',
    office: { title: 'Twój program biurowy', names: 'Euro-Office, Nextcloud Office lub Microsoft Word', text: 'Tu jest karta pracy. Zmieniasz ją i drukujesz jak każdy inny dokument.' }
  },
  examples: {
    title: 'Dziewięć kart pracy do obejrzenia i pobrania',
    text: 'Napisała je AI z pomocą asystenta w Euro-Office. Dostajesz dokładnie ten plik, który tu widzisz, i możesz dalej nad nim pracować w Wordzie lub Euro-Office. Przy każdej karcie jest polecenie, dzięki któremu dostaniesz podobną. Te przykłady są po angielsku, ale AI pisze w tym języku, w którym ją o to poprosisz.',
    pageAlt: 'Karta pracy „{title}”, strona {page}',
    view: 'Zobacz',
    word: 'Plik Word',
    pdf: 'PDF',
    request: 'Tak możesz poprosić o podobną kartę',
    pages: 'strony',
    level: 'dla {grade}',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Edukacja przyrodnicza', topic: 'jeżu jesienią', grade: 'klasy 3',
        request: 'Karta pracy z edukacji przyrodniczej dla klasy 3 o jeżu jesienią: krótki tekst z lukami i obrazkiem, prawda czy fałsz, ramka z tym, co warto zapamiętać, i linie do pisania. Na końcu dzieci same oceniają, co już umieją.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Matematyka', topic: 'bryłach geometrycznych', grade: 'klasy 4',
        request: 'Bryły geometryczne dla klasy 4: sześć brył do nazwania, tabela na liczbę ścian, krawędzi i wierzchołków oraz miasto z brył do pokolorowania.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'Język angielski', topic: 'bajce o lisie', grade: 'klasy 6',
        request: 'Opowiedz po angielsku bajkę o lisie i winogronach dla klasy 6, z numerami wierszy. Dodaj trzy pytania z odpowiedziami do wyboru, wyjaśnienie, czym jest bajka, i dwa zadania pisemne z liniami.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Geografia', topic: 'obiegu wody w przyrodzie', grade: 'klasy 5',
        request: 'Przygotuj kartę pracy o obiegu wody w przyrodzie dla klasy 5: tekst z lukami, łączenie pojęć z wyjaśnieniami, ramkę z tym, co warto zapamiętać, i pytanie, w którym trzeba coś wyjaśnić. Poproszę też o stronę z rozwiązaniami.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Matematyka', topic: 'liczbach ujemnych', grade: 'klasy 6',
        request: 'Liczby ujemne dla klasy 6: oś liczbowa z lukami, wykres temperatury w zimowy dzień z pytaniami, porównywanie liczb i odczytywanie punktów w układzie współrzędnych.'
      },
      'school-day': {
        title: 'My school day', subject: 'Język angielski', topic: 'dniu w szkole po angielsku', grade: 'grupy początkującej',
        request: 'Angielski dla grupy początkującej: karta o dniu w szkole w czasie present simple. Tekst z lukami na czasowniki, zasada z końcówką \u2011s, łączenie pytań z odpowiedziami, a potem krótki wywiad. Z rozwiązaniami.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Fizyka', topic: 'prawie Ohma', grade: 'klasy 8',
        request: 'Prawo Ohma, klasa 8, czarno-biała karta do opracowania pomiarów: wyniki pomiarów w tabeli, pusty układ współrzędnych, wzór i zadanie obliczeniowe z miejscem w kratkę.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Informatyka', topic: 'diagramach klas', grade: 'liceum',
        request: 'Informatyka, klasa 3 liceum: diagram klas dla biblioteki z lukami do uzupełnienia i jednym brakującym dziedziczeniem. Dodaj pytanie o pojęcia i miejsce na kod w Javie. Poproszę też o rozwiązanie.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Muzyka', topic: 'Odzie do radości', grade: 'klasy 5',
        request: 'Muzyka w klasie 5: Oda do radości z nutami i oryginalnym niemieckim tekstem do śpiewania, ćwiczenie z nazw dźwięków, cztery zdania do sprawdzenia i puste pięciolinie na własną melodię.'
      }
    }
  },
  how: {
    title: 'Trzy kroki do pierwszej karty pracy',
    need: 'Potrzebujesz programu Euro-Office, Nextcloud Office lub Microsoft Word na swoim komputerze. Zanim zaczniesz, otwórz go jeden raz. Nie masz jeszcze żadnego z nich?',
    get: 'Pobierz Nextcloud Office za darmo',
    steps: [
      { title: 'Zainstaluj aplikację', text: 'Pobierz aplikację na swój komputer i otwórz ją. Sama doda asystenta do Euro-Office i Nextcloud Office. Jeśli używasz Worda, kliknij raz **Einrichten** (skonfiguruj).' },
      { title: 'Połącz swoją AI', text: 'W aplikacji kliknij **Verbinden** (połącz) obok swojego programu AI. Nie potrzebujesz specjalnego klucza ani umowy z nami.' },
      { title: 'Niech AI pisze', text: 'Otwórz dokument, a w nim asystenta: w Euro-Office na karcie **Wtyczki**, w Wordzie na karcie **Narzędzia główne**. Potem napisz swojej AI, czego potrzebujesz. Karta pracy powstaje na twoich oczach, a skrótem Ctrl+Z możesz wszystko cofnąć.' }
    ],
    alts: [
      'Aplikacja Asystent kart pracy, strona „Übersicht” (przegląd): program biurowy i AI są połączone',
      'Aplikacja, strona „KI verbinden” (połącz AI): lista programów AI, przy każdym przycisk do połączenia',
      'Euro-Office z kartą pracy o obiegu wody w przyrodzie, obok niej asystent'
    ],
    note: 'Aplikacja jest na razie po niemiecku. Asystent w dokumencie działa po niemiecku i po angielsku, a twoja AI pisze karty pracy w każdym języku.'
  },
  programs: {
    title: 'Działa tam, gdzie piszesz',
    text: 'Wystarczy jeden z tych programów.',
    head: ['Twój program', 'Co jest potrzebne', 'Jak rozmawiasz z AI'],
    rows: [
      ['Euro-Office lub Nextcloud Office na komputerze', 'Aplikacja na Windows, macOS lub Linux.', 'W swoim programie AI.'],
      ['Microsoft Word', 'Aplikacja na Windows lub macOS oraz Word 2021 lub nowszy, także z Microsoft 365.', 'W swoim programie AI.'],
      ['Nextcloud w przeglądarce', 'Niczego nie instalujesz: szkoła raz konfiguruje asystenta, a ty logujesz się swoim kontem Nextcloud.', 'Na czacie obok dokumentu lub w swoim programie AI.']
    ],
    ai: 'Te programy na swoim komputerze połączysz jednym kliknięciem:',
    aiOther: 'Dla innych programów AI, które można łączyć z narzędziami (MCP), jest adres do skopiowania.'
  },
  kit: {
    title: 'Co zmieści się na karcie pracy',
    text: 'Ponad 40 elementów, z których AI układa to, o co prosisz. Teksty, tabele i wzory zmieniasz bezpośrednio w dokumencie, a obrazki, diagramy i nuty za pomocą asystenta.',
    groups: {
      tasks: {
        label: 'Zadania i łamigłówki',
        text: 'Teksty z lukami i bankiem słów, pytania z odpowiedziami do wyboru, prawda czy fałsz, łączenie w pary, teksty do czytania z numerami wierszy, linie do pisania, ramki z tym, co warto zapamiętać, karteczki z podpowiedziami i tabele punktów i ocen. Krzyżówki i wykreślanki są dokładnie wyliczane, więc zawsze da się je rozwiązać.',
        alt: 'Zadania na karcie pracy: krzyżówka z hasłami i wykreślanka z listą słów'
      },
      graphics: {
        label: 'Matematyka i rysunki',
        text: 'Osie liczbowe, układy współrzędnych, wykresy słupkowe, liniowe i kołowe, mapy myśli, kratka i prawdziwe wzory. Osie i wartości się zgadzają, bo powstają na podstawie liczb.',
        alt: 'Zadania z matematyki: oś liczbowa z lukami, wykres słupkowy, układ współrzędnych z trójkątem i wzór'
      },
      solids: {
        label: 'Bryły geometryczne',
        text: 'Sześciany, prostopadłościany, kule, walce, stożki, ostrosłupy i graniastosłupy, pojedynczo albo jako całe miasto. Do kolorowania, w kolorze albo w rzucie ukośnym z krawędziami narysowanymi linią przerywaną.',
        alt: 'Miasto z brył geometrycznych, u góry w kolorze, a pod spodem jako kolorowanka'
      },
      pictures: {
        label: 'Obrazki',
        text: 'Proste rysunki dla młodszych klas i szkół specjalnych, zdjęcia na wolnych licencjach i obrazki z twojego folderu. Informacja o autorze pojawia się pod obrazkiem automatycznie.',
        alt: 'Karta pracy „Animals in the forest” (zwierzęta w lesie) z obrazkami sześciu zwierząt i ich nazwami podzielonymi na kolorowe sylaby'
      },
      diagrams: {
        label: 'Informatyka',
        text: 'Diagramy klas, sekwencji, stanów i czynności, automaty, schematy Nassi-Shneidermana, schematy blokowe i diagramy ER. Każdy także z lukami do uzupełnienia i z rozwiązaniem.',
        alt: 'Diagram klas dla kont bankowych z lukami do uzupełnienia, pod nim schemat Nassi-Shneidermana'
      },
      music: {
        label: 'Muzyka',
        text: 'Melodie z tekstem i puste pięciolinie. Nuty możesz zapisać także całkiem bez AI, korzystając z szablonów i podglądu.',
        alt: 'Kanon „Are you sleeping” (Panie Janie) na czterech pięcioliniach z tekstem, pod nim pusta pięciolinia'
      }
    }
  },
  designs: {
    title: 'Jedna karta pracy, trzy style',
    text: 'Czcionki, kolory i odstępy zawsze do siebie pasują, nawet gdy później dodasz kolejne zadania.',
    themes: [
      { title: 'Klasyczny', text: 'Czarno-biały, oszczędza toner. Do kserowania i na sprawdziany.' },
      { title: 'Nowoczesny', text: 'Czytelna czcionka z niebieskim akcentem. Dla starszych klas.' },
      { title: 'Wczesnoszkolny', text: 'Duże litery, dużo miejsca i przyjazne kolory.' }
    ],
    alt: 'Karta pracy „The Hedgehog in Fall”, styl „{theme}”'
  },
  data: {
    title: 'Co się dzieje z twoimi tekstami',
    items: [
      { title: 'Asystent działa na twoim komputerze', text: 'Nie wymaga konta i nic nam nie wysyła. Łączy się z internetem tylko po to, żeby sprawdzić, czy jest nowa wersja, i wtedy, gdy AI szuka obrazków. W Wordzie wczytuje też składnik od Microsoftu. Z Nextcloud w przeglądarce działa na serwerze twojej szkoły.' },
      { title: 'Twoja AI czyta otwarty dokument', text: 'Tylko tak może w nim coś zmienić. Obowiązują przy tym zasady dostawcy twojej AI. Dlatego nie wpisuj do dokumentu nazwisk ani ocen uczniów.' },
      { title: 'Działa też bez AI online', text: 'Jeśli model AI działa na twoim komputerze, na przykład w LM Studio, twoje teksty zostają na urządzeniu. Do internetu trafiają tylko słowa do wyszukiwania obrazków, a to możesz wyłączyć w aplikacji.' }
    ]
  },
  download: {
    title: 'Pobierz aplikację',
    text: 'Bezpłatna, z otwartym kodem źródłowym. Wersja {version}.',
    appleChip: 'Czip Apple',
    intel: 'Procesor Intel',
    windowsHint: 'Przy pierwszym uruchomieniu Windows wyświetla ostrzeżenie, bo aplikacja nie ma jeszcze podpisu cyfrowego. Kliknij **Więcej informacji**, a potem **Uruchom mimo to**.',
    macHint: 'Większość komputerów Mac od końca 2020 roku ma czip Apple. Możesz to sprawdzić w menu Apple, w oknie **Ten Mac**.',
    linuxHint: 'Przed pierwszym uruchomieniem nadaj plikowi AppImage prawo do wykonywania.',
    arm: 'Dla procesorów ARM:',
    notes: [
      'Na liście programów aplikacja nazywa się **Worksheet Assistant**.',
      'Aplikacja sama informuje o nowych wersjach i instaluje je jednym kliknięciem. Tylko pakiety dla Debiana i Ubuntu trzeba pobrać ponownie.'
    ],
    server: 'Chcesz skonfigurować asystenta w Nextcloud dla całej szkoły? Tutaj przeczytasz, jak to zrobić.'
  },
  faq: {
    title: 'Częste pytania',
    items: [
      {
        label: 'Ile to kosztuje?',
        content: 'Asystent jest bezpłatny. Potrzebujesz do niego własnego programu AI. To, czy w twoim planie można tam podłączać narzędzia, zależy od dostawcy.'
      },
      {
        label: 'Czy mogę jeszcze zmienić gotową kartę pracy?',
        content: 'Tak, jak każdy inny dokument. Możesz też napisać AI, co ma być inaczej: „Przeredaguj zadanie 1 dla klasy 3” albo „Zrób z zadania 2 tekst z lukami”. AI zmieni wtedy tylko ten fragment. W ten sam sposób poprawisz później także diagramy, bryły i pięciolinie.'
      },
      {
        label: 'Czy dostanę też rozwiązania?',
        content: 'Tak, jeśli o nie poprosisz. Rozwiązania są wtedy na osobnej stronie, w tym samym układzie. Dotyczy to tekstów z lukami, łamigłówek, pytań z odpowiedziami do wyboru i diagramów.'
      },
      {
        label: 'Czy mogę używać tych obrazków?',
        content: 'Z rysunków ARASAAC można korzystać bezpłatnie w celach niekomercyjnych, a więc także na lekcjach. Zdjęcia z Wikimedia Commons mają wolne licencje. Autor i licencja są automatycznie podane pod obrazkiem. Za obrazki z własnego folderu odpowiadasz ty.'
      },
      {
        label: 'Przycisk w Wordzie zniknął. Co teraz?',
        content: 'Niektóre wersje Worda nie pokazują go po ponownym uruchomieniu. Asystenta znajdziesz wtedy na karcie **Narzędzia główne** pod przyciskiem **Dodatki**. Nazywa się tam **Worksheet Assistant**. Aplikacja musi być w tym czasie włączona.'
      },
      {
        label: 'Gdzie to przetestowano?',
        content: 'W prawdziwym Euro-Office, na komputerze z Linuksem i w przeglądarce z Nextcloud. Aplikacja jest też automatycznie budowana i sprawdzana dla systemów Windows i macOS. Obsługa programu Microsoft Word jest nowa i na razie przetestowano ją tylko w symulacji. Jeśli coś w niej nie działa, zgłoś to na GitHubie.'
      },
      {
        label: 'Kto za tym stoi?',
        content: 'To projekt open source na licencji MIT. Kod źródłowy znajdziesz na GitHubie.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Asystent kart pracy dla szkół: konfiguracja w Nextcloud',
      description: 'Jak skonfigurować Asystenta kart pracy w Nextcloud dla całej szkoły: mały serwer, jedno polecenie do instalacji wtyczki i logowanie kontem Nextcloud.'
    },
    title: 'Dla całej szkoły w Nextcloud',
    text: 'Ta strona jest dla osób, które administrują Nextcloud. Gdy wszystko jest gotowe, nauczyciele otwierają dokument w przeglądarce, klikają **Sign in with Nextcloud** i mogą zaczynać.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'Potrzebujesz Nextcloud z Euro-Office, nazwy dla serwera (na przykład `worksheets.example.org`) oraz klucza od dostawcy AI, jeśli w dokumencie ma być czat.',
      steps: [
        { title: 'Uruchom serwer', text: 'Serwer przechowuje klucz AI, wyszukuje obrazki i łączy programy AI z dokumentami. Z `AUTH_MODE=nextcloud` wszyscy logują się swoim kontem Nextcloud. Udostępnij serwer przez HTTPS, także dla WebSocketów. Jeśli czatu ma nie być, wpisz `LLM_PROVIDER=none`, bo inaczej serwer nie uruchomi się bez klucza.', codeLabel: 'Na serwerze' },
        { title: 'Zainstaluj wtyczkę', text: 'Skrypt kopiuje wtyczkę do kontenera Euro-Office. Z opcją `--watch` przywraca ją po każdej aktualizacji Nextcloud AIO. Z opcją `--server` adres jest już wpisany, więc nikt nie musi go znać.', codeLabel: 'Na serwerze AIO' },
        { title: 'Wypróbuj', text: 'Otwórz dokument, a potem wybierz **Wtyczki**, **Asystent kart pracy** i **Sign in with Nextcloud**. Własne obrazki nauczyciele umieszczają w folderze `Arbeitsblatt-Bilder` w swoim Nextcloud.' }
      ]
    },
    own: {
      title: 'Własny Document Server',
      text: 'Bez Nextcloud AIO uruchamiasz Euro-Office razem z serwerem. Można to zrobić także całkiem bez Nextcloud, ze wspólnym kodem dostępu.',
      steps: [
        { title: 'Zbuduj wtyczkę', text: 'Adres twojego serwera zostanie przy tym zapisany we wtyczce. Powtórz ten krok przy każdej nowej wersji.', codeLabel: 'Terminal' },
        { title: 'Uruchom Euro-Office i serwer', text: 'Jedno i drugie znajdziesz w folderze `deploy/`. Udostępnij oba adresy przez HTTPS, także dla WebSocketów. Potem wpisz Document Server w Nextcloud jako serwer zewnętrzny, z tym samym `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Zaloguj się', text: 'Z Nextcloud tak jak wyżej. Bez Nextcloud wtyczka pyta jeden raz o kod dostępu ustawiony jako `PROXY_TOKEN` (co najmniej 16 znaków).' }
      ]
    },
    assistants: {
      title: 'Własna AI zamiast czatu',
      text: 'Nauczyciele mogą połączyć swój program AI z dokumentami w Nextcloud. Instrukcja jest w dokumencie, w zakładce **Own AI**.',
      steps: [
        { title: 'Zezwól jeden raz', text: 'W ustawieniach administracyjnych Nextcloud, w sekcji **Bezpieczeństwo**, utwórz klienta OAuth 2.0 z adresem przekierowania `https://worksheets.example.org/oauth/callback`. Wpisz jego identyfikator i sekret do pliku `.env` jako `NEXTCLOUD_OAUTH_CLIENT_ID` i `NEXTCLOUD_OAUTH_CLIENT_SECRET`, a potem jeszcze raz wykonaj ostatnie polecenie uruchamiające serwer.' },
        { title: 'Claude, ChatGPT i Le Chat', text: 'Dodaj podany tam adres jako własny konektor i zaloguj się kontem Nextcloud. Każdy ma dostęp tylko do swoich otwartych dokumentów.' },
        { title: 'Claude Code i inne programy z MCP', text: 'Ten sam adres, logowanie kontem Nextcloud. Bez konfiguracji z kroku 1 można użyć hasła aplikacji, zobacz README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Pytania o konfigurację',
      items: [
        {
          label: 'Z jakiej AI może korzystać czat w dokumencie?',
          content: 'Z Mistral (dostawca z UE, ustawienie domyślne), OpenAI, Anthropic, dowolnego interfejsu zgodnego z OpenAI albo z własnego modelu w Ollama. Może też nie korzystać z żadnej (`LLM_PROVIDER=none`): wtedy nauczyciele pracują ze swoim programem AI.'
        },
        {
          label: 'Jakie dane trafiają do AI?',
          content: 'Przy każdym poleceniu na czacie: dotychczasowa rozmowa oraz struktura dokumentu z jego tekstami. Serwer nie zapisuje ani rozmów, ani dokumentów. Jeśli nic nie może opuścić szkoły, użyj własnego modelu.'
        },
        {
          label: 'Jak odebrać programowi dostęp?',
          content: 'W Nextcloud: **Ustawienia**, **Bezpieczeństwo**, **Urządzenia i sesje**. Dostęp dla programów AI można też w każdej chwili wyłączyć w dokumencie.'
        },
        {
          label: 'Czego potrzebuje serwer?',
          content: 'Niewiele: działa jako kontener Docker i zajmuje około 30 MB pamięci RAM.'
        },
        {
          label: 'Czy sprawdzono połączenie z programami AI działającymi w chmurze?',
          content: 'Logowanie i wszystkie narzędzia są testowane automatycznie. Claude, ChatGPT i Le Chat w przeglądarce nie były jeszcze testowane z instalacją dostępną z internetu.'
        }
      ]
    },
    readme: 'Wszystkie ustawienia w README'
  },
  footer: {
    license: 'Asystent kart pracy, licencja MIT.',
    uses: 'Zawiera abcjs, dagre i qrcode-generator (MIT) oraz SDK wtyczek ONLYOFFICE (AGPL-3.0).',
    pictures: 'Rysunki: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Kod źródłowy na GitHubie',
    releases: 'Wszystkie wersje',
    changes: 'Co nowego?',
    imprint: 'Nota prawna',
    privacy: 'Prywatność',
    copy: 'Kopiuj',
    copied: 'Skopiowano'
  }
}

export default pl
