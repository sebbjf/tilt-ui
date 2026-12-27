import type { ComponentProps } from 'react'
import { StatusPill, type StatusOption, type StatusPillProps } from '@/components/ui/status-pill'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const stages: StatusOption[] = [
  { id: 'draft', label: 'Draft', progress: 0 },
  { id: 'progress', label: 'In progress', progress: 0.5, color: '#8b5cf6' },
  { id: 'review', label: 'In review', progress: 0.75, color: '#2b7fff' },
  { id: 'done', label: 'Completed', progress: 1, color: '#00a35c' },
]

const pages = [
  { title: 'Home page', by: 'Hana', status: 'done' },
  { title: 'Checkout', by: 'Bruno', status: 'review' },
  { title: 'Lisbon guide', by: 'Chiara', status: 'progress' },
  { title: 'About us', by: 'Ada', status: 'draft' },
]

const props: Props<StatusPillProps, ComponentProps<'button'>> = {
  label: { type: 'string', required: true, text: 'What the status is about. Names the button and its menu.' },
  options: { type: '{ id, label, progress, color? }[]', required: true, text: 'Every status. The progress goes from 0 to 1 and fills the ring. The colour adapts itself to light and dark.' },
  defaultValue: { type: 'string', required: true, text: 'The saved one at the start. Change the key to load another.' },
  onChange: { type: '(id, signal) => unknown', required: true, text: 'Saves the pick. If it rejects it is tried once more, and then the pill goes back.' },
  compact: { type: 'boolean', default: 'false', text: 'Shows the ring alone. The name is still there for screen readers.' },
  errorText: { type: '(label) => string', text: 'Said in the pill for 3 seconds when it had to go back. It gets the status it went back to.' },
}

export const doc: Doc = {
  group: 'Feedback',
  title: 'Status pill',
  dare: 'Pick the next step. The ring fills.',
  icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8a4 4 0 0 0 0-8z',
  text: 'A status whose ring fills as the work moves along. Press one, pick the next step and watch it change shape.',
  waits: 'Changes before the server',
  fails: 'Retries, then goes back',
  undone: 'Pick the last one again',
  keys: [['Enter', 'Opens the menu'], ['↑ ↓', 'Moves through it'], ['Esc', 'Closes it']],
  code: `<StatusPill
  label="Checkout"
  defaultValue="review"
  options={[
    { id: "draft", label: "Draft", progress: 0 },
    { id: "review", label: "In review", progress: 0.75, color: "#2b7fff" },
    { id: "done", label: "Completed", progress: 1, color: "#00a35c" },
  ]}
  onChange={(status, signal) => savePage({ status }, { signal })}
/>`,
  Demo: () => (
    <ul className="divide-y rounded-2xl border bg-card text-sm shadow-xs">
      {pages.map(({ title, by, status }) => (
        <li key={title} className="flex min-h-14 items-center justify-between gap-3 py-2 pr-3 pl-4">
          <span className="min-w-0">
            <span className="block truncate font-medium">{title}</span>
            <span className="block text-muted-foreground">{by}</span>
          </span>
          <StatusPill label={title} options={stages} defaultValue={status} onChange={request} />
        </li>
      ))}
    </ul>
  ),
  props,
  rest: 'It also takes the props of a button, such as disabled.',
  examples: [
    { title: 'Just the ring', text: 'For tight places, such as a table.', code: 'compact', Demo: () => <div className="flex justify-center gap-3">{stages.map(({ id, label }) => <StatusPill key={id} compact label={`Task, ${label}`} options={stages} defaultValue={id} onChange={request} />)}</div> },
    {
      title: 'Your own steps',
      text: 'As many as you need. An order works as well as a task.',
      code: 'options={[\n  { id: "packed", label: "Packed", progress: 0.33, color: "#e11d8f" },\n  { id: "sent", label: "On its way", progress: 0.66, color: "#0891b2" },\n]}',
      Demo: () => (
        <div className="flex justify-center">
          <StatusPill
            label="Order 1042"
            defaultValue="sent"
            onChange={request}
            options={[
              { id: 'paid', label: 'Paid', progress: 0 },
              { id: 'packed', label: 'Packed', progress: 0.33, color: '#e11d8f' },
              { id: 'sent', label: 'On its way', progress: 0.66, color: '#0891b2' },
              { id: 'home', label: 'Delivered', progress: 1, color: '#00a35c' },
            ]}
          />
        </div>
      ),
    },
  ],
}
