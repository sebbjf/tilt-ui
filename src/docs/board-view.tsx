import type { ComponentProps } from 'react'
import { BoardView, type BoardCard, type BoardViewProps } from '@/components/ui/board-view'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const by = (who: string, when: string) => (
  <span className="flex items-center gap-2">
    <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-secondary text-[0.625rem] font-medium text-foreground">{who[0]}</span>
    {who}
    <span className="ml-auto tabular-nums">{when}</span>
  </span>
)

const columns = [
  { id: 'todo', title: 'To do', color: '#7c7c82' },
  { id: 'doing', title: 'In progress', color: '#6a4ce2', limit: 3 },
  { id: 'done', title: 'Done', color: '#00b894' },
]

const cards: BoardCard[] = [
  { id: 'about', column: 'todo', title: 'Rewrite the About page', description: 'Shorter, and with the new office.', meta: by('Ada', '18 Mar') },
  { id: 'refunds', column: 'todo', title: 'Refunds without an email', meta: by('Bruno', '20 Mar') },
  { id: 'porto', column: 'todo', title: 'Photos for the Porto guide', meta: by('Goran', '22 Mar') },
  { id: 'lisbon', column: 'doing', title: 'Lisbon guide', description: 'Two more places to eat.', meta: by('Chiara', '12 Mar') },
  { id: 'checkout', column: 'doing', title: 'Faster checkout', meta: by('Hana', '14 Mar') },
  { id: 'home', column: 'done', title: 'Home page', meta: by('Farah', '8 Mar') },
]

const props: Props<BoardViewProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the board, for screen readers.' },
  columns: { type: '{ id, title, color?, limit? }[]', required: true, text: 'From left to right. One that has as many cards as its limit takes no more.' },
  defaultCards: { type: '{ id, column, title, description?, meta? }[]', required: true, text: 'The cards at the start, in order. The meta goes at the foot and can be anything. Change the key to load others.' },
  onMove: { type: '({ id, to, index }) => unknown', required: true, text: 'Saves one move: which card, to which column and to which place in it, from 0. They are sent one after another. If one rejects it is tried once more, and then only that card goes back.' },
  countText: { type: '(count, limit) => string', default: '"2 of 3"', text: 'At the end of each title. Without a limit it is only the number.' },
  fullText: { type: 'string', default: '"Full"', text: 'Instead of the count while a card is in the air and does not fit.' },
  emptyText: { type: 'string', default: '"Nothing here"', text: 'In a column without cards.' },
  handleText: { type: '(title) => string', default: '"Move Home page"', text: 'The name of the handle of a card.' },
  hintText: { type: 'string', text: 'Tells screen readers how to use the handle.' },
  spokenText: { type: '(what, title, column, position, total) => string', text: 'Read out as a card is lifted, moved, dropped or cancelled.' },
  errorText: { type: '(titles) => string', text: 'Under the board, with a way to try again. It gets the titles of the cards that went back.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Board view',
  icon: 'M4 4h4.500v16H4zM10 4h4.500v10H10zM16 4h4v13h-4z',
  text: 'Cards in columns, moved by hand. Pick one up and the others make room for it, in its own column or in another.',
  waits: 'The card moves at once',
  fails: 'Only that card goes back',
  undone: 'Esc while it is in the air',
  keys: [['Space', 'Lifts the card, and drops it'], ['← →', 'To the next column with room'], ['↑ ↓', 'Up and down in the column'], ['Esc', 'Puts it back']],
  code: `<BoardView
  label="Tasks"
  columns={[
    { id: "todo", title: "To do" },
    { id: "doing", title: "In progress", limit: 3 },
    { id: "done", title: "Done" },
  ]}
  defaultCards={tasks}
  onMove={({ id, to, index }) => moveTask(id, to, index)}
/>`,
  Demo: () => <BoardView label="Tasks" columns={columns} defaultCards={cards} onMove={request} />,
  props,
  rest: 'It also takes every prop of a div.',
  examples: [
    {
      title: 'Room for one',
      text: 'A full column fades while you hold a card. Empty it first.',
      code: '{ id: "now", title: "Now", limit: 1 }',
      Demo: () => (
        <BoardView
          label="Focus"
          columns={[{ id: 'later', title: 'Later' }, { id: 'now', title: 'Now', color: '#257de0', limit: 1 }]}
          defaultCards={[{ id: 'mail', column: 'now', title: 'Answer Casa Verde' }, { id: 'print', column: 'later', title: 'Call the printer' }, { id: 'tax', column: 'later', title: 'Send the receipts' }]}
          onMove={request}
        />
      ),
    },
    {
      title: 'Only titles',
      text: 'Descriptions, colours and limits can all be left out.',
      code: 'defaultCards={[{ id: "tea", column: "buy", title: "Tea" }]}',
      Demo: () => <BoardView label="Shopping" columns={[{ id: 'buy', title: 'To buy' }, { id: 'bought', title: 'In the bag' }]} defaultCards={['Tea', 'Bread', 'Lemons'].map((title) => ({ id: title, column: 'buy', title }))} onMove={request} />,
    },
  ],
}
