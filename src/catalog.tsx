// Every component, from its file in docs/. A new file there shows up by itself.
import { groups, type Doc } from './docs/types'

const files = import.meta.glob<Doc>('./docs/*.tsx', { eager: true, import: 'doc' })

export const catalog: Record<string, Doc> = Object.fromEntries(Object.entries(files).map(([path, doc]) => [path.slice('./docs/'.length, -'.tsx'.length), doc]))

/** The names under each heading, from A to Z. A heading with nothing under it is left out. */
export const grouped = Object.entries(groups).map(([title, text]) => ({
  title,
  text,
  names: Object.keys(catalog).filter((name) => catalog[name]!.group === title).sort(),
})).filter((group) => group.names.length)

export const names = grouped.flatMap((group) => group.names)

/** At the top of the landing, in this order. Each needs a `dare`. */
export const featured = ['undo-list', 'photo-folder', 'prompt-box', 'hold-button', 'status-pill', 'file-queue']
