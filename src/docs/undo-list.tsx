import { UndoList, type UndoListProps } from '@/components/ui/undo-list'
import { UndoDemo } from '../demos'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const props: Props<UndoListProps> = {
  label: { type: 'string', required: true, text: 'Names the list for screen readers.' },
  defaultItems: { type: '{ id, title, description?, icon? }[]', required: true, text: 'The rows at the start. Change the key to load new ones.' },
  onCommit: { type: '(ids) => unknown', required: true, text: 'Runs when the time to undo is over, or when the person leaves the page. Rejecting puts the rows back. Pass keepalive: true to its fetch, or the browser may cancel it as the page closes.' },
  duration: { type: 'number', default: '5000', text: 'Time to undo, in ms. Hover and focus pause it.' },
  actionText: { type: 'string', default: '"Archive"', text: 'The button on each row.' },
  undoText: { type: 'string', default: '"Undo"', text: 'The button that brings rows back.' },
  removedText: { type: '(items) => string', text: 'What the undo bar says.' },
  emptyText: { type: 'string', default: '"Nothing left here"', text: 'Shown when no rows are left.' },
  errorText: { type: 'string', default: '"Couldn’t archive, so everything is back."', text: 'Shown when onCommit rejects.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Undo list',
  dare: 'Archive a few. Change your mind.',
  icon: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  text: 'Rows leave at once and are archived later. One press of Undo brings them all back.',
  waits: 'Sends after 5 seconds',
  fails: 'Rows return',
  undone: 'One Undo for all',
  keys: [['Enter', 'Archives the row'], ['Ctrl Z', 'Brings the rows back']],
  code: `<UndoList
  label="Inbox"
  defaultItems={messages}
  onCommit={(ids) => archive(ids)}
/>`,
  Demo: UndoDemo,
  props,
  rest: 'It also takes className.',
  examples: [
    { title: 'Any action', text: 'Change the words and it works for whatever takes a row away.', code: 'actionText="Mark done"\nremovedText={(items) => `${items.length} done`}', Demo: () => <div className="min-h-64"><UndoList label="Tasks" defaultItems={[{ id: 'a', title: 'Reply to Hana' }, { id: 'b', title: 'Book the train' }, { id: 'c', title: 'Water the plants' }]} actionText="Mark done" removedText={(items) => `${items.length} done`} emptyText="All done" onCommit={request} /></div> },
    { title: 'More time', text: 'Ten seconds to change your mind. Hovering over the bar stops the clock.', code: 'duration={10_000}', Demo: () => <div className="min-h-64"><UndoList label="Devices" duration={10_000} defaultItems={[{ id: 'a', title: 'Work laptop', description: 'Active now' }, { id: 'b', title: 'Old phone', description: 'Last seen in May' }]} actionText="Sign out" removedText={(items) => (items.length === 1 ? `${items[0]!.title} signed out` : `${items.length} signed out`)} emptyText="No devices" onCommit={request} /></div> },
  ],
}
