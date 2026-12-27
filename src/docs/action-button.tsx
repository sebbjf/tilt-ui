import { type ComponentProps, useState } from 'react'
import { ActionButton, type ActionButtonProps } from '@/components/ui/action-button'
import { SaveDemo } from '../demos'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Variants() {
  return (
    <div className="flex flex-wrap gap-2.5">
      <ActionButton action={request} pendingText="Sending" successText="Sent">Send invite</ActionButton>
      <ActionButton variant="secondary" action={request} pendingText="Syncing" successText="Synced">Sync now</ActionButton>
      <ActionButton variant="destructive" action={request} pendingText="Leaving" successText="Left">Leave team</ActionButton>
    </div>
  )
}

function Once() {
  const [order, setOrder] = useState<number>()
  return (
    <div className="flex items-center gap-4 text-sm">
      <ActionButton action={() => request().then(() => 1042)} onSuccess={(result) => setOrder(result as number)} pendingText="Placing order" successText="Ordered" resetAfter={Infinity}>
        Place order
      </ActionButton>
      {order && <span className="text-muted-foreground transition-opacity duration-300 starting:opacity-0">Order {order}</span>}
    </div>
  )
}

const props: Props<ActionButtonProps, ComponentProps<'button'>> = {
  action: { type: '() => unknown', required: true, text: 'Runs on press. Rejecting or throwing shows the error, and the next press tries again.' },
  pendingText: { type: 'string', default: '"Working"', text: 'Shown when the action takes longer than 150 ms.' },
  successText: { type: 'string', default: '"Done"', text: 'Shown when it worked.' },
  errorText: { type: 'string', default: '"Try again"', text: 'Shown when it failed.' },
  resetAfter: { type: 'number', default: '2000', text: 'How long the success stays, in ms. Infinity keeps it.' },
  variant: { type: '"primary" | "secondary" | "destructive"', default: '"primary"', text: 'The look.' },
  onSuccess: { type: '(result) => void', text: 'Gets what the action returned.' },
  onError: { type: '(error) => void', text: 'Gets what the action threw.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Action button',
  icon: 'M4 8h16v8H4zM8 12h8',
  text: 'Shows that it is working, that it worked, or offers another try.',
  waits: 'Spinner after 150 ms',
  fails: 'Next press retries',
  keys: [['Enter', 'Runs it']],
  code: `<ActionButton
  action={() => saveProfile()}
  pendingText="Saving"
  successText="Saved"
>
  Save changes
</ActionButton>`,
  Demo: SaveDemo,
  props,
  rest: 'It also takes every prop of a button.',
  examples: [
    { title: 'Three looks', text: 'Pick one by how serious the action is.', code: 'variant="secondary"\nvariant="destructive"', Demo: Variants },
    { title: 'Only once', text: 'For an order or a payment, the button stays done, so a second click cannot repeat it.', code: 'resetAfter={Infinity}\nonSuccess={(order) => show(order)}', Demo: Once },
  ],
}
