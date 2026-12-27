import type { ComponentProps } from 'react'
import { HeatGrid, type HeatGridProps } from '@/components/ui/heat-grid'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

// Made up, but the same every time. Weekends are quiet.
const days = (count: number, most: number) =>
  Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2027, 2, 11 - count + i))
    const busy = 0.5 + 0.3 * Math.sin(i * 0.11) + 0.35 * Math.sin(i * 2.7)
    return { date: date.toISOString().slice(0, 10), value: Math.max(0, Math.round(busy * most * (date.getUTCDay() % 6 ? 1 : 0.2))) }
  })

const props: Props<HeatGridProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What is counted.' },
  load: { type: '(signal) => Promise<{ date, value }[]>', required: true, text: 'Gets the days, in any order, with dates such as "2027-03-10" in UTC. A day that is missing counts as 0. If it rejects it is tried once more.' },
  loadKey: { type: 'string | number', text: 'Change it to load again. The old days stay, dimmed, until the new ones come.' },
  weeks: { type: 'number', default: '26', text: 'How many weeks, up to the one of the newest day. They begin on Monday.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  locale: { type: 'string', default: '"en"', text: 'For the names of the days and the months.' },
  lessText: { type: 'string', default: '"Less"', text: 'Before the scale.' },
  moreText: { type: 'string', default: '"More"', text: 'After the scale.' },
  emptyText: { type: 'string', default: '"Nothing yet"', text: 'When there are no days.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'At the top when it did not come.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Heat grid',
  icon: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4z',
  text: 'Every day as a little square, stronger the more there was. Point at one and the number at the top is that day’s.',
  waits: 'Empty squares keep the place',
  fails: 'Retries, then lets you',
  keys: [['↑ ↓', 'Goes day by day'], ['← →', 'Goes week by week'], ['Home End', 'Goes to the first or the newest day']],
  code: `<HeatGrid
  label="Orders"
  load={(signal) => getOrdersByDay({ signal })}
/>`,
  Demo: () => <HeatGrid label="Orders" load={() => request().then(() => days(182, 40))} />,
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'A whole year', text: 'It scrolls inside itself and starts at today.', code: 'weeks={53}', Demo: () => <HeatGrid label="Tasks closed" weeks={53} load={() => request().then(() => days(368, 14))} /> },
    { title: 'Another language', text: 'The days and months follow the locale.', code: 'locale="es"\nformatValue={(value) => `${value} km`}', Demo: () => <HeatGrid label="Kilómetros" locale="es" weeks={16} lessText="Menos" moreText="Más" formatValue={(value) => `${value} km`} load={() => request().then(() => days(110, 12))} /> },
  ],
}
