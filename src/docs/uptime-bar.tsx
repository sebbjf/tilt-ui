import type { ComponentProps } from 'react'
import { UptimeBar, type UptimeBarProps, type UptimeDay, type UptimeState } from '@/components/ui/uptime-bar'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

// Every day was fine but for these, counted back from the newest.
const days = (count: number, bad: Record<number, Omit<UptimeDay, 'date'>>): UptimeDay[] =>
  Array.from({ length: count }, (_, ago) => ({ date: new Date(Date.UTC(2027, 2, 10 - ago)).toISOString().slice(0, 10), ...(bad[ago] ?? { state: 'ok', uptime: 1 }) }))

const api = days(60, {
  6: { state: 'degraded', uptime: 0.991, note: 'Slow uploads' },
  7: { state: 'degraded', uptime: 0.984, note: 'Slow uploads' },
  23: { state: 'down', uptime: 0.913, note: 'A power cut in Porto' },
  41: { state: 'unknown', note: 'We were not looking' },
  42: { state: 'unknown', note: 'We were not looking' },
})
const answer = (now: UptimeState, list: UptimeDay[]) => () => request().then(() => ({ now, days: list }))

const props: Props<UptimeBarProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'The name of the service.' },
  load: { type: '(signal) => Promise<{ now, days }>', required: true, text: 'Gets how it is now ("ok", "degraded", "down" or "unknown") and its days: { date, state, uptime?, note? }. Dates are in UTC, uptime goes from 0 to 1, and a day that is missing is unknown. If it rejects it is tried once more. Change the key to load another service.' },
  days: { type: 'number', default: '60', text: 'How many days, up to the newest. Up to about 90 fit well.' },
  refreshEvery: { type: 'number', default: '60000', text: 'Milliseconds until it looks again by itself. 0 turns that off, and a hidden tab waits.' },
  stateText: { type: '{ ok?, degraded?, down?, unknown? }', default: '"Working", "Slow", "Down", "No data"', text: 'The words for each state.' },
  overallText: { type: '(percent, days) => string', default: '"99.8% up over 58 days"', text: 'The line over the bars while no day is picked. It counts the days with an uptime.' },
  locale: { type: 'string', default: '"en"', text: 'For the names of the days and the time.' },
  checkedText: { type: '(time) => string', default: '"Checked at 2:05 PM"', text: 'Under the bars.' },
  refreshText: { type: 'string', default: '"Check again"', text: 'Names the round button.' },
  errorText: { type: 'string', default: '"Couldn’t check."', text: 'When it did not come. What was known stays.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Uptime bar',
  icon: 'M4 5v14M8 5v14M12 14v5M16 5v14M20 5v14',
  text: 'How a service has done, day by day, and how it is right now. It looks again by itself, or when you ask.',
  waits: 'What was known stays',
  fails: 'Says when it last knew',
  keys: [['← →', 'Goes from day to day'], ['Home End', 'Goes to the oldest or the newest']],
  code: `<UptimeBar
  label="Payments API"
  load={(signal) => getStatus("payments", { signal })}
/>`,
  Demo: () => <UptimeBar label="Payments API" load={answer('ok', api)} />,
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'Having a bad day', text: 'Every state has its own height, sign and word, not only a colour.', code: '{ now: "down", days }', Demo: () => <UptimeBar label="Email" days={30} load={answer('down', days(30, { 0: { state: 'down', uptime: 0.62, note: 'Not sending since 9:40' }, 1: { state: 'degraded', uptime: 0.97, note: 'Late by some minutes' } }))} /> },
    { title: 'Your own words', text: 'Call the states what your team calls them, and look only when asked.', code: 'stateText={{ ok: "Open", down: "Closed" }}\nrefreshEvery={0}', Demo: () => <UptimeBar label="Front door" days={30} refreshEvery={0} stateText={{ ok: 'Open', down: 'Closed' }} load={answer('ok', days(24, { 9: { state: 'down', uptime: 0.4, note: 'Lost the key' } }))} /> },
  ],
}
