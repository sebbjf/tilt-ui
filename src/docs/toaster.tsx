import { type ReactNode, useState } from 'react'
import { toast, Toaster, type ToasterProps, type ToastOptions, type ToastPromiseOptions, type ToastUndoOptions } from '@/components/ui/toaster'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Button({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="h-10 cursor-pointer rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-xs transition-[scale,background-color] duration-150 hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11">
      {children}
    </button>
  )
}

// The only Toaster of the page. The examples below send their toasts to it.
function Demo() {
  const [drafts, setDrafts] = useState(3)
  return (
    <div className="flex min-h-24 flex-col items-center justify-center gap-4">
      <p className="text-sm text-muted-foreground">{drafts === 1 ? '1 draft' : `${drafts} drafts`}</p>
      <div className="flex flex-wrap justify-center gap-2.5">
        <Button onClick={() => toast.promise(request, { pending: 'Publishing', success: 'Your post is live', error: 'Couldn’t publish', description: 'Autumn notes' })}>
          Publish
        </Button>
        <Button
          onClick={() => {
            if (!drafts) return
            setDrafts((n) => n - 1)
            toast.undo('Draft deleted', { onUndo: () => setDrafts((n) => n + 1), onCommit: request })
          }}
        >
          Delete a draft
        </Button>
        <Button onClick={() => toast('Link copied', { description: 'Anyone with it can read the post.' })}>Copy link</Button>
      </div>
      <Toaster />
    </div>
  )
}

function WithAction() {
  return (
    <div className="flex justify-center">
      <Button onClick={() => toast('Meeting moved to Friday', { action: { label: 'Open calendar', onClick: () => toast('Calendar opened') } })}>Move meeting</Button>
    </div>
  )
}

function Plain() {
  return (
    <div className="flex justify-center">
      <Button onClick={() => toast.promise(request().then(() => 24), { pending: 'Exporting', success: (rows) => `${rows} rows exported`, error: 'Export failed' })}>Export</Button>
    </div>
  )
}

const props: Props<ToasterProps> = {
  id: { type: 'string', default: '"default"', text: 'Shows the toasts sent with the same toaster option. Needed only for a second one.' },
  label: { type: 'string', default: '"Notifications"', text: 'Names the region for screen readers.' },
  undoText: { type: 'string', default: '"Undo"', text: 'The button of an undo toast.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The button of a failed one.' },
  closeText: { type: 'string', default: '"Dismiss"', text: 'Names the close button.' },
}

const description = { type: 'string', text: 'A second line under the message.' }
const toaster = { type: 'string', default: '"default"', text: 'The id of the Toaster that shows it.' }

const options: Props<ToastOptions, object> = {
  description,
  action: { type: '{ label, onClick }', text: 'A button of its own. Pressing it closes the toast.' },
  duration: { type: 'number', default: '4000', text: 'How long it stays, in ms: 8000 with an action. Infinity keeps it. Hover and focus pause it.' },
  toaster,
}

const promiseOptions: Props<ToastPromiseOptions<unknown>, object> = {
  pending: { type: 'string', required: true, text: 'Shown while it waits.' },
  success: { type: 'string | (value) => string', required: true, text: 'Shown when it worked.' },
  error: { type: 'string | (error) => string', required: true, text: 'Shown when it failed. It stays until closed, with a Retry if you passed a function.' },
  description: { type: 'string', text: 'A second line while it waits and if it fails.' },
  toaster,
}

const undoOptions: Props<ToastUndoOptions, object> = {
  onUndo: { type: '() => void', required: true, text: 'Brings it back. Also runs if onCommit rejects.' },
  onCommit: { type: '() => unknown', required: true, text: 'Runs when the time is over, the toast is closed or the person leaves the page. Pass keepalive: true to its fetch, or the browser may cancel it as the page closes.' },
  duration: { type: 'number', default: '5000', text: 'Time to undo, in ms.' },
  errorText: { type: 'string', default: '"Couldn’t finish, so it’s back."', text: 'Shown when onCommit rejects.' },
  description,
  toaster,
}

export const doc: Doc = {
  group: 'Feedback',
  title: 'Toaster',
  icon: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9m4.3 13a2 2 0 0 0 3.4 0',
  text: 'Short notes you can send from anywhere. They can show progress, offer a retry or be undone. Press a few and hover over the stack.',
  waits: 'One toast that morphs',
  fails: 'Retry in the toast',
  undone: 'Time to take it back',
  keys: [['Tab', 'Reaches the toasts'], ['Esc', 'Dismisses one']],
  code: `<Toaster />

toast('Link copied', { description: 'Anyone with it can read.' })

toast.promise(() => publish(), {
  pending: 'Publishing',
  success: 'Your post is live',
  error: 'Couldn’t publish',
})

toast.undo('Draft deleted', {
  onUndo: () => restore(),
  onCommit: () => remove(),
})`,
  Demo,
  props,
  rest: 'It also takes className. Every call returns an id, and toast.dismiss(id) closes that toast.',
  api: { 'toast(message, options)': options, 'toast.promise(run, options)': promiseOptions, 'toast.undo(message, options)': undoOptions },
  examples: [
    { title: 'One more step', text: 'A toast can carry a button of its own.', code: 'action: { label: "Open calendar", onClick: open }', Demo: WithAction },
    { title: 'A promise', text: 'Given a promise instead of a function there is no Retry, and success can read the result.', code: 'toast.promise(request, {\n  success: (rows) => `${rows} rows exported`,\n})', Demo: Plain },
  ],
}
