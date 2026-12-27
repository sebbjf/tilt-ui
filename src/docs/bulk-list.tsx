import { useRef } from 'react'
import { BulkList, type BulkListProps } from '@/components/ui/bulk-list'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const mail = [
  { id: 'a', title: 'Your booking in Lisbon', description: 'Three nights, breakfast included' },
  { id: 'b', title: 'Notes from Monday', description: 'Chiara shared a document' },
  { id: 'c', title: 'Invoice for November', description: 'Paid on the 28th' },
  { id: 'd', title: 'New sign-in', description: 'Work laptop, Madrid' },
  { id: 'e', title: 'The photos from Saturday', description: 'Hana sent 24 pictures' },
]

const send = () => request().then(() => [])

/** One file is not ready the first time, so there is something to retry. */
function Partly() {
  const tries = useRef(0)
  return (
    <div className="min-h-56">
      <BulkList
        label="Files"
        defaultItems={[
          { id: 'cover', title: 'lisbon-cover.svg', description: '820 KB' },
          { id: 'budget', title: 'budget-2027.pdf', description: '2.3 MB' },
          { id: 'notes', title: 'meeting-notes.md', description: '18 KB' },
        ]}
        actions={[{ id: 'move', label: 'Move' }]}
        onAction={async (ids) => {
          await request()
          return ids.includes('budget') && tries.current++ === 0 ? [{ id: 'budget', reason: 'Ada has it open.' }] : []
        }}
        emptyText="All moved"
      />
    </div>
  )
}

const props: Props<BulkListProps> = {
  label: { type: 'string', required: true, text: 'Names the list for screen readers.' },
  defaultItems: { type: '{ id, title, description? }[]', required: true, text: 'The rows at the start. Change the key to load new ones.' },
  onAction: { type: '(ids, action) => Promise<{ id, reason? }[] | void>', required: true, text: 'Does the action to the picked rows. Resolve with the ones that failed, and the rest leave. Rejecting means that they all failed.' },
  actions: { type: '{ id, label, icon? }[]', default: '[{ id: "archive", label: "Archive" }]', text: 'The buttons, for what takes rows off the list. Two short ones fit on a phone.' },
  selectAllText: { type: 'string', default: '"Select all"', text: 'The checkbox at the top.' },
  selectedText: { type: '(count) => string', text: 'Next to it, once something is picked.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button while only refused rows are picked.' },
  doneText: { type: '(count) => string', text: 'Announced when rows have gone.' },
  failedText: { type: '(count) => string', text: 'Takes the place of the count after a failure.' },
  reasonText: { type: 'string', default: '"That didn’t work. Try again."', text: 'On a row that failed without a reason of its own.' },
  emptyText: { type: 'string', default: '"Nothing left here"', text: 'Shown when no rows are left.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Bulk list',
  icon: 'm3 6 1.5 1.5L7.5 4.5M3 13l1.5 1.5 3-3M3 20l1.5 1.5 3-3M12 6h9M12 13h9M12 20h9',
  text: 'Pick several rows and act on them together. What worked leaves, and what didn’t stays picked and says why.',
  waits: 'Rows dim, nothing moves',
  fails: 'Keeps only what failed',
  keys: [['Space', 'Picks the row'], ['Shift click', 'Picks all the rows between']],
  code: `<BulkList
  label="Inbox"
  defaultItems={messages}
  actions={[
    { id: "archive", label: "Archive", icon: <Archive /> },
    { id: "delete", label: "Delete", icon: <Trash /> },
  ]}
  // Resolves with the ones that failed: [{ id, reason }]
  onAction={(ids, action) => updateMessages(ids, action)}
/>`,
  Demo: () => (
    <div className="min-h-80">
      <BulkList
        label="Inbox"
        defaultItems={mail}
        actions={[
          { id: 'archive', label: 'Archive', icon: <Glyph d="M3 4h18v4H3zM5 8v12h14V8M10 12h4" /> },
          { id: 'delete', label: 'Delete', icon: <Glyph d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13" /> },
        ]}
        onAction={send}
      />
    </div>
  ),
  props,
  rest: 'It also takes className. Give it a max height and the rows scroll under the bar.',
  examples: [
    { title: 'When some can’t', text: 'Select all and move them. One is refused the first time: it stays, with the reason and a retry.', code: 'onAction={async (ids) => {\n  const { refused } = await moveFiles(ids)\n  return refused // [{ id: "budget", reason: "Ada has it open." }]\n}}', Demo: Partly },
    { title: 'A long one', text: 'The rows scroll and the bar stays. Pick one, then hold Shift and pick another further down.', code: 'className="max-h-72"', Demo: () => <div className="min-h-72"><BulkList label="Tasks" className="max-h-72" defaultItems={Array.from({ length: 20 }, (_, i) => ({ id: `task-${i}`, title: `Task ${i + 1}` }))} actions={[{ id: 'done', label: 'Mark done' }]} emptyText="All done" onAction={send} /></div> },
  ],
}
