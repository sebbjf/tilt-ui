import type { ComponentProps } from 'react'
import { OptimisticSwitch, type OptimisticSwitchProps } from '@/components/ui/optimistic-switch'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Notifications() {
  return (
    <div className="min-h-52 space-y-4">
      <OptimisticSwitch label="Mentions" description="When someone writes your name." defaultChecked onSave={request} />
      <OptimisticSwitch label="Weekly digest" description="A summary every Monday." onSave={request} />
      <OptimisticSwitch label="Product news" description="New features, once a month." onSave={request} />
    </div>
  )
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 2500))

function Slow() {
  return <OptimisticSwitch label="Public profile" description="This server takes its time. Flip it as often as you like." onSave={wait} />
}

function Reason() {
  return (
    <div className="min-h-24">
      <OptimisticSwitch
        label="Two-step sign in"
        description="Ask for a code on new devices."
        onSave={request}
        errorText={(error) => (error as Error).message}
        retryText="Ask again"
      />
    </div>
  )
}

const props: Props<OptimisticSwitchProps, ComponentProps<'input'>> = {
  label: { type: 'ReactNode', required: true, text: 'Names the switch.' },
  description: { type: 'ReactNode', text: 'A second line under the label.' },
  onSave: { type: '(next, signal) => unknown', required: true, text: 'Saves the value. Rejecting flips the switch back. The signal aborts when a newer flip replaces this one.' },
  errorText: { type: 'string | (error) => string', default: '"Couldn’t save, so it’s back as it was."', text: 'Why it went back.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button that tries the same change again.' },
  savingText: { type: 'string', default: '"Saving"', text: 'Announced when saving takes longer than 150 ms.' },
  savedText: { type: 'string', default: '"Saved"', text: 'Announced when it saved.' },
  defaultChecked: { type: 'boolean', default: 'false', text: 'The saved value at the start. Change the key to load a new one.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Optimistic switch',
  icon: 'M7 7h10a5 5 0 0 1 0 10H7A5 5 0 0 1 7 7zM17 12h.01',
  text: 'Flips at once and saves in the background. If that fails, it slides back and says why.',
  waits: 'Spinner in the thumb',
  fails: 'Retries, then slides back',
  keys: [['Space', 'Flips it']],
  code: `<OptimisticSwitch
  label="Weekly digest"
  description="A summary every Monday."
  onSave={(next, signal) => save({ digest: next }, { signal })}
/>`,
  Demo: Notifications,
  props,
  rest: 'It also takes the props of a checkbox, except checked. className goes on the row.',
  examples: [
    { title: 'A slow server', text: 'A spinner shows in the thumb, and only your last flip counts.', code: 'onSave={(next, signal) => save(next, { signal })}', Demo: Slow },
    { title: 'The real reason', text: 'Show what the server said instead of a general line. Set the server to Fails to see it.', code: 'errorText={(error) => error.message}\nretryText="Ask again"', Demo: Reason },
  ],
}
