import { useState, type ComponentProps } from 'react'
import { FunnelSteps, type FunnelStepsProps } from '@/components/ui/funnel-steps'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const names = ['Visit', 'Product', 'Cart', 'Paid']
const steps = (values: number[], labels = names) => labels.map((label, i) => ({ id: label, label, value: values[i]! }))
const data = { phone: steps([18_400, 9100, 2300, 610]), computer: steps([12_600, 8200, 4100, 2350]) }

const props: Props<FunnelStepsProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What the way is about.' },
  load: { type: '(signal) => Promise<{ id, label, value }[]>', required: true, text: 'Gets the steps, from the first to the last, with how many got to each. Two to five fit well. If it rejects it is tried once more.' },
  loadKey: { type: 'string | number', text: 'Change it to load again. The old shape stays, dimmed, and then turns into the new one.' },
  placeholders: { type: 'number', default: '4', text: 'How many steps to keep room for while the first ones load.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  goOnText: { type: 'string', default: '"go on"', text: 'After how many reach the next step.' },
  lostText: { type: 'string', default: '"lost"', text: 'After how many do not.' },
  overallText: { type: '(percent, first, last) => string', default: '"3.3% from Visit to Paid"', text: 'The line at the top while no step is picked.' },
  emptyText: { type: 'string', default: '"Nobody has started yet."', text: 'When there are no steps.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'At the top when it did not come.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Funnel steps',
  icon: 'M3 4c6 0 6 5 9 5s5 0 9 0M3 20c6 0 6-5 9-5s5 0 9 0M3 4v16M21 9v6',
  text: 'How many make it from each step to the next. Point at one and a pale shape shows who stayed behind.',
  waits: 'The old shape stays, dimmed',
  fails: 'Retries, then lets you',
  keys: [['Tab', 'Goes through the steps'], ['Enter', 'Keeps one picked']],
  code: `<FunnelSteps
  label="From visit to sale"
  load={(signal) => getFunnel({ signal })}
/>`,
  Demo: function Demo() {
    const [device, setDevice] = useState<keyof typeof data>('computer')
    const other = device === 'phone' ? 'computer' : 'phone'
    return (
      <div className="w-full">
        <FunnelSteps label={`From visit to sale, on a ${device}`} loadKey={device} load={() => request().then(() => data[device])} />
        <button type="button" onClick={() => setDevice(other)} className="mx-auto mt-3 block rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground pointer-coarse:py-3">Show the {other}</button>
      </div>
    )
  },
  props,
  rest: 'It also takes every prop of a section. In a narrow place the steps go one under the other.',
  examples: [
    { title: 'In a narrow place', text: 'It looks at its own width, not that of the window.', code: 'className="max-w-80"\nplaceholders={3}', Demo: () => <FunnelSteps label="Applications" placeholders={3} className="mx-auto max-w-80" load={() => request().then(() => steps([240, 62, 9], ['Applied', 'Interview', 'Hired']))} /> },
    { title: 'Your own words', text: 'Say what going on means here.', code: 'goOnText="stay"\nlostText="leave"', Demo: () => <FunnelSteps label="New members" goOnText="stay" lostText="leave" overallText={(percent) => `${percent} are still here after three months`} load={() => request().then(() => steps([860, 540, 410, 395], ['Joined', 'Week 1', 'Month 1', 'Month 3']))} /> },
  ],
}
