import type { ComponentProps } from 'react'
import { MetricCard, type MetricCardProps } from '@/components/ui/metric-card'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const periods = [{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '12', label: '12 months' }]

// Made up, but the same every time.
const wave = (count: number, base: number) => Array.from({ length: count }, (_, i) => Math.round(base * (1 + 0.35 * Math.sin(i * 1.3) + 0.2 * Math.cos(i * 0.6) + i / count / 2)))
const name = (options: Intl.DateTimeFormatOptions, ...date: [number, number, number]) => new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' }).format(Date.UTC(...date))
const days = (count: number) => wave(count, 420).map((value, i) => ({ value, label: name({ day: 'numeric', month: 'short' }, 2027, 2, 11 - count + i) }))
const data: Record<string, { points: { label: string; value: number }[]; previous: number }> = {
  '7': { points: days(7), previous: 3100 },
  '30': { points: days(30), previous: 17_200 },
  '12': { points: wave(12, 11_800).map((value, i) => ({ value, label: name({ month: 'long', year: 'numeric' }, 2026, 3 + i, 1) })), previous: 139_000 },
}
const load = (period: string) => request().then(() => data[period]!)

const props: Props<MetricCardProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What is counted.' },
  periods: { type: '{ id, label }[]', required: true, text: 'The first one is loaded at the start. With only one there is nothing to pick, so the switch is left out.' },
  load: { type: '(period, signal) => Promise<{ points, previous? }>', required: true, text: 'Gets the bars of a period, from old to new, and the total of the one before. If it rejects it is tried once more, and then the card stays as it was. Up to about 30 bars fit well.' },
  loadKey: { type: 'string | number', text: 'Change it to load again, for a filter from outside. The old bars stay, dimmed, until the new ones come.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  compareText: { type: 'string', default: '"vs. the period before"', text: 'After the change.' },
  errorText: { type: '(period) => string', text: 'Shown with a way to try again. It gets the label of the period.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Metric card',
  icon: 'M4 20V12M10 20V6M16 20v-9M22 20H2M20 4l-2 3',
  text: 'A number with its history under it. Slide over the bars and the number turns into that of each day.',
  waits: 'The old bars stay, dimmed',
  fails: 'Keeps the period it had',
  keys: [['← →', 'Goes from bar to bar']],
  code: `<MetricCard
  label="Visitors"
  periods={[
    { id: "7", label: "7 days" },
    { id: "30", label: "30 days" },
  ]}
  load={(period, signal) => getVisitors(period, { signal })}
/>`,
  Demo: () => <MetricCard label="Visitors" periods={periods} load={load} />,
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'Money', text: 'Write the numbers your way.', code: 'formatValue={(value) => `€${value}`}\ncompareText="vs. last week"', Demo: () => <MetricCard label="Sales" periods={periods.slice(0, 2)} load={load} formatValue={(value) => `€${value.toLocaleString('en')}`} compareText="vs. the ones before" /> },
    { title: 'On its way down', text: 'An arrow and a minus say it too, not only the colour.', code: 'periods={[{ id: "7", label: "7 days" }]}', Demo: () => <MetricCard label="Refunds" periods={periods.slice(0, 1)} load={() => request().then(() => ({ points: days(7).map((day, i) => ({ ...day, value: 24 - i * 3 })), previous: 140 }))} /> },
  ],
}
