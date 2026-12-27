import type { ComponentProps } from 'react'
import { CopyButton, type CopyButtonProps } from '@/components/ui/copy-button'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const shareLink = () => request().then(() => 'https://example.com/s/lisbon-7f3k')

function Share() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm shadow-xs">
      <div className="min-w-0">
        <p className="font-medium">Trip to Lisbon</p>
        <p className="text-muted-foreground">Anyone with the link can look</p>
      </div>
      <CopyButton value={shareLink}>Copy link</CopyButton>
    </div>
  )
}

const command = 'npm create vite@latest'

function IconOnly() {
  return (
    <div className="flex items-center gap-2 rounded-xl border bg-card py-1.5 pr-1.5 pl-4 shadow-xs">
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{command}</code>
      <CopyButton value={command} aria-label="Copy the command" className="border-transparent bg-transparent shadow-none" />
    </div>
  )
}

/** A browser that refuses, for this one button only. */
function Refused() {
  return (
    <div
      className="flex justify-center"
      onClickCapture={() => {
        // Without a secure page there is no clipboard, and it is refused anyway.
        if (!navigator.clipboard) return
        const refuse = () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError'))
        // An own property hides the real method, and deleting it brings that back.
        Object.defineProperty(navigator.clipboard, 'writeText', { value: refuse, configurable: true })
        setTimeout(() => Reflect.deleteProperty(navigator.clipboard, 'writeText'))
      }}
    >
      <CopyButton value="LISBON-2027" manualText="Copy the code from here">Copy code</CopyButton>
    </div>
  )
}

const props: Props<CopyButtonProps, ComponentProps<'button'>> = {
  value: { type: 'string | (() => string | Promise<string>)', required: true, text: 'The text, or a function that gets it when pressed. If it rejects it is asked once more, so it must be safe to repeat.' },
  children: { type: 'ReactNode', text: 'The label. Without it only the icon shows.' },
  'aria-label': { type: 'string', default: '"Copy"', text: 'Names the button when it is only an icon.' },
  copiedText: { type: 'string', default: '"Copied"', text: 'Shown when it worked.' },
  pendingText: { type: 'string', default: '"Getting it ready"', text: 'Read out when getting the text takes longer than 150 ms.' },
  errorText: { type: 'string', default: '"Try again"', text: 'Shown when the text could not be fetched.' },
  manualText: { type: 'string', default: '"Select and copy it from here"', text: 'Above the field that opens when the browser does not allow copying.' },
  resetAfter: { type: 'number', default: '2000', text: 'How long the tick stays, in ms.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Copy button',
  icon: 'M9 9h11v11H9zM5 15H4V4h11v1',
  text: 'Copies a text, even one the server has to make first. If the browser refuses, it hands you the text to copy yourself.',
  waits: 'Spinner after 150 ms',
  fails: 'Retries, then next press',
  keys: [['Enter', 'Copies'], ['Esc', 'Closes the field']],
  code: `<CopyButton value={() => createShareLink(trip.id)}>
  Copy link
</CopyButton>`,
  Demo: Share,
  props,
  rest: 'It also takes every prop of a button.',
  examples: [
    { title: 'Only the icon', text: 'Leave out the label for a tight spot, and say what it copies with aria-label.', code: '<CopyButton\n  value={command}\n  aria-label="Copy the command"\n/>', Demo: IconOnly },
    { title: 'When the browser says no', text: 'This one is always refused. The text opens already selected, so nobody is stuck.', code: 'manualText="Copy the code from here"', Demo: Refused },
  ],
}
