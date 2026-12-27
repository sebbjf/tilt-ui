import { type ComponentProps, useState } from 'react'
import { ConfirmDialog, type ConfirmDialogProps } from '@/components/ui/confirm-dialog'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Project() {
  const [deleted, setDeleted] = useState(false)
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <div className="min-w-0 text-sm">
        <p className={deleted ? 'truncate font-medium line-through opacity-60' : 'truncate font-medium'}>acme-website</p>
        <p className="text-muted-foreground" role="status">{deleted ? 'Deleted' : '14 deployments'}</p>
      </div>
      {deleted ? (
        // It takes the place of the button that had the focus.
        <button ref={(node) => node?.focus()} type="button" onClick={() => setDeleted(false)} className="h-10 cursor-pointer rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-xs hover:bg-accent">
          Restore
        </button>
      ) : (
        <ConfirmDialog
          variant="destructive"
          title="Delete acme-website?"
          description="Its 14 deployments go with it. This cannot be undone."
          confirmText="Delete project"
          pendingText="Deleting"
          errorText="The server didn’t answer. Your project is still here."
          onConfirm={async () => {
            await request()
            setDeleted(true)
          }}
        >
          Delete
        </ConfirmDialog>
      )}
    </div>
  )
}

function Publish() {
  return (
    <ConfirmDialog title="Publish the new menu?" description="Everyone with the link will see it." confirmText="Publish" cancelText="Not yet" pendingText="Publishing" onConfirm={request}>
      Publish menu
    </ConfirmDialog>
  )
}

/** A long job that stops when told to. */
const exportAll = (signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 8000)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })

function Stop() {
  return (
    <ConfirmDialog title="Export every photo?" description="It takes a while. Cancel stops it." confirmText="Export" pendingText="Exporting" onConfirm={exportAll}>
      Export photos
    </ConfirmDialog>
  )
}

const props: Props<ConfirmDialogProps, ComponentProps<'button'>> = {
  title: { type: 'ReactNode', required: true, text: 'The question.' },
  description: { type: 'ReactNode', text: 'What happens if they say yes.' },
  onConfirm: { type: '(signal) => unknown', required: true, text: 'Runs on confirm, and the dialog closes when it resolves. Cancel aborts the signal, and Escape does nothing while it runs.' },
  confirmText: { type: 'string', default: '"Confirm"', text: 'The button that says yes.' },
  cancelText: { type: 'string', default: '"Cancel"', text: 'The button that leaves.' },
  pendingText: { type: 'string', default: '"Working"', text: 'Shown when it takes longer than 150 ms.' },
  errorText: { type: 'string | (error) => string', default: '"That didn’t work. Nothing has changed."', text: 'Shown inside the dialog when it fails.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The confirm button after a failure.' },
  variant: { type: '"primary" | "destructive"', default: '"primary"', text: 'The look of the confirm button.' },
  onError: { type: '(error) => void', text: 'Gets what onConfirm threw.' },
}

export const doc: Doc = {
  group: 'Feedback',
  title: 'Confirm dialog',
  icon: 'M4 5h16v14H4zM8 10h8M13 15h3',
  text: 'Asks before it acts and stays open until it is done. It grows out of the button that opened it.',
  waits: 'Stays open, spinner',
  fails: 'Shakes, offers retry',
  undone: 'Cancel aborts it',
  keys: [['Esc', 'Closes it, unless it is working']],
  code: `<ConfirmDialog
  title="Delete acme-website?"
  description="This cannot be undone."
  confirmText="Delete project"
  variant="destructive"
  onConfirm={(signal) => deleteProject(id, { signal })}
>
  Delete
</ConfirmDialog>`,
  Demo: Project,
  props,
  rest: 'Its children and the other button props go on the button that opens it.',
  examples: [
    { title: 'Other actions', text: 'Use it for anything worth a second look.', code: 'confirmText="Publish"\ncancelText="Not yet"', Demo: Publish },
    { title: 'Stopping halfway', text: 'Pass the signal on and Cancel stops the work.', code: 'onConfirm={(signal) => exportAll({ signal })}', Demo: Stop },
  ],
}
