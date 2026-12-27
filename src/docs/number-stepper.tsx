import type { ComponentProps } from 'react'
import { NumberStepper, type NumberStepperProps } from '@/components/ui/number-stepper'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Seats() {
  return (
    <div className="flex min-h-32 items-start justify-between gap-3 rounded-xl border bg-card p-4 shadow-xs">
      <div className="min-w-0 text-sm">
        <p className="font-medium">Team plan</p>
        <p className="text-muted-foreground">Up to 12 people</p>
      </div>
      <NumberStepper label="Seats" defaultValue={4} min={1} max={12} onSave={request} />
    </div>
  )
}

function Halves() {
  return <NumberStepper label="Litres of water a day" defaultValue={1.5} min={0} max={5} step={0.5} onSave={request} />
}

function Words() {
  return (
    <NumberStepper
      label="Price in euros"
      defaultValue={95}
      step={5}
      min={0}
      delay={1200}
      onSave={request}
      errorText={(saved) => `The price is still ${saved} €.`}
    />
  )
}

const props: Props<NumberStepperProps, ComponentProps<'input'>> = {
  label: { type: 'string', required: true, text: 'Shown above the control.' },
  onSave: { type: '(value, signal) => unknown', required: true, text: 'Saves the number once the presses stop. Rejecting goes back to the last saved one.' },
  defaultValue: { type: 'number', default: '0', text: 'The saved number at the start. Change the key to load another one.' },
  min: { type: 'number', text: 'The lowest number. Going past it bumps.' },
  max: { type: 'number', text: 'The highest number. Going past it bumps.' },
  step: { type: 'number', default: '1', text: 'What one press adds or takes away.' },
  delay: { type: 'number', default: '600', text: 'Quiet time before it saves, in ms.' },
  decreaseText: { type: 'string', default: '"Decrease"', text: 'Names the minus button, followed by the label.' },
  increaseText: { type: 'string', default: '"Increase"', text: 'Names the plus button, followed by the label.' },
  savingText: { type: 'string', default: '"Saving…"', text: 'Shown when saving takes longer than 150 ms.' },
  savedText: { type: 'string', default: '"Saved"', text: 'Shown when it worked.' },
  errorText: { type: '(saved, error) => string', text: 'Says why the number went back. It gets the last saved number and what onSave threw.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Sends the refused number again.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Number stepper',
  icon: 'M3 6h18v12H3zM6.5 12h4M13.5 12h4M15.5 10v4',
  text: 'Minus, a number and plus, saved once you stop pressing. Add a few seats, or hold the button down.',
  waits: 'One save for many presses',
  fails: 'Retries, then rolls back',
  keys: [['↑ ↓', 'One step'], ['Page ↑ ↓', 'Ten steps'], ['Home End', 'The limits']],
  code: `<NumberStepper
  label="Seats"
  defaultValue={team.seats}
  min={1}
  max={12}
  onSave={(seats, signal) => setSeats(seats, { signal })}
/>`,
  Demo: Seats,
  props,
  rest: 'It also takes the props of an input, such as name and disabled.',
  examples: [
    { title: 'Half steps', text: 'Decimals stay tidy, and you can type a number too.', code: 'step={0.5}\nmin={0}\nmax={5}', Demo: Halves },
    { title: 'Say why', text: 'Put the reason in your own words. Set the server to Fails to see it.', code: 'errorText={(saved) =>\n  `The price is still ${saved} €.`\n}', Demo: Words },
  ],
}
