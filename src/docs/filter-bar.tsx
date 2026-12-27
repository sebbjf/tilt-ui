import { type ComponentProps, useState } from 'react'
import { FilterBar, type Filter, type FilterBarProps, type FilterField } from '@/components/ui/filter-bar'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const statuses = [{ value: 'todo', label: 'To do' }, { value: 'doing', label: 'In progress' }, { value: 'done', label: 'Finished' }]
const priorities = [{ value: 'high', label: 'High' }, { value: 'normal', label: 'Normal' }, { value: 'low', label: 'Low' }]
const people = ['Ada', 'Bruno', 'Chiara', 'Farah', 'Goran', 'Hana'].map((name) => ({ value: name.toLowerCase(), label: name }))

const fields: FilterField[] = [
  { id: 'status', label: 'Status', icon: <Icon path="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12l2.5 2.5 4.5-5" />, options: statuses, multiple: true },
  { id: 'owner', label: 'Owner', icon: <Icon path="M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 20a7 7 0 0 1 14 0" />, options: () => request().then(() => people), multiple: true },
  { id: 'priority', label: 'Priority', icon: <Icon path="M5 21V4h13l-3 4.5 3 4.5H5" />, options: priorities },
]

const tasks = [
  { title: 'Fix the login page', status: 'doing', owner: 'bruno', priority: 'high' },
  { title: 'Write the Lisbon guide', status: 'todo', owner: 'chiara', priority: 'normal' },
  { title: 'Order new badges', status: 'done', owner: 'ada', priority: 'low' },
  { title: 'Call the printer', status: 'todo', owner: 'goran', priority: 'high' },
  { title: 'Plan the open day', status: 'doing', owner: 'hana', priority: 'normal' },
]

function Tasks() {
  const [filters, setFilters] = useState<Filter[]>([{ field: 'status', values: ['todo', 'doing'] }])
  const shown = tasks.filter((task) => filters.every(({ field, values }) => values.includes(task[field as 'status' | 'owner' | 'priority'])))
  return (
    <div className="min-h-88">
      <FilterBar label="Filter the tasks" fields={fields} value={filters} onChange={setFilters} />
      <ul className="mt-4 divide-y rounded-3xl bg-card px-5 text-sm shadow-md ring-1 shadow-black/5 ring-border">
        {shown.map(({ title, owner, status }) => (
          <li key={title} className="flex min-h-12 items-center justify-between gap-3 transition-opacity duration-300 starting:opacity-0">
            <span className="truncate font-medium">{title}</span>
            <span className="shrink-0 text-muted-foreground">{people.find((one) => one.value === owner)!.label}, {statuses.find((one) => one.value === status)!.label.toLowerCase()}</span>
          </li>
        ))}
        {!shown.length && <li className="py-6 text-center text-muted-foreground">No task is all of that. Take a filter away.</li>}
      </ul>
    </div>
  )
}

function Plain() {
  const [filters, setFilters] = useState<Filter[]>([])
  return (
    <div className="min-h-72">
      <FilterBar label="Filter the orders" fields={fields} onChange={setFilters} />
      <pre className="mt-4 rounded-2xl bg-secondary p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere">{JSON.stringify(filters, null, 1)}</pre>
    </div>
  )
}

const cities = ['Barcelona', 'Berlin', 'Bilbao', 'Copenhagen', 'Lisbon', 'Ljubljana', 'Madrid', 'Milan', 'Paris', 'Porto', 'Rome', 'Vienna']

const props: Props<FilterBarProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'Names the group for screen readers.' },
  fields: { type: '{ id, label, icon?, options, multiple? }[]', required: true, text: 'What can be filtered. The options are { value, label }[], or a function that gets them the first time they are needed. With multiple, more than one can be picked.' },
  value: { type: '{ field, values }[]', text: 'The filters, if you keep them yourself, for example in the URL.' },
  defaultValue: { type: '{ field, values }[]', default: '[]', text: 'The ones at the start, if you don’t.' },
  onChange: { type: '(filters) => void', text: 'Gets the whole list, plain enough for a URL. Called when the picking is done, not on every tick.' },
  addText: { type: 'string', default: '"Filter"', text: 'The button that adds one.' },
  clearText: { type: 'string', default: '"Clear all"', text: 'The button that takes them all away.' },
  undoText: { type: 'string', default: '"Undo"', text: 'What that button becomes, until the next change.' },
  clearedText: { type: '(count) => string', text: 'Next to the undo.' },
  removeText: { type: '(field) => string', text: 'Names the cross of a pill for screen readers.' },
  doneText: { type: 'string', default: '"Done"', text: 'Under a list where several can be picked. Pressing outside does the same.' },
  backText: { type: 'string', default: '"Back to the fields"', text: 'Names the arrow back for screen readers.' },
  searchText: { type: 'string', default: '"Search"', text: 'The field over a list of more than 7.' },
  emptyText: { type: 'string', default: '"Nothing found"', text: 'When the search has no match.' },
  errorText: { type: 'string', default: '"Couldn’t load them."', text: 'In the list, with a way to try again.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Filter bar',
  icon: 'M3 6h18M6 12h12M10 18h4',
  text: 'Filters as pills. Pick a field, then its values, and press a pill to change your mind.',
  waits: 'Rows hold the place',
  fails: 'Offers to try again',
  undone: 'Clear all has an undo',
  keys: [['↑ ↓', 'Moves through the list'], ['Enter', 'Keeps what is ticked'], ['Esc', 'Leaves it as it was']],
  code: `<FilterBar
  label="Filter the tasks"
  fields={[
    { id: "status", label: "Status", options: statuses, multiple: true },
    { id: "owner", label: "Owner", options: (signal) => getPeople({ signal }) },
  ]}
  value={filters} // [{ field: "status", values: ["todo", "doing"] }]
  onChange={setFilters}
/>`,
  Demo: Tasks,
  props,
  rest: 'It also takes every prop of a div.',
  examples: [
    { title: 'What you get', text: 'A plain list. Put it in the URL, save it, or hand it to the query of a data table.', code: 'onChange={(filters) => setFilters(filters)}', Demo: Plain },
    { title: 'A long list', text: 'Over 7 values it gets a search. Type a few letters and press Enter.', code: '{ id: "city", label: "City", options: (signal) => getCities({ signal }) }', Demo: () => <div className="min-h-88"><FilterBar label="Filter the shops" defaultValue={[{ field: 'city', values: ['lisbon'] }]} fields={[{ id: 'city', label: 'City', multiple: true, options: () => request().then(() => cities.map((city) => ({ value: city.toLowerCase(), label: city }))) }]} /></div> },
  ],
}
