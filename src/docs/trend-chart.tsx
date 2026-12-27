import { useState, type ComponentProps } from 'react'
import { TrendChart, type TrendChartProps, type TrendData } from '@/components/ui/trend-chart'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const day = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const days = (count: number) => Array.from({ length: count }, (_, i) => day.format(Date.UTC(2027, 2, 11 - count + i)))
// Made up, but the same every time.
const wave = (count: number, base: number, shift: number) => Array.from({ length: count }, (_, i) => Math.round(base * (1 + 0.16 * Math.sin(i * 0.9 + shift) + 0.08 * Math.cos(i * 2.1 + shift) + (i / count) * 0.45)))

const traffic = (count: number): TrendData => ({
  labels: days(count),
  series: [
    { id: 'search', label: 'Search', values: wave(count, 620, 0) },
    { id: 'social', label: 'Social', values: wave(count, 390, 2) },
    { id: 'mail', label: 'Email', values: wave(count, 180, 4) },
  ],
})

const props: Props<TrendChartProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What is counted.' },
  load: { type: '(signal) => Promise<{ labels, series, previous? }>', required: true, text: 'Gets the names of the moments, from old to new, and one to four lines: { id, label, values, color? }. A null in the values leaves a gap. If it rejects it is tried once more.' },
  loadKey: { type: 'string | number', text: 'Change it to load again, for another period or filter. The old lines stay, dimmed, until the new ones come.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  formatTick: { type: '(value) => string', default: 'formatValue', text: 'The same for the numbers at the side, when they should be shorter.' },
  previousText: { type: 'string', default: '"Period before"', text: 'Names the dashed line.' },
  noValueText: { type: 'string', default: '"No data"', text: 'Said instead of a value that is missing.' },
  emptyText: { type: 'string', default: '"Nothing to show yet."', text: 'When there are no moments at all.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'Over the chart when it did not come.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Trend chart',
  icon: 'M3 3v18h18M7 15l4-5 3 3 6-8',
  text: 'One to four lines over time. Point anywhere and it tells you all of them at that moment.',
  waits: 'The old lines stay, dimmed',
  fails: 'Retries, then lets you',
  keys: [['← →', 'Goes from moment to moment'], ['Home End', 'Goes to the first or the last'], ['Enter', 'Hides a line, or brings it back']],
  code: `<TrendChart
  label="Visits"
  loadKey={period}
  load={(signal) => getVisits(period, { signal })}
/>`,
  Demo: function Demo() {
    const [count, setCount] = useState(30)
    return (
      <div className="w-full">
        <TrendChart label="Visits" loadKey={count} load={() => request().then(() => traffic(count))} />
        <button type="button" onClick={() => setCount(count === 30 ? 90 : 30)} className="mx-auto mt-3 block rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground pointer-coarse:py-3">Show {count === 30 ? 90 : 30} days</button>
      </div>
    )
  },
  props,
  rest: 'It also takes every prop of a section. Set another height with className.',
  examples: [
    {
      title: 'Against the period before',
      text: 'One line gets a soft area, and the period before runs dashed behind it.',
      code: '{ labels, series: [sales], previous: [310, 280, 340] }',
      Demo: () => <TrendChart label="Sales" formatValue={(value) => `€${value.toLocaleString('en')}`} load={() => request().then(() => ({ labels: days(14), series: [{ id: 'sales', label: 'Sales', values: wave(14, 2400, 1) }], previous: wave(14, 2050, 3) }))} />,
    },
    {
      title: 'Gaps and minus',
      text: 'A sensor that went quiet leaves a hole, and values under zero get their room.',
      code: 'values: [4, 1, null, null, -3, -6]',
      Demo: () => <TrendChart label="Outside, at noon" formatValue={(value) => `${value} °C`.replace('-', '−')} load={() => request().then(() => ({ labels: days(12), series: [{ id: 'roof', label: 'Roof', values: [6, 4, 1, null, null, -3, -6, -4, -1, 2, 5, 7] }, { id: 'yard', label: 'Yard', values: [8, 7, 4, 2, 0, -1, -2, -2, 1, 4, 6, 9] }] }))} />,
    },
  ],
}
