import { LoadMore, type LoadMoreProps } from '@/components/ui/load-more'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

type Entry = { id: number; who: string; what: string }

const names = ['Ada Moreno', 'Bruno Salas', 'Chiara Conti', 'Dafne Ruiz', 'Farah Aziz', 'Hana Sato']
const actions = ['opened a pull request', 'left a comment', 'merged the branch', 'closed an issue', 'uploaded two files']
const entries: Entry[] = Array.from({ length: 12 }, (_, id) => ({ id, who: names[id % names.length]!, what: actions[id % actions.length]! }))

const page = (cursor = 0, size = 4) => ({ items: entries.slice(cursor, cursor + size), next: cursor + size < entries.length ? cursor + size : null })

function row({ who, what }: Entry) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-2">
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-medium">
        {who.split(' ').map((part) => part[0]).join('')}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{who}</span>
        <span className="block truncate text-muted-foreground">{what}</span>
      </span>
    </div>
  )
}

const getKey = (entry: Entry) => entry.id

const load = (cursor?: number) => request().then(() => page(cursor))

function Demo() {
  return (
    <div className="h-80 overflow-y-auto overscroll-contain p-1">
      <LoadMore<Entry, number> label="Activity" loadPage={load} renderItem={row} getKey={getKey} />
    </div>
  )
}

function Auto() {
  return (
    <div className="h-64 overflow-y-auto p-1">
      <LoadMore<Entry, number> auto label="Endless activity" loadPage={load} renderItem={row} getKey={getKey} />
    </div>
  )
}

function Empty() {
  return (
    <div className="min-h-24">
      <LoadMore<Entry, number> label="Mentions" skeletonCount={1} loadPage={() => request().then(() => ({ items: [] }))} renderItem={row} getKey={getKey} emptyText="Nobody has mentioned you yet" />
    </div>
  )
}

const props: Props<LoadMoreProps<Entry, number>> = {
  label: { type: 'string', required: true, text: 'Names the list for screen readers.' },
  loadPage: { type: '(cursor, { signal }) => Promise<{ items, next? }>', required: true, text: 'Gets no cursor for the first page. Leave next out, or null, on the last one. Rejecting keeps what is loaded and offers a retry.' },
  renderItem: { type: '(item) => ReactNode', required: true, text: 'Draws one row.' },
  getKey: { type: '(item) => Key', required: true, text: 'A stable key for each item.' },
  auto: { type: 'boolean', default: 'false', text: 'Also loads when the end comes into view. The button stays.' },
  rowHeight: { type: 'number', default: '57', text: 'Height of the skeleton rows in px. After the first page a real row is measured.' },
  skeletonCount: { type: 'number', default: '3', text: 'How many skeleton rows stand for a page.' },
  moreText: { type: 'string', default: '"Load more"', text: 'The button.' },
  loadingText: { type: 'string', default: '"Loading"', text: 'The button while a page is on its way.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button after a failure.' },
  errorText: { type: 'string', default: '"Couldn’t load more."', text: 'Shown next to the retry.' },
  endText: { type: 'string', default: '"You’ve reached the end"', text: 'Shown after the last page.' },
  emptyText: { type: 'string', default: '"Nothing here yet"', text: 'Shown when there is nothing at all.' },
  loadedText: { type: '(count) => string', text: 'Announced after each page.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Load more',
  icon: 'M5 5h14M5 10h14M12 13v7m-4-4 4 4 4-4',
  text: 'A list that fetches page after page, by button or on scroll. If a page fails, what is loaded stays.',
  waits: 'Skeleton rows',
  fails: 'Retries, keeps the rows',
  keys: [['Enter', 'Loads and moves to the new rows']],
  code: `<LoadMore
  label="Activity"
  loadPage={(cursor, { signal }) => getActivity(cursor, signal)}
  getKey={(entry) => entry.id}
  renderItem={(entry) => <Row entry={entry} />}
/>`,
  Demo,
  props,
  rest: 'It also takes className.',
  examples: [
    { title: 'On scroll', text: 'Reaching the end loads the next page. Scroll to see it.', code: 'auto', Demo: Auto },
    { title: 'Nothing yet', text: 'An empty first page shows a message and no button.', code: 'emptyText="Nobody has mentioned you yet"', Demo: Empty },
  ],
}
