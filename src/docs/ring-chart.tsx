import type { ComponentProps } from 'react'
import { RingChart, type RingChartProps } from '@/components/ui/ring-chart'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const reasons = [
  { id: 'price', label: 'Price', value: 184 },
  { id: 'time', label: 'Timing', value: 96 },
  { id: 'features', label: 'Missing features', value: 121 },
  { id: 'trust', label: 'Trust', value: 52 },
  { id: 'rival', label: 'Went elsewhere', value: 67 },
]

const props: Props<RingChartProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'What is being split. In the middle, with the total, while nothing is picked.' },
  load: { type: '(signal) => Promise<{ id, label, value, color? }[]>', required: true, text: 'Gets the parts. If it rejects it is tried once more. Five of them have a colour that can be told from the next one, and any after those are grey.' },
  loadKey: { type: 'string | number', text: 'Change it to load again. The old parts stay, dimmed, until the new ones come.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'In the middle when it did not come.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button under that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Ring chart',
  icon: 'M12 3a9 9 0 0 1 9 9M18.400 18.400A9 9 0 0 1 5.600 18.400M3 12a9 9 0 0 1 4-7.500',
  text: 'A whole and its parts. Point at one and its band folds away while the middle tells you how much it is.',
  waits: 'The ring is there, empty',
  fails: 'Retries, then lets you',
  keys: [['Tab', 'Goes through the parts'], ['Enter', 'Keeps one picked']],
  code: `<RingChart
  label="Lost deals"
  load={(signal) => getLostDeals({ signal })}
/>`,
  Demo: () => <RingChart label="Lost deals" load={() => request().then(() => reasons)} className="mx-auto" />,
  props,
  rest: 'It also takes every prop of a div. Set the width with className.',
  examples: [
    { title: 'Money', text: 'Write the numbers your way.', code: 'formatValue={(value) => `€${value}`}', Demo: () => <RingChart label="This month" formatValue={(value) => `€${value.toLocaleString('en')}`} load={() => request().then(() => [{ id: 'rent', label: 'Rent', value: 820 }, { id: 'food', label: 'Food', value: 310 }, { id: 'fun', label: 'Going out', value: 145 }])} className="mx-auto w-60" /> },
    { title: 'Tiny parts', text: 'A sliver stays in view, and one with nothing keeps its line in the list.', code: '{ id: "fax", label: "Fax", value: 0 }', Demo: () => <RingChart label="Contacts" load={() => request().then(() => [{ id: 'mail', label: 'Email', value: 940 }, { id: 'chat', label: 'Chat', value: 380 }, { id: 'post', label: 'Post', value: 6 }, { id: 'fax', label: 'Fax', value: 0 }])} className="mx-auto w-60" /> },
  ],
}
