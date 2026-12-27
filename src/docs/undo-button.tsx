import { type ComponentProps, useState } from 'react'
import { UndoButton, type UndoButtonProps } from '@/components/ui/undo-button'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Draft() {
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">
        Message to Hana
        <textarea rows={3} defaultValue="The venue is booked. See you on Friday at seven." className="mt-1.5 block w-full resize-none rounded-lg border border-input bg-card px-3 py-2 text-base font-normal shadow-xs outline-none transition-[box-shadow,border-color] duration-200 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 md:text-sm" />
      </label>
      <div className="flex justify-end">
        <UndoButton action={request} pendingText="Sending" successText="Sent" className="min-w-32">
          Send
        </UndoButton>
      </div>
    </div>
  )
}

function Longer() {
  return (
    <UndoButton action={request} duration={10_000} undoText="Keep it" hintText="Press again to keep it" undoneText="Kept" pendingText="Publishing" successText="Published">
      Publish post
    </UndoButton>
  )
}

function Stays() {
  const [sent, setSent] = useState(0)
  return (
    <div className="flex items-center gap-4 text-sm">
      <UndoButton action={() => request().then(() => setSent((n) => n + 1))} duration={3000} resetAfter={Infinity} successText="Invited">
        Invite Bruno
      </UndoButton>
      <span className="text-muted-foreground">{sent} sent</span>
    </div>
  )
}

const props: Props<UndoButtonProps, ComponentProps<'button'>> = {
  action: { type: '() => unknown', required: true, text: 'Runs when the time to undo is over. It also runs if the button unmounts or the page is closed first. Pass keepalive: true to its fetch, or the browser may cancel it as the page closes.' },
  duration: { type: 'number', default: '5000', text: 'Time to undo, in ms.' },
  resetAfter: { type: 'number', default: '2000', text: 'How long the success stays, in ms. Infinity keeps it.' },
  undoText: { type: 'string', default: '"Undo"', text: 'The label while the clock runs.' },
  hintText: { type: 'string', default: '"Press again to undo"', text: 'Announced while the clock runs.' },
  undoneText: { type: 'string', default: '"Undone"', text: 'Announced after undoing.' },
  pendingText: { type: 'string', default: '"Working"', text: 'Shown when the action takes longer than 150 ms.' },
  successText: { type: 'string', default: '"Done"', text: 'Shown when it worked.' },
  errorText: { type: 'string', default: '"Try again"', text: 'Shown when it failed. The next press runs the action at once.' },
  onError: { type: '(error) => void', text: 'Gets what the action threw.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Undo button',
  icon: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  text: 'Waits a few seconds before it acts, and a second press takes it back.',
  waits: 'Sends after 5 seconds',
  fails: 'Next press retries',
  undone: 'Press it again',
  keys: [['Enter', 'Sends, or undoes'], ['Esc', 'Undoes']],
  code: `<UndoButton
  action={() => sendMessage(draft)}
  pendingText="Sending"
  successText="Sent"
>
  Send
</UndoButton>`,
  Demo: Draft,
  props,
  rest: 'It also takes every prop of a button.',
  examples: [
    { title: 'Custom text and time', text: 'Give people more time when an action is hard to take back.', code: 'duration={10_000}\nundoText="Keep it"', Demo: Longer },
    { title: 'Only once', text: 'The button stays done, so an invite cannot be sent twice.', code: 'resetAfter={Infinity}', Demo: Stays },
  ],
}
