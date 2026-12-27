import { useState, type ComponentProps } from 'react'
import { RangePicker, type PickedRange, type RangePickerProps } from '@/components/ui/range-picker'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const today = '2027-03-10'
const month = { from: '2027-02-09', to: today }

// Made up, but the same for the same dates.
const visits = ({ from, to }: { from: string; to: string }) => {
  let sum = 0
  for (let day = Date.parse(from); day <= Date.parse(to); day += 86_400_000) sum += Math.round(410 + 90 * Math.sin(day / 86_400_000))
  return sum
}

function Visits() {
  const [range, setRange] = useState<PickedRange>(month)
  const count = visits(range)
  const old = range.previous && visits(range.previous)
  return (
    <div className="flex min-h-40 flex-col items-center">
      <RangePicker label="Dates" defaultValue={month} today={today} max={today} compare="off" onChange={(next, signal) => request().then(() => { if (!signal.aborted) setRange(next) })} />
      <p className="mt-9 text-4xl font-medium tracking-tight tabular-nums">{count.toLocaleString('en')}</p>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">visits{old !== undefined && `, and ${old.toLocaleString('en')} before`}</p>
    </div>
  )
}

const props: Props<RangePickerProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'Names the button and the calendar.' },
  defaultValue: { type: '{ from, to }', required: true, text: 'The range at the start, as "2027-03-10". Both days are in it. Change the key to start from another.' },
  today: { type: 'string', required: true, text: 'Today, in the same form. The quick ranges count back from it. You say it, so the server and the browser agree.' },
  onChange: { type: '(range, signal) => unknown', text: 'Called with { from, to, previous? }. Return the promise that loads those dates: if it rejects it is tried once more, and then the picker goes back.' },
  presets: { type: '{ label, from, to }[]', text: 'The quick ranges. If left out: today, the last 7, 30 and 90 days, and this month.' },
  min: { type: 'string', text: 'The first day that can be picked.' },
  max: { type: 'string', text: 'The last one. Today, for a dashboard that looks back.' },
  compare: { type: '"on" | "off"', text: 'Adds the switch to compare with the period before, and says how it starts. While it is on, the range comes with previous.' },
  locale: { type: 'string', default: '"en"', text: 'For the names of the days and months.' },
  weekStart: { type: 'number', default: '1', text: 'The first day of the week, from 0, Sunday, to 6.' },
  presetsText: { type: 'string', default: '"Quick ranges"', text: 'The name of that group, for screen readers.' },
  compareText: { type: 'string', default: '"Compare with the period before"', text: 'The switch.' },
  versusText: { type: 'string', default: '"vs."', text: 'In the button, before the dates it is compared with.' },
  previousText: { type: 'string', default: '"Month before"', text: 'The name of the arrow to the left.' },
  nextText: { type: 'string', default: '"Month after"', text: 'The name of the arrow to the right.' },
  endText: { type: 'string', default: '"Pick the last day"', text: 'Under the calendar once the first day is picked.' },
  daysText: { type: '(count) => string', default: '"30 days"', text: 'How long the range is.' },
  errorText: { type: 'string', default: '"Couldn’t load those dates."', text: 'Under the button for 3 seconds when it had to go back.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Range picker',
  icon: 'M4 6h16v14H4zM8 3v4M16 3v4M8 13h8M8 11v4M16 11v4',
  text: 'The dates your dashboard is about. One press for the usual ranges, two for any other.',
  waits: 'Shows the new dates at once',
  fails: 'Retries, then goes back',
  undone: 'Pick the last one again',
  keys: [['← → ↑ ↓', 'Goes from day to day'], ['Home End', 'The ends of the week'], ['Page Up / Down', 'A month, or a year with Shift'], ['Esc', 'Closes it']],
  code: `<RangePicker
  label="Dates"
  today="2027-03-10"
  max="2027-03-10"
  defaultValue={{ from: "2027-02-09", to: "2027-03-10" }}
  compare="off"
  onChange={(range, signal) => loadVisits(range, { signal })}
/>`,
  Demo: Visits,
  props,
  rest: 'It also takes every prop of a div.',
  examples: [
    {
      title: 'Your own ranges',
      text: 'In your language, with the week starting where you say.',
      code: 'locale="es"\npresets={[\n  { label: "Primer trimestre", from: "2027-01-01", to: "2027-03-31" },\n]}',
      Demo: () => (
        <div className="flex justify-center">
          <RangePicker
            label="Fechas"
            locale="es"
            today={today}
            defaultValue={{ from: '2027-01-01', to: '2027-03-31' }}
            presets={[{ label: 'Primer trimestre', from: '2027-01-01', to: '2027-03-31' }, { label: 'Segundo trimestre', from: '2027-04-01', to: '2027-06-30' }]}
            presetsText="Periodos"
            previousText="Mes anterior"
            nextText="Mes siguiente"
            endText="Elige el último día"
            daysText={(count) => (count === 1 ? '1 día' : `${count} días`)}
          />
        </div>
      ),
    },
    {
      title: 'Only what there is',
      text: 'Days without data cannot be picked, nor the ranges that reach them.',
      code: 'min="2027-02-15"\nmax="2027-03-10"',
      Demo: () => <div className="flex justify-center"><RangePicker label="Dates" today={today} min="2027-02-15" max={today} defaultValue={{ from: '2027-03-04', to: today }} onChange={request} /></div>,
    },
  ],
}
