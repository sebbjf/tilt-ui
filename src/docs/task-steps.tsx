import { type ComponentProps, useState } from 'react'
import { TaskSteps, type TaskStep, type TaskStepsProps } from '@/components/ui/task-steps'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const wait = (ms: number, signal: AbortSignal) =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })

const release: TaskStep[] = [
  { id: 'build', label: 'Build the site', run: (signal) => wait(1100, signal) },
  {
    id: 'upload',
    label: 'Upload the files',
    run: async (signal, report) => {
      for (const file of [1, 2, 3]) {
        report(`File ${file} of 3`)
        await wait(500, signal)
      }
      await request()
    },
  },
  { id: 'check', label: 'Check the links', run: (signal) => wait(900, signal) },
  { id: 'live', label: 'Put it online', run: (signal) => wait(800, signal) },
]

function Demo() {
  return <TaskSteps steps={release} startText="Publish" doneText="Published" className="mx-auto max-w-72 rounded-2xl border bg-card p-5 shadow-xs" />
}

const quick: TaskStep[] = [
  { id: 'a', label: 'Make a copy', run: () => request() },
  { id: 'b', label: 'Send it to the team', run: () => request() },
]

function Words() {
  return <TaskSteps steps={quick} startText="Back up" doneText="Backed up" cancelText="Stop" resumeText="Carry on" />
}

const booking: TaskStep[] = [
  { id: 'a', label: 'Reserve the seat', run: () => request() },
  { id: 'b', label: 'Charge the card', run: () => request() },
]

function Complete() {
  const [message, setMessage] = useState('')
  return (
    <div>
      <TaskSteps steps={booking} startText="Book" doneText="Booked" errorText={() => 'The card was declined.'} onComplete={() => setMessage('Your ticket is in the mail.')} />
      <p className="mt-2 min-h-5 text-sm text-muted-foreground">{message}</p>
    </div>
  )
}

const props: Props<TaskStepsProps, ComponentProps<'div'>> = {
  steps: { type: '{ id, label, run(signal, report) }[]', required: true, text: 'Run in order. Each may return a promise; rejecting stops there. Stop your work when the signal aborts.' },
  onComplete: { type: '() => void', text: 'Runs when the last step is done.' },
  startText: { type: 'string', default: '"Start"', text: 'The button before it runs.' },
  cancelText: { type: 'string', default: '"Cancel"', text: 'The button while it runs.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button after a failure. Finished steps are not repeated.' },
  resumeText: { type: 'string', default: '"Resume"', text: 'The button after a cancel.' },
  doneText: { type: 'string', default: '"All done"', text: 'The button when everything worked.' },
  cancelledText: { type: 'string', default: '"Cancelled"', text: 'Shown after a cancel.' },
  runningText: { type: 'string', default: '"Working"', text: 'Announced before the name of each step.' },
  errorText: { type: '(error) => string', default: '"This step didn’t work."', text: 'Shown under the step that failed.' },
}

export const doc: Doc = {
  group: 'Feedback',
  title: 'Task steps',
  icon: 'M6 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm0 12a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM6 8v8m6-10h8m-8 12h8',
  text: 'Runs a few jobs one after another and shows where it is. A retry carries on from the step that failed.',
  waits: 'Spinner and progress',
  fails: 'Retries from that step',
  undone: 'Cancel, then resume',
  keys: [['Enter', 'Starts, cancels or retries']],
  code: `<TaskSteps
  steps={[
    { id: 'build', label: 'Build the site', run: (signal) => build(signal) },
    { id: 'upload', label: 'Upload the files', run: (signal, report) => upload(signal, report) },
  ]}
  startText="Publish"
/>`,
  Demo,
  props,
  rest: 'It also takes every prop of a div.',
  examples: [
    { title: 'Custom text', text: 'Name the button after the job, and rename Cancel and Resume.', code: 'cancelText="Stop"\nresumeText="Carry on"', Demo: Words },
    { title: 'When it ends', text: 'Say what happens next, and why a step failed.', code: 'errorText={() => "The card was declined."}\nonComplete={() => confirm()}', Demo: Complete },
  ],
}
