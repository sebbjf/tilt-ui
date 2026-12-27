import { useState, type ComponentProps } from 'react'
import { BarList, type BarListProps } from '@/components/ui/bar-list'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const pages = [
  { id: 'home', label: 'Home', week: 4210, month: 15_300 },
  { id: 'pricing', label: 'Pricing', week: 2380, month: 11_900 },
  { id: 'lisbon', label: 'A long weekend in Lisbon with one small bag', week: 1940, month: 3100 },
  { id: 'docs', label: 'Getting started', week: 1260, month: 6800 },
  { id: 'blog', label: 'Blog', week: 870, month: 4200 },
  { id: 'jobs', label: 'Jobs', week: 310, month: 2050 },
  { id: 'press', label: 'Press', week: 120, month: 640 },
  { id: 'terms', label: 'Terms', week: 38, month: 160 },
]

const props: Props<BarListProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What is ranked.' },
  load: { type: '(signal) => Promise<{ id, label, value, href? }[]>', required: true, text: 'Gets the rows, in any order. With an href the row is a link. The share is of everything you send, so send it all. If it rejects it is tried once more.' },
  loadKey: { type: 'string | number', text: 'Change it to load again. The rows that were there glide to their new place.' },
  limit: { type: 'number', default: '5', text: 'How many rows before the button that shows the rest.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  showAllText: { type: '(count) => string', default: '"Show all 8"', text: 'The button that unfolds the rest.' },
  showLessText: { type: 'string', default: '"Show less"', text: 'The same button, to fold them again.' },
  emptyText: { type: 'string', default: '"Nothing to rank yet."', text: 'When there are no rows.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'At the top when it did not come.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Bar list',
  icon: 'M4 6h16M4 12h11M4 18h6',
  text: 'The most seen, sold or visited, each with its bar behind. When the numbers change, the rows glide to their new place.',
  waits: 'The old rows stay, dimmed',
  fails: 'Retries, then lets you',
  code: `<BarList
  label="Top pages"
  loadKey={period}
  load={(signal) => getTopPages(period, { signal })}
/>`,
  Demo: function Demo() {
    const [period, setPeriod] = useState<'week' | 'month'>('week')
    const other = period === 'week' ? 'month' : 'week'
    return (
      <div className="w-full">
        <BarList label="Top pages" loadKey={period} load={() => request().then(() => pages.map(({ id, label, [period]: value }) => ({ id, label, value })))} />
        <button type="button" onClick={() => setPeriod(other)} className="mx-auto mt-3 block rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground pointer-coarse:py-3">Show the {other}</button>
      </div>
    )
  },
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'Rows that go somewhere', text: 'Give a row an href and all of it is the link.', code: '{ id: "pt", label: "Portugal", value: 940, href: "/countries/pt" }', Demo: () => <BarList label="Countries" load={() => request().then(() => [{ id: 'pt', label: 'Portugal', value: 940 }, { id: 'it', label: 'Italy', value: 610 }, { id: 'hr', label: 'Croatia', value: 385 }, { id: 'jp', label: 'Japan', value: 72 }].map((row) => ({ ...row, href: `#${row.id}` })))} /> },
    { title: 'Money, top three', text: 'Write the numbers your way, and choose how many show at first.', code: 'limit={3}\nformatValue={(value) => `€${value}`}', Demo: () => <BarList label="Best sellers" limit={3} formatValue={(value) => `€${value.toLocaleString('en')}`} load={() => request().then(() => [{ id: 'bag', label: 'Canvas bag', value: 5400 }, { id: 'mug', label: 'Blue mug', value: 3150 }, { id: 'map', label: 'City map', value: 1980 }, { id: 'pen', label: 'Brass pen', value: 860 }, { id: 'pin', label: 'Pin', value: 45 }])} /> },
  ],
}
