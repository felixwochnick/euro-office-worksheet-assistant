import type { ExampleId } from '~/content/types'
import files from '~/content/example-files.json'

interface SheetFiles { pages: number, docx: number, pdf: number }
interface Excerpt { width: number, height: number }

/** The files in public/examples/: German worksheets on the German pages, English ones on all others. */
export function useSheets() {
  const { locale } = useI18n()
  const base = useRuntimeConfig().app.baseURL
  return computed(() => {
    const language = locale.value === 'de' ? 'de' : 'en'
    const list = files[language] as Record<string, SheetFiles | Excerpt>
    const url = (file: string) => `${base}examples/${language}/${file}`
    return {
      language,
      pages: (id: ExampleId) => (list[id] as SheetFiles).pages,
      page: (id: ExampleId, page: number, small = false) => url(`${id}-${page}${small ? '-s' : ''}.webp`),
      file: (id: ExampleId, type: 'docx' | 'pdf') => ({ url: url(`${id}.${type}`), size: `${Math.round((list[id] as SheetFiles)[type] / 1024)} KB` }),
      excerpt: (id: string) => ({ src: url(`${id}.webp`), ...(list[id] as Excerpt) })
    }
  })
}
