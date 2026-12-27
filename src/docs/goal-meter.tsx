import type { ComponentProps } from 'react'
import { GoalMeter, type GoalMeterProps } from '@/components/ui/goal-meter'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const euros = (value: number) => `€${Math.round(value).toLocaleString('en')}`

const props: Props<GoalMeterProps, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What the goal is about.' },
  value: { type: 'number', text: 'How far it has come. Leave it out while it loads and the ring waits, empty.' },
  defaultTarget: { type: 'number', required: true, text: 'The saved goal at the start. Change the key to load another.' },
  elapsed: { type: 'number', text: 'How much of the time has gone by, from 0 to 1. Puts a mark where the value should be by now.' },
  onTargetChange: { type: '(target, signal) => unknown', text: 'Saves a new goal. If it rejects it is tried once more, and then the old one comes back. Without it the goal cannot be edited.' },
  formatValue: { type: '(value) => string', default: '1,234', text: 'How the numbers are written.' },
  aheadText: { type: '(difference) => string', default: '"300 ahead"', text: 'When it is past the mark.' },
  behindText: { type: '(difference) => string', default: '"300 behind"', text: 'When it is short of the mark.' },
  onTrackText: { type: 'string', default: '"Right on track"', text: 'When it is at the mark, give or take half a percent.' },
  reachedText: { type: 'string', default: '"Goal reached"', text: 'When it is all there.' },
  leftText: { type: '(difference) => string', default: '"300 to go"', text: 'Instead of those, when there is no elapsed.' },
  expectedText: { type: '(value) => string', default: '"Should be at 700 by now"', text: 'Next to the little mark that explains it.' },
  ofText: { type: 'string', default: '"of"', text: 'Before the goal.' },
  editText: { type: 'string', default: '"Change the goal"', text: 'Names the goal’s button and field for screen readers.' },
  invalidText: { type: 'string', default: '"Write a number above 0."', text: 'When Enter is pressed on something else.' },
  errorText: { type: 'string', default: '"Couldn’t save it. The old goal is back."', text: 'Shown for a moment after it went back.' },
}

export const doc: Doc = {
  group: 'Charts',
  title: 'Goal meter',
  icon: 'M3 17a9 9 0 0 1 18 0M12 17l4-5',
  text: 'Half a ring that fills up to a goal, with a mark where it should be by now. Edit the goal and the ring follows as you type.',
  waits: 'The new goal shows at once',
  fails: 'The old goal comes back',
  keys: [['Enter', 'Saves the goal'], ['Esc', 'Leaves it as it was']],
  code: `<GoalMeter
  label="Sales in March"
  value={8640}
  defaultTarget={12000}
  elapsed={0.65}
  onTargetChange={(target, signal) => saveGoal(target, { signal })}
/>`,
  Demo: () => <GoalMeter label="Sales in March" value={8640} defaultTarget={12_000} elapsed={0.65} formatValue={euros} onTargetChange={request} />,
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'Only to look at', text: 'Without onTargetChange the goal is plain text, and without elapsed it says what is left.', code: '<GoalMeter label="Books read" value={17} defaultTarget={24} />', Demo: () => <GoalMeter label="Books read" value={17} defaultTarget={24} /> },
    { title: 'All there', text: 'The ring turns green and gets its tick. Raise the goal and it opens up again.', code: 'value={104}\ndefaultTarget={100}', Demo: () => <GoalMeter label="New members" value={104} defaultTarget={100} elapsed={0.8} onTargetChange={request} /> },
  ],
}
