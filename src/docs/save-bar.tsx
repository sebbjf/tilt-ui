import type { ComponentProps } from 'react'
import { SaveBar, type SaveBarProps } from '@/components/ui/save-bar'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const input = 'mt-2 block h-10 w-full rounded-lg border border-input bg-card px-3 text-base shadow-xs outline-none transition-[border-color,box-shadow] duration-200 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 md:text-sm pointer-coarse:h-11'

function Workspace() {
  return (
    <SaveBar onSave={request}>
      <div className="space-y-4">
        <label className="block font-medium">
          Workspace name
          <input name="name" defaultValue="Harbour Studio" required autoComplete="off" className={input} />
        </label>
        <label className="block font-medium">
          Language
          <select name="language" defaultValue="English" className={`${input} px-2!`}>
            <option>English</option>
            <option>Español</option>
            <option>Português</option>
          </select>
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-3 pointer-coarse:min-h-11">
          <input type="checkbox" name="digest" defaultChecked className="size-4.5 accent-primary" />
          Send a summary every Monday
        </label>
      </div>
    </SaveBar>
  )
}

function Reason() {
  return (
    <SaveBar onSave={request} errorText={(error) => (error as Error).message}>
      <label className="block font-medium">
        Public address
        <input name="address" defaultValue="harbour-studio" autoComplete="off" spellCheck={false} className={input} />
      </label>
    </SaveBar>
  )
}

function Words() {
  return (
    <SaveBar onSave={request} unsavedText="Not published" saveText="Publish" savingText="Publishing…" savedText="Published" undoDuration={10000}>
      <label className="block font-medium">
        Opening hours
        <input name="hours" defaultValue="Tuesday to Sunday, 10 to 18" autoComplete="off" className={input} />
      </label>
    </SaveBar>
  )
}

const props: Props<SaveBarProps, ComponentProps<'form'>> = {
  onSave: { type: '(data, signal) => unknown', required: true, text: 'Saves the form, given its FormData. Rejecting keeps the changes and says why. The signal aborts when a newer save replaces this one.' },
  undoDuration: { type: 'number', default: '6000', text: 'Time to undo a discard, in ms. Hover and keyboard focus hold it.' },
  unsavedText: { type: 'string', default: '"Unsaved changes"', text: 'Shown while something differs from what is saved.' },
  saveText: { type: 'string', default: '"Save"', text: 'The button that saves.' },
  savingText: { type: 'string', default: '"Saving…"', text: 'Shown when saving takes longer than 150 ms.' },
  savedText: { type: 'string', default: '"Saved"', text: 'Shown for a moment when it worked.' },
  discardText: { type: 'string', default: '"Discard"', text: 'The button that puts the saved values back.' },
  discardedText: { type: 'string', default: '"Changes discarded"', text: 'Shown while a discard can be undone.' },
  undoText: { type: 'string', default: '"Undo"', text: 'Brings the discarded changes back.' },
  errorText: { type: 'string | (error) => string', default: '"Couldn’t save. Nothing is lost."', text: 'Says why it was not saved. A function gets what onSave threw.' },
  retryText: { type: 'string', default: '"Retry"', text: 'The save button after a failure.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Save bar',
  icon: 'M3 5h18M3 9h11M3 14h18v6H3zM14 17h4',
  text: 'A form that tells you when something is not saved. Change a field, then put it back and the bar leaves by itself.',
  waits: 'You can keep typing',
  fails: 'Keeps the changes, says why',
  undone: 'Discard can be undone',
  keys: [['Ctrl S', 'Saves, or ⌘ S on a Mac'], ['Enter', 'Saves from a one-line field']],
  code: `<SaveBar onSave={(data, signal) => saveSettings(data, { signal })}>
  <label>
    Workspace name
    <input name="name" defaultValue={workspace.name} required />
  </label>
</SaveBar>`,
  Demo: Workspace,
  props,
  rest: 'It also takes the props of a form, except action. Give the fields a defaultValue instead of a value, and change the key to load others. The browser warns before the page closes only while something is unsaved.',
  examples: [
    { title: 'Say why', text: 'Show the reason your server gave. Set the server to Fails to see it.', code: 'errorText={(error) => error.message}', Demo: Reason },
    { title: 'Custom text', text: 'Name the action after what it does, and leave more time to undo a discard.', code: 'unsavedText="Not published"\nsaveText="Publish"\nundoDuration={10000}', Demo: Words },
  ],
}
