/** Texts of the website. `code` and **bold** are rendered as elements (components/RichText.vue). */

/** The example worksheets, in the order in which the website shows them (files: public/examples/). */
export const EXAMPLE_IDS = [
  'hedgehog', 'solids', 'fable', 'water-cycle', 'negative-numbers', 'school-day', 'ohms-law', 'class-diagram', 'ode-to-joy'
] as const
export type ExampleId = (typeof EXAMPLE_IDS)[number]

export interface Example {
  /** Name of the worksheet, also the name of the downloaded file. */
  title: string
  subject: string
  /** Both fill the gaps of the sentence in the hero ("… über {topic} für {grade}."). */
  topic: string
  grade: string
  /** What a teacher writes to the AI program. */
  request: string
}

/** What fits on a sheet, in this order (pictures: public/examples/<language>/kit-<id>.webp). */
export const KIT_IDS = ['tasks', 'graphics', 'solids', 'pictures', 'diagrams', 'music'] as const
export type KitId = (typeof KIT_IDS)[number]

export interface Item { title: string, text: string }
export interface Step extends Item { codeLabel?: string }
export interface Question { label: string, content: string }

export interface SiteContent {
  /** Name of the product in this language. */
  name: string
  meta: { title: string, description: string }
  nav: { examples: string, how: string, programs: string, download: string, faq: string, server: string, language: string }
  hero: {
    title: string
    /** The sentence around the two gaps. */
    before: string
    between: string
    after: string
    /** Heading of the word bank, and what it does (for screen readers). */
    bank: string
    bankHint: string
    text: string
    download: string
    more: string
  }
  /** The picture below the hero: the assistant connects the AI program and the office program (ConnectionFigure.vue). */
  connection: {
    title: string
    text: string
    ai: Item & { names: string }
    /** What the AI answers in the picture, after the sentence of the hero with the first example. */
    reply: string
    /** What the assistant does between the two. */
    assistant: string
    office: Item & { names: string }
  }
  examples: {
    title: string
    text: string
    /** Alt text of a page: {title}, {page}. */
    pageAlt: string
    view: string
    word: string
    pdf: string
    request: string
    pages: string
    /** The grade on its own ({grade}), where the form in the sentence of the hero does not fit. */
    level?: string
    items: Record<ExampleId, Example>
  }
  /** note: in which languages the app and the panel are (not needed in German) */
  how: {
    title: string
    /** Which office program has to be there, and the link for people without one. */
    need: string
    get: string
    steps: [Item, Item, Item]
    alts: [string, string, string]
    note?: string
  }
  programs: {
    title: string
    text: string
    head: [string, string, string]
    rows: [[string, string, string], [string, string, string], [string, string, string]]
    ai: string
    aiOther: string
  }
  kit: {
    title: string
    text: string
    groups: Record<KitId, { label: string, text: string, alt: string }>
  }
  designs: { title: string, text: string, themes: [Item, Item, Item], alt: string }
  data: { title: string, items: Item[] }
  download: {
    title: string
    text: string
    /** Labels of the two buttons for the Mac. */
    appleChip: string
    intel: string
    /** What to know before the first start, below the buttons of each system. */
    windowsHint: string
    macHint: string
    linuxHint: string
    /** Before the links to the packages for ARM. */
    arm: string
    notes: string[]
    server: string
  }
  faq: { title: string, items: Question[] }
  server: {
    meta: { title: string, description: string }
    title: string
    text: string
    nextcloud: { title: string, text: string, steps: [Step, Step, Step] }
    own: { title: string, text: string, steps: [Step, Step, Step] }
    assistants: { title: string, text: string, steps: [Step, Step, Step] }
    faq: { title: string, items: Question[] }
    readme: string
  }
  footer: { license: string, uses: string, pictures: string, source: string, releases: string, changes: string, imprint: string, privacy: string, copy: string, copied: string }
}
