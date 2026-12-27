import { SortableList, type SortableListProps } from '@/components/ui/sortable-list'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const plan = [
  { id: 'brief', title: 'Write the brief', description: 'Hana' },
  { id: 'sketch', title: 'Sketch the screens', description: 'Bruno' },
  { id: 'review', title: 'Review together', description: 'Thursday' },
  { id: 'ship', title: 'Ship it', description: 'Everyone' },
]

function Demo() {
  return (
    <div className="min-h-72">
      <SortableList label="This week" defaultItems={plan} onSave={request} />
    </div>
  )
}

function Short() {
  return (
    <SortableList
      label="Queue"
      defaultItems={[{ id: 'a', title: 'Harvest moon' }, { id: 'b', title: 'Slow river' }, { id: 'c', title: 'Night bus' }]}
      onSave={request}
      hintText="Put the songs in order."
      savingText="Updating queue"
      savedText="Queue updated"
    />
  )
}

const tile = (path: string) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
    <path d={path} />
  </svg>
)

function Icons() {
  return (
    <SortableList
      label="Sidebar"
      defaultItems={[
        { id: 'a', title: 'Home', icon: tile('M4 11l8-7 8 7v9H4z') },
        { id: 'b', title: 'Inbox', icon: tile('M4 5h16v14H4zM4 13h5l1 3h4l1-3h5') },
        { id: 'c', title: 'Calendar', icon: tile('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5') },
      ]}
      onSave={request}
    />
  )
}

const props: Props<SortableListProps> = {
  label: { type: 'string', required: true, text: 'Names the list for screen readers.' },
  defaultItems: { type: '{ id, title, description?, icon? }[]', required: true, text: 'The rows at the start. Change the key to load new ones.' },
  onSave: { type: '(ids) => unknown', required: true, text: 'Gets the new order. Saves never overlap and the last order wins. Rejecting puts the rows back and offers a retry.' },
  handleText: { type: '(title) => string', text: 'Names the handle of a row.' },
  hintText: { type: 'string', default: '"Drag a handle, or press Space on it."', text: 'Shown under the list until the first change.' },
  liftedText: { type: '(title, position, total) => string', text: 'Announced when a row is lifted with the keyboard.' },
  movedText: { type: '(title, position, total) => string', text: 'Announced on each step.' },
  droppedText: { type: '(title, position, total) => string', text: 'Announced when a row is dropped.' },
  cancelledText: { type: '(title) => string', text: 'Announced when a move is cancelled.' },
  savingText: { type: 'string', default: '"Saving order"', text: 'Shown while saving.' },
  savedText: { type: 'string', default: '"Order saved"', text: 'Shown when it worked.' },
  errorText: { type: 'string', default: '"Couldn’t save, so the order is back."', text: 'Shown when onSave rejects.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button that sends the order again.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Sortable list',
  icon: 'M8 7l4-4 4 4M12 3v18M8 17l4 4 4-4',
  text: 'Rows are dragged into a new order, by pointer or keyboard, and saved. If that fails, they glide back.',
  waits: 'Saves behind you',
  fails: 'Retries, then glides back',
  undone: 'Esc cancels a move',
  keys: [['Space', 'Lifts or drops'], ['↑ ↓', 'Moves the row'], ['Esc', 'Puts it back']],
  code: `<SortableList
  label="This week"
  defaultItems={tasks}
  onSave={(ids) => saveOrder(ids)}
/>`,
  Demo,
  props,
  rest: 'It also takes className.',
  examples: [
    { title: 'Custom text', text: 'Change the messages to fit what is being ordered.', code: 'savingText="Updating queue"\nsavedText="Queue updated"', Demo: Short },
    { title: 'With icons', text: 'Each row can carry a small icon before its title.', code: '{ id, title, icon: <HomeIcon /> }', Demo: Icons },
  ],
}
