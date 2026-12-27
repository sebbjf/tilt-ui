import { useState, type ComponentProps, type ReactNode } from 'react'
import { WidgetGrid, type Widget, type WidgetGridProps } from '@/components/ui/widget-grid'
import { request } from '../fake-server'
import { buttonClass } from '../ui'
import type { Doc, Props } from './types'

function Card({ title, value, children }: { title: string; value: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-32 flex-col rounded-3xl bg-card p-5 shadow-md ring-1 shadow-black/5 ring-border">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-medium tracking-tight tabular-nums">{value}</p>
      {children}
    </div>
  )
}

const bars = (heights: number[]) => (
  <div aria-hidden="true" className="mt-auto flex h-16 items-end gap-1.5 pt-4">
    {heights.map((height, i) => <span key={i} style={{ height: `${height}%` }} className="flex-1 rounded-t bg-primary" />)}
  </div>
)

const widgets: Widget[] = [
  { id: 'visitors', title: 'Visitors', span: 2, content: <Card title="Visitors" value="12,480">{bars([42, 58, 51, 74, 66, 88, 100])}</Card> },
  { id: 'orders', title: 'Orders', content: <Card title="Orders" value="318" /> },
  { id: 'refunds', title: 'Refunds', content: <Card title="Refunds" value="7" /> },
  { id: 'rating', title: 'Rating', content: <Card title="Rating" value="4.8 of 5" /> },
  { id: 'replies', title: 'Replies', content: <Card title="Time to reply" value="2 h 10 min" /> },
]

function Editable({ start = false, ...props }: Omit<WidgetGridProps, 'label' | 'widgets'> & { start?: boolean }) {
  const [editing, setEditing] = useState(start)
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-medium">Overview</h3>
        <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} className={buttonClass}>{editing ? 'Done' : 'Edit'}</button>
      </div>
      <WidgetGrid label="Overview" widgets={widgets} editing={editing} onChange={request} {...props} />
    </div>
  )
}

const props: Props<WidgetGridProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the grid, for screen readers.' },
  widgets: { type: '{ id, title, span?, content }[]', required: true, text: 'Everything there is. The content brings its own card. The span goes from 1 to 4 and is only used until the layout says another.' },
  defaultLayout: { type: '{ id, span, hidden? }[]', text: 'What onChange gave you last time. New widgets go at the end, and ids that no longer exist are left out. Change the key to load another.' },
  onChange: { type: '(layout, signal) => unknown', text: 'Saves the layout after each change. It is plain data, so JSON will do. If it rejects it is tried once more, and then the grid goes back.' },
  editing: { type: 'boolean', default: 'false', text: 'Lets the widgets be moved, resized and hidden. What is in them cannot be pressed meanwhile. The button that turns it on is yours.' },
  undoText: { type: 'string', default: '"Undo"', text: 'Takes back the last change, one after another.' },
  hideText: { type: 'string', default: '"Hide"', text: 'The cross on a widget.' },
  showText: { type: 'string', default: '"Show"', text: 'Read before the name of a hidden one.' },
  handleText: { type: '(title) => string', default: '"Move Orders"', text: 'The name of the handle.' },
  sizeText: { type: '(title) => string', default: '"Width of Orders"', text: 'The name of the four blocks that set the width.' },
  spanText: { type: '(span) => string', default: '"2 columns"', text: 'The name of each block.' },
  hintText: { type: 'string', text: 'Under the grid while nothing is hidden. Screen readers also hear it on each handle.' },
  hiddenText: { type: 'string', default: '"Hidden"', text: 'Before the hidden ones.' },
  emptyText: { type: 'string', default: '"Every widget is hidden."', text: 'Instead of the grid when none is left.' },
  spokenText: { type: '(what, title, position, total) => string', text: 'Read out as a widget is lifted, moved, dropped, cancelled, hidden or shown.' },
  errorText: { type: 'string', text: 'Under the grid when it had to go back.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Widget grid',
  icon: 'M4 4h9v7H4zM16 4h4v7h-4zM4 14h4v6H4zM11 14h9v6h-9z',
  text: 'The grid a dashboard sits on, which everyone can arrange their own way. Drag a widget and the rest glide out of its way.',
  waits: 'Moves first, saves behind',
  fails: 'Retries, then goes back',
  undone: 'Undo, or Ctrl Z',
  keys: [['Space', 'Lifts a widget, and drops it'], ['← → ↑ ↓', 'Moves it, or changes its width'], ['Esc', 'Puts it back'], ['Ctrl Z', 'Undoes the last change']],
  code: `<WidgetGrid
  label="Overview"
  editing={editing}
  widgets={[
    { id: "visitors", title: "Visitors", span: 2, content: <Visitors /> },
    { id: "orders", title: "Orders", content: <Orders /> },
  ]}
  defaultLayout={user.layout}
  onChange={(layout, signal) => saveLayout(layout, { signal })}
/>`,
  Demo: () => <Editable />,
  props,
  rest: 'It also takes every prop of a div. It has four columns from 48rem, two from 26rem and one below that.',
  examples: [
    { title: 'From a saved layout', text: 'One is hidden, one no longer exists, and those the layout does not know go last.', code: 'defaultLayout={[\n  { id: "orders", span: 2 },\n  { id: "visitors", span: 2, hidden: true },\n  { id: "an-old-one", span: 1 },\n]}', Demo: () => <Editable start defaultLayout={[{ id: 'orders', span: 2 }, { id: 'visitors', span: 2, hidden: true }, { id: 'an-old-one', span: 1 }]} /> },
    { title: 'Only a grid', text: 'Without editing there is nothing on it but your cards.', code: '<WidgetGrid label="Shop" widgets={widgets} />', Demo: () => <WidgetGrid label="Shop" widgets={widgets.slice(1)} /> },
  ],
}
