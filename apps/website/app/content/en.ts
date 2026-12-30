import type { SiteContent } from './types'

const en: SiteContent = {
  name: 'Worksheet Assistant',
  meta: {
    title: 'Worksheet Assistant: worksheets with AI, right in your document',
    description:
      'The Worksheet Assistant connects your AI to Euro-Office, Nextcloud and Microsoft Word. Tasks, gap texts, puzzles, pictures, diagrams and music appear in your document, ready to print. With examples to download.'
  },
  nav: { examples: 'Examples', how: 'How it works', programs: 'Programs', download: 'Download', faq: 'Questions', server: 'For schools', language: 'Language' },
  hero: {
    title: 'Worksheets with AI, right in your document',
    before: 'Make me a worksheet about',
    between: 'for',
    after: '.',
    bank: 'Word bank',
    bankHint: 'Choose a topic to see its worksheet.',
    text: 'A request like this is enough. The assistant connects your AI to Euro-Office, Nextcloud or Word, and the worksheet appears in your document, fully laid out. You change what you like and print it.',
    download: 'Download the app',
    more: 'See all examples'
  },
  connection: {
    title: 'The link between your AI and your office program',
    text: 'The Worksheet Assistant is neither an AI nor an office program. You bring both, and it connects them.',
    ai: { title: 'Your AI', names: 'Claude, ChatGPT and others', text: 'You tell it what you need. It comes up with the tasks.' },
    reply: 'Done. The worksheet is in your document.',
    assistant: 'Lets the AI read your document and puts its tasks in, fully laid out.',
    office: { title: 'Your office program', names: 'Euro-Office, Nextcloud Office or Microsoft Word', text: 'This is where the worksheet is. You edit and print it like any other document.' }
  },
  examples: {
    title: 'Nine worksheets to look at and take away',
    text: 'An AI wrote them with the assistant in Euro-Office. You get exactly the file you see here and can keep working on it in Word or Euro-Office. Below each one is a request that gets you a worksheet like it.',
    pageAlt: 'Worksheet “{title}”, page {page}',
    view: 'View',
    word: 'Word file',
    pdf: 'PDF',
    request: 'A request that gets you one like it',
    pages: 'pages',
    items: {
      'hedgehog': {
        title: 'The Hedgehog in Fall', subject: 'Science', topic: 'the hedgehog in fall', grade: 'grade 3',
        request: 'A science worksheet for grade 3 about the hedgehog in fall: a short gap text with a picture, true or false, a box to remember and writing lines. At the end the children assess themselves.'
      },
      'solids': {
        title: 'Geometric Solids', subject: 'Math', topic: 'geometric solids', grade: 'grade 4',
        request: 'Geometric solids for grade 4: six solids to name, a table for faces, edges and corners, and a town made of solids to color in.'
      },
      'fable': {
        title: 'The Fox and the Grapes', subject: 'English', topic: 'the fable of the fox', grade: 'grade 6',
        request: 'Retell the fable of the fox and the grapes for grade 6, with line numbers. Add three multiple-choice questions, an explanation of what a fable is, and two writing tasks with lines.'
      },
      'water-cycle': {
        title: 'The Water Cycle', subject: 'Geography', topic: 'the water cycle', grade: 'grade 5',
        request: 'Create a worksheet about the water cycle for grade 5: gap text, matching terms, a box to remember and a question that asks for an explanation. With a solution sheet, please.'
      },
      'negative-numbers': {
        title: 'Negative Numbers', subject: 'Math', topic: 'negative numbers', grade: 'grade 6',
        request: 'Negative numbers for grade 6: a number line with gaps, a temperature chart of a winter’s day with questions, comparing numbers and reading points in the coordinate plane.'
      },
      'school-day': {
        title: 'My school day', subject: 'English as a foreign language', topic: 'a school day', grade: 'beginners',
        request: 'English for beginners: a sheet about the school day in the simple present. Gap text with the verbs, the rule with the s, matching questions and answers, then a short interview. With solutions.'
      },
      'ohms-law': {
        title: 'Ohm’s Law', subject: 'Physics', topic: 'Ohm’s law', grade: 'grade 8',
        request: 'Ohm’s law for grade 8, in black and white: a sheet to analyze measurements, with the values in a table, an empty coordinate system, the formula and a calculation on squared paper.'
      },
      'class-diagram': {
        title: 'Classes and Inheritance', subject: 'Computer science', topic: 'class diagrams', grade: 'grade 11',
        request: 'Computer science, grade 11: a class diagram of a library with gaps to fill in and one missing inheritance. Add a question on the terms and space for Java code. With the solution, please.'
      },
      'ode-to-joy': {
        title: 'Ode to Joy', subject: 'Music', topic: 'the Ode to Joy', grade: 'grade 5',
        request: 'Music in grade 5: the Ode to Joy with notes and the original German words for singing, an exercise on note names, four statements to check and empty staves for a melody of their own.'
      }
    }
  },
  how: {
    title: 'Three steps to your first worksheet',
    need: 'You need Euro-Office, Nextcloud Office or Microsoft Word on your computer. Open the program once before you start. You have none of them yet?',
    get: 'Download Nextcloud Office for free',
    steps: [
      { title: 'Install the app', text: 'Download the app for your computer and open it. It adds the assistant to Euro-Office and Nextcloud Office by itself. For Word you click once on **Einrichten** (set up).' },
      { title: 'Connect your AI', text: 'In the app, click **Verbinden** (connect) next to your AI program. You need no special key and no contract with us.' },
      { title: 'Let it write', text: 'Open a document and then the assistant in it, in Euro-Office under **Plugins**, in Word under **Home**. Then tell your AI what you need. The worksheet takes shape in front of you, and Ctrl+Z takes everything back.' }
    ],
    alts: [
      'The Worksheet Assistant app, page “Übersicht” (overview): office program and AI are connected',
      'The app, page “KI verbinden” (connect AI): a list of AI programs with a button to connect each of them',
      'Euro-Office with a worksheet about the water cycle, next to it the assistant'
    ],
    note: 'The app is in German for now. The assistant in the document speaks German and English, and your AI writes worksheets in any language.'
  },
  programs: {
    title: 'It works where you write',
    text: 'One of these programs is enough.',
    head: ['Your program', 'What you need for it', 'How you talk to the AI'],
    rows: [
      ['Euro-Office or Nextcloud Office on your computer', 'The app for Windows, macOS or Linux.', 'In your AI program.'],
      ['Microsoft Word', 'The app for Windows or macOS and Word 2021 or later, also from Microsoft 365.', 'In your AI program.'],
      ['Nextcloud in the browser', 'Nothing to install: your school sets up the assistant once, and you sign in with your Nextcloud account.', 'In the chat next to the document or in your AI program.']
    ],
    ai: 'Connected with one click, as programs on your computer:',
    aiOther: 'Other AI programs that can connect to tools (MCP) get an address to copy.'
  },
  kit: {
    title: 'Everything that fits on a sheet',
    text: 'More than 40 building blocks that the AI combines to match your request. You edit texts, tables and formulas right in the document, and pictures, diagrams and music through the assistant.',
    groups: {
      tasks: {
        label: 'Tasks and puzzles',
        text: 'Gap texts with a word bank, multiple choice, true or false, matching, reading texts with line numbers, writing lines, boxes to remember, tip cards and grading tables. Crosswords and word searches are calculated, so they can always be solved.',
        alt: 'Tasks on a worksheet: a crossword with clues and a word search with a list of words'
      },
      graphics: {
        label: 'Math and drawing',
        text: 'Number lines, coordinate systems, column, line and pie charts, mind maps, squared paper and real formulas. Axes and values are correct because they are drawn from the numbers.',
        alt: 'Math tasks: a number line with gaps, a column chart, a coordinate system with a triangle and a formula'
      },
      solids: {
        label: 'Geometric solids',
        text: 'Cubes, cuboids, spheres, cylinders, cones, pyramids and prisms, one at a time or as a whole town. To color in, in color, or as an oblique drawing with dashed edges.',
        alt: 'A town of geometric solids, in color at the top and as a coloring picture below'
      },
      pictures: {
        label: 'Pictures',
        text: 'Simple drawings for primary school and special education, free photos, and pictures from your own folder. Who made the picture is printed below it automatically.',
        alt: 'Worksheet “Animals in the forest” with pictures of six animals and their names in colored syllables'
      },
      diagrams: {
        label: 'Computer science',
        text: 'Class, sequence, state and activity diagrams, automata, structograms, flowcharts and ER diagrams. Each of them also with gaps to fill in and with a solution.',
        alt: 'Class diagram of bank accounts with gaps to fill in, below it a structogram'
      },
      music: {
        label: 'Music',
        text: 'Melodies with lyrics and empty staves. You can also write music without any AI, with templates and a preview.',
        alt: 'The round “Are you sleeping” in four staves with lyrics, below it an empty staff'
      }
    }
  },
  designs: {
    title: 'One worksheet, three designs',
    text: 'Fonts, colors and spacing always match, even when you add tasks later.',
    themes: [
      { title: 'Classic', text: 'Black and white and easy on toner, for copies and tests.' },
      { title: 'Modern', text: 'Clear type with a blue accent, for secondary school.' },
      { title: 'Primary school', text: 'Large type, plenty of space and friendly colors.' }
    ],
    alt: 'The worksheet “The Hedgehog in Fall” in the design “{theme}”'
  },
  data: {
    title: 'What happens to your texts',
    items: [
      { title: 'The assistant runs on your computer', text: 'It needs no account and sends us nothing. It only goes online to look for new versions and when the AI searches for pictures. In Word it also loads a component from Microsoft. With Nextcloud in the browser, it runs on your school’s server instead.' },
      { title: 'Your AI reads the open document', text: 'That is the only way it can edit it. The rules of your AI provider apply. So keep names and grades of your students out of the document.' },
      { title: 'It also works without an online AI', text: 'With an AI model on your own computer, for example in LM Studio, your texts stay on the device. Only the search words for pictures go online, and you can switch that off in the app.' }
    ]
  },
  download: {
    title: 'Download the app',
    text: 'Free and open source. Version {version}.',
    appleChip: 'Apple chip',
    intel: 'Intel processor',
    windowsHint: 'Windows shows a warning at the first start because the app is not signed yet. Click **More info** and then **Run anyway**.',
    macHint: 'Most Macs from late 2020 on have an Apple chip. You can check in the Apple menu under **About This Mac**.',
    linuxHint: 'Make the AppImage executable before you start it for the first time.',
    arm: 'For ARM processors:',
    notes: [
      'In the list of programs the app is called **Worksheet Assistant**.',
      'The app tells you about new versions and installs them at the click of a button. Only the packages for Debian and Ubuntu have to be downloaded again.'
    ],
    server: 'Do you want to set up the assistant for a whole school in Nextcloud? Here is how.'
  },
  faq: {
    title: 'Common questions',
    items: [
      {
        label: 'What does it cost?',
        content: 'The assistant is free. You bring your own AI program. Whether your plan there lets you connect tools is up to the provider.'
      },
      {
        label: 'Can I still change a finished worksheet?',
        content: 'Yes, like any other document. Or you tell the AI what should be different: “Reword task 1 for grade 3” or “Turn task 2 into a gap text”. It then changes only this part. Diagrams, solids and staves can be adjusted later in the same way.'
      },
      {
        label: 'Do I get a solution sheet?',
        content: 'Yes, if you ask for it. The solution is then on a page of its own with the same layout, for gap texts, puzzles, multiple choice and diagrams.'
      },
      {
        label: 'May I use the pictures?',
        content: 'The drawings by ARASAAC are free for non-commercial use, which includes teaching. Photos from Wikimedia Commons have free licenses. Name and license are printed below the picture automatically. You are responsible for pictures from your own folder.'
      },
      {
        label: 'The button in Word has disappeared. What now?',
        content: 'Some versions of Word no longer show it after a restart. You find the Worksheet Assistant again under **Home** and then **Add-ins**. The app has to be running.'
      },
      {
        label: 'What has it been tested with?',
        content: 'In the real Euro-Office, on a computer with Linux and in the browser with Nextcloud. The app is also built and checked automatically for Windows and macOS. Microsoft Word is new and has only been tested in a simulation so far. If something is wrong there, please report it on GitHub.'
      },
      {
        label: 'Who is behind it?',
        content: 'An open source project under the MIT license. You find the source code on GitHub.'
      }
    ]
  },
  server: {
    meta: {
      title: 'Worksheet Assistant for schools: setup in Nextcloud',
      description: 'How to set up the Worksheet Assistant for a whole school in Nextcloud: a small server, one command for the plugin, sign-in with the Nextcloud account.'
    },
    title: 'For the whole school in Nextcloud',
    text: 'This page is for the people who run Nextcloud. Once it is set up, teachers open a document in the browser, click **Sign in with Nextcloud** and get started.',
    nextcloud: {
      title: 'Nextcloud AIO',
      text: 'You need a Nextcloud with Euro-Office, a name for the server (for example `worksheets.example.org`) and, if you want the chat in the document, a key from an AI provider.',
      steps: [
        { title: 'Start the server', text: 'It keeps the AI key, searches for pictures and connects AI programs with the documents. With `AUTH_MODE=nextcloud` everybody signs in with their Nextcloud account. Make it available over HTTPS, including WebSockets. If you do not want the chat, enter `LLM_PROVIDER=none`; otherwise it does not start without a key.', codeLabel: 'On the server' },
        { title: 'Install the plugin', text: 'The script copies the plugin into the Euro-Office container. With `--watch` it puts the plugin back after every update of Nextcloud AIO. With `--server` the address is already filled in, so nobody has to know it.', codeLabel: 'On the AIO server' },
        { title: 'Try it out', text: 'Open a document, then **Plugins**, **Worksheet Assistant** and **Sign in with Nextcloud**. Teachers put their own pictures into the folder `Arbeitsblatt-Bilder` in their Nextcloud.' }
      ]
    },
    own: {
      title: 'Your own Document Server',
      text: 'Without Nextcloud AIO you start Euro-Office and the server together. This also works without any Nextcloud, with a shared access code.',
      steps: [
        { title: 'Build the plugin', text: 'This writes the address of your server into the plugin. Repeat this step for every new version.', codeLabel: 'Terminal' },
        { title: 'Start Euro-Office and the server', text: 'The folder `deploy/` contains both. Make both addresses available over HTTPS, including WebSockets. Then enter the Document Server in Nextcloud as an external server, with the same `JWT_SECRET`.', codeLabel: 'Terminal' },
        { title: 'Sign in', text: 'With Nextcloud as above. Without Nextcloud the plugin asks once for the access code that you have set as `PROXY_TOKEN` (at least 16 characters).' }
      ]
    },
    assistants: {
      title: 'Your own AI instead of the chat',
      text: 'Teachers can connect their AI program with the documents in Nextcloud. The guide is in the document under **Own AI**.',
      steps: [
        { title: 'Allow it once', text: 'In the administration settings of Nextcloud, under **Security**, create an OAuth 2.0 client with the redirect address `https://worksheets.example.org/oauth/callback`. Enter its ID and secret as `NEXTCLOUD_OAUTH_CLIENT_ID` and `NEXTCLOUD_OAUTH_CLIENT_SECRET` in the `.env` and run the last command for starting the server again.' },
        { title: 'Claude, ChatGPT and Le Chat', text: 'Add the address shown there as a custom connector and sign in with the Nextcloud account. Everybody only reaches their own open documents.' },
        { title: 'Claude Code and other programs with MCP', text: 'The same address, signed in with the Nextcloud account. Without the setup in step 1 an app password works, see the README.', codeLabel: 'Claude Code' }
      ]
    },
    faq: {
      title: 'Questions about the setup',
      items: [
        {
          label: 'Which AI can the chat in the document use?',
          content: 'Mistral as a provider in the EU (the default), OpenAI, Anthropic, any OpenAI-compatible interface or your own model with Ollama. Or none at all (`LLM_PROVIDER=none`): then teachers work with their own AI program.'
        },
        {
          label: 'Which data goes to the AI?',
          content: 'With every request in the chat, the conversation so far and the outline of the document with its texts. The server stores neither conversations nor documents. If nothing may leave the school, use your own model.'
        },
        {
          label: 'How do you take access away from a program?',
          content: 'In Nextcloud under **Settings**, **Security**, **Devices & sessions**. Access for AI programs can also be switched off in the document at any time.'
        },
        {
          label: 'What does the server need?',
          content: 'Very little: it runs as a Docker container with about 30 MB of memory.'
        },
        {
          label: 'Has the connection with hosted AI programs been tested?',
          content: 'Sign-in and all tools are tested automatically. Claude, ChatGPT and Le Chat in the browser have not been tested yet with an installation that is reachable from the internet.'
        }
      ]
    },
    readme: 'All settings in the README'
  },
  footer: {
    license: 'Worksheet Assistant, MIT license.',
    uses: 'Contains abcjs, dagre and qrcode-generator (MIT) and the ONLYOFFICE plugin SDK (AGPL-3.0).',
    pictures: 'Drawings: Sergio Palao, ARASAAC, CC BY-NC-SA.',
    source: 'Source code on GitHub',
    releases: 'All versions',
    changes: 'What’s new?',
    imprint: 'Legal notice',
    privacy: 'Privacy',
    copy: 'Copy',
    copied: 'Copied'
  }
}

export default en
