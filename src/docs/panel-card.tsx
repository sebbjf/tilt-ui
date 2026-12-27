import type { ComponentProps } from 'react'
import { PanelCard, type PanelCardProps } from '@/components/ui/panel-card'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

type Page = { path: string; visits: number }

const pages: Page[] = [
  { path: '/guides/lisbon', visits: 1840 },
  { path: '/pricing', visits: 1212 },
  { path: '/guides/porto', visits: 905 },
  { path: '/about', visits: 377 },
]

const props: Props<PanelCardProps<Page[]>, ComponentProps<'section'>> = {
  title: { type: 'string', required: true, text: 'Also the button that folds it, with foldable.' },
  description: { type: 'string', text: 'A line under the title.' },
  actions: { type: 'ReactNode', text: 'Buttons or a menu at the end of the title. They go below it when there is no room.' },
  footer: { type: 'ReactNode', text: 'Small print at the bottom, such as a link to the full report.' },
  load: { type: '(signal) => Promise<Data>', text: 'Gets what the panel shows. If it rejects it is tried once more. It also adds the button to refresh. Change the key to load something else.' },
  children: { type: 'ReactNode | (data) => ReactNode', text: 'What goes inside. With load, a function that gets the data.' },
  height: { type: 'number', default: '160', text: 'Room kept for the content in px while it loads. Set it to about the height of what will come, so nothing jumps.' },
  isEmpty: { type: '(data) => boolean', text: 'Says when there is nothing to show. If left out, an empty array or null.' },
  foldable: { type: 'boolean', default: 'false', text: 'The title folds the panel shut.' },
  defaultOpen: { type: 'boolean', default: 'true', text: 'Whether a foldable panel starts open.' },
  locale: { type: 'string', default: '"en"', text: 'For the time of the last update.' },
  updatedText: { type: '(ago) => string', default: '"Updated 2 min. ago"', text: 'At the bottom. It gets the time and stays up to date.' },
  refreshText: { type: 'string', default: '"Refresh"', text: 'The name of the refresh button.' },
  emptyText: { type: 'string', default: '"Nothing here yet."', text: 'When it loaded and there was nothing.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'In the middle the first time. After that, at the bottom, and the old content stays.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

const chip = 'flex h-8 items-center rounded-full bg-secondary px-3 text-sm font-medium transition-colors hover:bg-accent pointer-coarse:h-11'

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Panel card',
  icon: 'M4 5h16v14H4zM4 10h16M7 7.500h4M8 14h8',
  text: 'The plain card for everything else in a dashboard. It loads what goes inside, refreshes it in place and says how old it is.',
  waits: 'Old content stays, dimmed',
  fails: 'Keeps it, offers a retry',
  code: `<PanelCard
  title="Top pages"
  description="Last 7 days"
  height={176}
  load={(signal) => getTopPages({ signal })}
>
  {(pages) => <PageList pages={pages} />}
</PanelCard>`,
  Demo: () => (
    <PanelCard title="Top pages" description="Last 7 days" height={176} load={() => request().then(() => pages)}>
      {(loaded) => (
        <ul>
          {loaded.map(({ path, visits }) => (
            // The bar behind each row is its share of the first one.
            <li key={path} className="relative flex h-11 items-center justify-between gap-3 px-3">
              <span aria-hidden="true" style={{ width: `${(visits / loaded[0]!.visits) * 100}%` }} className="absolute inset-y-0.5 left-0 rounded-xl bg-secondary" />
              <span className="relative truncate font-medium">{path}</span>
              <span className="relative text-muted-foreground tabular-nums">{visits.toLocaleString('en')}</span>
            </li>
          ))}
        </ul>
      )}
    </PanelCard>
  ),
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    {
      title: 'Folded away',
      text: 'With something that is already there, a button of its own and a footer. Press the title.',
      code: '<PanelCard\n  title="Goals"\n  foldable\n  defaultOpen={false}\n  actions={<AddButton />}\n  footer="Set by Farah"\n>',
      Demo: () => (
        <PanelCard title="Goals" foldable defaultOpen={false} actions={<button type="button" className={chip}>Add</button>} footer="Set by Farah in January">
          <p className="leading-6 text-muted-foreground">Ten city guides by June, and half of the visits from search.</p>
        </PanelCard>
      ),
    },
    {
      title: 'Nothing in it',
      text: 'An empty list says so, and keeps the same height.',
      code: 'load={(signal) => getRefunds({ signal })}\nemptyText="No refunds this week."',
      Demo: () => <PanelCard title="Refunds" height={96} load={() => request().then((): Page[] => [])} emptyText="No refunds this week." />,
    },
  ],
}
