import { useRef, type ComponentProps } from 'react'
import { ActivityFeed, type Activity, type ActivityFeedHandle, type ActivityFeedProps } from '@/components/ui/activity-feed'
import { request } from '../fake-server'
import { buttonClass, Icon } from '../ui'
import type { Doc, Props } from './types'

const HOUR = 60
const DAY = 24 * HOUR

// Always as long ago, so there is something from today and from the days before.
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const entry = (id: string, who: string, text: string, minutes: number, more?: Partial<Activity>): Activity => ({ id, who, text, at: ago(minutes), ...more })

const rocket = <Icon path="M5 15c-1 1-1.500 4-1.500 4s3-.500 4-1.500M9 12a14 14 0 0 1 10.500-8.500A14 14 0 0 1 11 14zM9 12l-4-.500L8 8h3M11 14l.500 4L15 15v-3" />

const pages: Record<string, () => { entries: Activity[]; next?: string }> = {
  first: () => ({
    entries: [
      entry('a1', 'Hana', 'archived the page Old prices', 4, { undoable: true }),
      entry('a2', 'Bruno', 'sent invoice 1042 to Casa Verde', 26),
      entry('a3', 'Release 2.4', 'went live', 95, { icon: rocket }),
      entry('a4', 'Chiara', 'moved Lisbon guide to In review', DAY + 20, { undoable: true }),
      entry('a5', 'Ada', 'invited Goran to the project', DAY + 3 * HOUR),
    ],
    next: 'older',
  }),
  older: () => ({
    entries: [
      entry('a6', 'Farah', 'set the goal for June to ten guides', 3 * DAY),
      entry('a7', 'Goran', 'uploaded 14 photos of Porto', 3 * DAY + 90),
      entry('a8', 'Hana', 'created the project', 6 * DAY),
    ],
  }),
}

const incoming = [
  ['Goran', 'commented on Checkout'],
  ['Ada', 'finished Home page'],
  ['Farah', 'replied to order 2210'],
  ['Bruno', 'refunded order 2198'],
] as const

const load = (cursor = 'first') => request().then(() => pages[cursor]!())

function Live() {
  const feed = useRef<ActivityFeedHandle>(null)
  const count = useRef(0)
  return (
    <div>
      <ActivityFeed ref={feed} label="Activity" load={load} onUndo={request} />
      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={() => {
            const [who, text] = incoming[count.current % incoming.length]!
            feed.current?.receive(entry(`live-${count.current++}`, who, text, 0))
          }}
          className={buttonClass}
        >
          Something happens
        </button>
      </div>
    </div>
  )
}

const props: Props<ActivityFeedProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'The title of the card.' },
  load: { type: '(cursor, signal) => Promise<{ entries, next? }>', required: true, text: 'Gets a page, newest first. The first call has no cursor, and leaving out next ends the list. An entry is { id, who, text, at, icon?, undoable? }. If it rejects it is tried once more.' },
  onUndo: { type: '(entry) => unknown', text: 'Undoes an entry that is undoable. It is crossed out at once. If this rejects it is tried once more, and then the entry goes back.' },
  ref: { type: 'Ref<ActivityFeedHandle>', text: 'For what happens while the page is open: ref.current.receive(entry). It waits behind the pill.' },
  locale: { type: 'string', default: '"en"', text: 'For the days and the times.' },
  newText: { type: '(count) => string', default: '"3 new"', text: 'The pill.' },
  olderText: { type: 'string', default: '"Show older"', text: 'The button at the end.' },
  undoText: { type: 'string', default: '"Undo"', text: 'The button on an entry.' },
  undoneText: { type: 'string', default: '"Undone"', text: 'After the time of an entry that was undone.' },
  undoErrorText: { type: 'string', default: '"Couldn’t undo it."', text: 'In the same place, when it had to go back.' },
  emptyText: { type: 'string', default: '"Nothing has happened yet."', text: 'When the first page is empty.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'Before the way to try again.' },
  retryText: { type: 'string', default: '"Try again"', text: 'That button.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Activity feed',
  icon: 'M5 5v14M5 7h.010M5 12h.010M5 17h.010M10 7h10M10 12h7M10 17h9',
  text: 'Who did what, and when. News waits behind a pill while you read, so the list never moves under your eyes.',
  waits: 'News waits in a pill',
  fails: 'Keeps the list, offers a retry',
  undone: 'Undo on the entry itself',
  code: `const feed = useRef<ActivityFeedHandle>(null)

<ActivityFeed
  ref={feed}
  label="Activity"
  load={(cursor, signal) => getActivity({ cursor, signal })}
  onUndo={(entry) => undoActivity(entry.id)}
/>

// From your socket:
feed.current?.receive(entry)`,
  Demo: Live,
  props,
  rest: 'It also takes every prop of a section. It is 28rem tall: change that with className.',
  examples: [
    { title: 'Things, not people', text: 'An icon takes the place of the initials.', code: '{ id: "a3", who: "Release 2.4", text: "went live", at, icon: <RocketIcon /> }', Demo: () => <ActivityFeed label="Releases" className="h-64" load={() => request().then(() => ({ entries: [entry('r3', 'Release 2.4', 'went live', 95, { icon: rocket }), entry('r2', 'Release 2.3', 'went live', 5 * DAY, { icon: rocket }), entry('r1', 'Release 2.2', 'was rolled back', 9 * DAY, { icon: <Icon path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /> })] }))} /> },
    { title: 'A quiet day', text: 'The first thing to come in shows at once, with nobody to disturb.', code: 'emptyText="No visits from the team today."', Demo: () => <ActivityFeed label="Team" className="h-48" load={() => request().then(() => ({ entries: [] }))} emptyText="No visits from the team today." /> },
  ],
}
