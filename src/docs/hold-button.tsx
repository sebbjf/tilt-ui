import type { ComponentProps } from 'react'
import { HoldButton, type HoldButtonProps } from '@/components/ui/hold-button'
import { HoldDemo } from '../demos'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const props: Props<HoldButtonProps, ComponentProps<'button'>> = {
  onConfirm: { type: '() => unknown', required: true, text: 'Runs once per full hold. The button waits if it returns a promise.' },
  duration: { type: 'number', default: '800', text: 'How long to hold, in ms.' },
  holdText: { type: 'string', default: '"Keep holding"', text: 'Shown while it is held.' },
  hintText: { type: 'string', default: '"Hold to confirm"', text: 'Shown after a tap that was too short.' },
  confirmText: { type: 'string', default: '"Press again"', text: 'Shown to screen readers, which cannot hold and press twice instead.' },
  pendingText: { type: 'string', default: '"Working"', text: 'Shown while onConfirm runs.' },
  confirmedText: { type: 'string', default: '"Confirmed"', text: 'Shown when it worked.' },
  errorText: { type: 'string', default: '"Hold to retry"', text: 'Shown when it failed.' },
  onError: { type: '(error) => void', text: 'Gets what onConfirm threw.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Hold button',
  dare: 'Hold it… or chicken out.',
  icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v4l2.5 2.5',
  text: 'Hold it to confirm, so a stray click deletes nothing. Works with the keyboard and screen readers too.',
  waits: 'Fills while held',
  fails: 'Hold again to retry',
  undone: 'Let go to cancel',
  keys: [['Space', 'Hold to confirm'], ['Esc', 'Cancels the hold']],
  code: `<HoldButton
  hintText="Hold to delete"
  onConfirm={() => deleteProject(id)}
>
  Delete
</HoldButton>`,
  Demo: HoldDemo,
  props,
  rest: 'It also takes every prop of a button.',
  examples: [
    { title: 'As long as it takes', text: 'Use a short hold for actions you can fix, and a longer one for those you cannot.', code: 'duration={400}\nduration={1500}', Demo: () => (
      <div className="flex flex-wrap gap-2.5">
        <HoldButton duration={400} onConfirm={request} confirmedText="Cleared">Clear draft</HoldButton>
        <HoldButton duration={1500} onConfirm={request} confirmedText="Closed">Close account</HoldButton>
      </div>
    ) },
    { title: 'When the server says no', text: 'The button says so, and holding it again retries. Set the server to Fails to see it.', code: 'errorText="Failed. Hold to retry"\nonError={(error) => report(error)}', Demo: () => <HoldButton errorText="Failed. Hold to retry" onConfirm={request}>Delete backups</HoldButton> },
  ],
}
