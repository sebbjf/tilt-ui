import { useState, type ComponentProps } from 'react'
import { DayStrip, type DayStripProps } from '@/components/ui/day-strip'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const today = '2027-03-10'
const plans: Record<string, string[]> = {
  '2027-03-08': ['Water the plants'],
  '2027-03-09': ['Send invoice 1042', 'Call the printer'],
  '2027-03-10': ['Wake up on time', 'Finish the Lisbon guide', 'Dinner with Hana'],
  '2027-03-12': ['Pick up the parcel', 'Swim'],
  '2027-03-15': ['Rent'],
}

function Planner() {
  const [day, setDay] = useState(today)
  const tasks = plans[day] ?? []
  return (
    <div>
      <DayStrip
        label="Day"
        defaultValue={today}
        marked={Object.keys(plans)}
        locale="en"
        onChange={(next, signal) => request().then(() => { if (!signal.aborted) setDay(next) })}
      />
      {/* Always as tall, so the strip does not move. */}
      <ul key={day} className="swap mt-8 h-34 space-y-1 px-2 text-sm">
        {tasks.map((task) => (
          <li key={task} className="flex h-11 items-center gap-3"><Icon path="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" className="text-muted-foreground" />{task}</li>
        ))}
        {!tasks.length && <li className="flex h-11 items-center text-muted-foreground">Nothing planned.</li>}
      </ul>
    </div>
  )
}

const props: Props<DayStripProps, ComponentProps<'fieldset'>> = {
  label: { type: 'string', required: true, text: 'The name of the group, for screen readers.' },
  defaultValue: { type: 'string', required: true, text: 'The day picked at the start, as "2027-03-10". Change the key to start from another.' },
  range: { type: 'number', default: '14', text: 'How many days there are on each side of that one.' },
  marked: { type: 'string[]', text: 'Days with a dot under them, such as those with something planned.' },
  onChange: { type: '(day, signal) => unknown', text: 'Called with the pick. Return the promise that loads the day: if it rejects it is tried once more, and then the strip goes back.' },
  locale: { type: 'string', text: 'For the names of the days. The language of the browser if left out.' },
  errorText: { type: 'string', default: '"Couldn’t open that day."', text: 'Under the strip for 3 seconds when it had to go back.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Day strip',
  icon: 'M4 6h16v13H4zM8 3v4M16 3v4M10 11h4v4h-4z',
  text: 'The days around today, in one row. Press one and the mark slides over while that day loads.',
  waits: 'The mark moves at once',
  fails: 'Retries, then goes back',
  undone: 'Pick the last one again',
  keys: [['← →', 'The day before and the day after']],
  code: `<DayStrip
  label="Day"
  defaultValue="2027-03-10"
  marked={daysWithPlans}
  onChange={(day, signal) => loadDay(day, { signal })}
/>`,
  Demo: Planner,
  props,
  rest: 'It also takes every prop of a fieldset.',
  examples: [
    { title: 'In another language', text: 'The names of the days follow the locale.', code: 'locale="es"', Demo: () => <DayStrip label="Día" defaultValue={today} locale="es" /> },
    { title: 'A short range', text: 'Only the days that can be picked, such as those of a delivery.', code: 'range={3}', Demo: () => <DayStrip label="Delivery" defaultValue={today} range={3} locale="en" /> },
  ],
}
