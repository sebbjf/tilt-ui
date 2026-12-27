import type { ComponentProps } from 'react'
import { AutosaveField, type AutosaveFieldProps } from '@/components/ui/autosave-field'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Notes() {
  return (
    <div className="min-h-52">
      <AutosaveField label="Notes for Thursday" defaultValue="Ask Hana about the venue." onSave={request} />
    </div>
  )
}

function Patient() {
  return <AutosaveField label="Bio" placeholder="A few words about you" delay={2000} maxLength={160} onSave={request} />
}

function Words() {
  return (
    <AutosaveField
      label="Draft reply"
      placeholder="Write your answer"
      hintText="Drafts are kept for you"
      savedText="Draft kept"
      errorText="Draft not kept"
      onSave={request}
    />
  )
}

const props: Props<AutosaveFieldProps, ComponentProps<'textarea'>> = {
  label: { type: 'string', required: true, text: 'Shown above the field.' },
  onSave: { type: '(value, signal) => unknown', required: true, text: 'Saves the text. The signal aborts when a newer save replaces this one.' },
  defaultValue: { type: 'string', default: '""', text: 'The text at the start. Change the key to load another one.' },
  delay: { type: 'number', default: '800', text: 'Pause in typing before it saves, in ms. Leaving the field saves at once.' },
  hintText: { type: 'string', default: '"Saves on its own"', text: 'The status line before anything is typed.' },
  unsavedText: { type: 'string', default: '"Unsaved"', text: 'Shown while you type.' },
  savingText: { type: 'string', default: '"Saving…"', text: 'Shown when saving takes longer than 150 ms.' },
  savedText: { type: 'string', default: '"Saved"', text: 'Shown when the server has your words.' },
  retryingText: { type: 'string', default: '"Not saved yet, trying again"', text: 'Shown after a failure, while it tries again by itself.' },
  errorText: { type: 'string', default: '"Couldn’t save"', text: 'Shown when four tries in a row have failed.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Sends the text again.' },
  onChange: { type: '(event) => void', text: 'Runs on every change, as on a textarea.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Autosave field',
  icon: 'M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6',
  text: 'A text box that saves itself when you stop typing. Add a line and watch the status underneath.',
  waits: 'Saves after a pause',
  fails: 'Keeps trying by itself',
  code: `<AutosaveField
  label="Notes"
  defaultValue={note.body}
  onSave={(body, signal) => saveNote(note.id, body, { signal })}
/>`,
  Demo: Notes,
  props,
  rest: 'It also takes every prop of a textarea. It warns before the page closes only while something is unsaved.',
  examples: [
    { title: 'A longer pause', text: 'Wait two seconds before saving, to send the server fewer requests.', code: 'delay={2000}\nmaxLength={160}', Demo: Patient },
    { title: 'Custom text', text: 'Every message in the status line is a prop.', code: 'hintText="Drafts are kept for you"\nsavedText="Draft kept"', Demo: Words },
  ],
}
