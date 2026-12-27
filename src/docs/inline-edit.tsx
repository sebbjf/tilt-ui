import { InlineEdit, type InlineEditProps } from '@/components/ui/inline-edit'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

function Project() {
  return (
    <div className="min-h-40 rounded-xl border bg-card p-4 shadow-xs">
      <InlineEdit label="project name" defaultValue="Spring launch" onSave={request} className="text-xl font-semibold" />
      <p className="px-2.5 text-sm text-muted-foreground">12 tasks, due on Friday</p>
    </div>
  )
}

function Checked() {
  return (
    <div className="min-h-20 text-sm">
      <InlineEdit
        label="team name"
        defaultValue="Night owls"
        validate={(name) => (name.trim().length < 3 ? 'Use at least 3 letters.' : undefined)}
        onSave={request}
      />
    </div>
  )
}

function Empty() {
  return (
    <div className="min-h-20 text-sm">
      <InlineEdit label="description" defaultValue="" placeholder="Add a description" onSave={request} />
    </div>
  )
}

const props: Props<InlineEditProps> = {
  label: { type: 'string', required: true, text: 'Names the text and the field for screen readers.' },
  defaultValue: { type: 'string', required: true, text: 'The text at the start. Change the key to load another one.' },
  onSave: { type: '(value) => unknown', required: true, text: 'Runs on Enter or blur when the text changed. Rejecting keeps the draft in the field, with a retry.' },
  validate: { type: '(value) => string | undefined', text: 'Return a message to refuse the text before it is sent.' },
  placeholder: { type: 'string', default: '"Add text"', text: 'Shown when the text is empty.' },
  editText: { type: 'string', default: '"Edit"', text: 'Starts the name of the button for screen readers.' },
  savingText: { type: 'string', default: '"Saving…"', text: 'Announced when saving takes longer than 150 ms.' },
  savedText: { type: 'string', default: '"Saved"', text: 'Announced when it worked.' },
  errorText: { type: 'string', default: '"Couldn’t save."', text: 'Shown under the field when onSave rejects.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Sends the draft again.' },
  cancelText: { type: 'string', default: '"Cancel"', text: 'Brings the saved text back, for people without an Escape key.' },
  disabled: { type: 'boolean', text: 'Shows the text without letting anyone edit it.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Inline edit',
  icon: 'M16 4l4 4L9 19l-5 1 1-5zM14 6l4 4',
  text: 'Text that turns into a field in place. Click the project name to rename it.',
  waits: 'Shows your text already',
  fails: 'Keeps the draft',
  undone: 'Esc restores',
  keys: [['Enter', 'Edits, then saves'], ['Esc', 'Restores the text']],
  code: `<InlineEdit
  label="project name"
  defaultValue={project.name}
  onSave={(name) => rename(project.id, name)}
/>`,
  Demo: Project,
  props,
  rest: 'It also takes className, where the font size and weight apply to the text and the field.',
  examples: [
    { title: 'Checked first', text: 'A name shorter than 3 letters never reaches the server.', code: "validate={(name) =>\n  name.length < 3 ? 'Use at least 3 letters.' : undefined\n}", Demo: Checked },
    { title: 'Nothing yet', text: 'With no text, the placeholder is the thing to click.', code: 'defaultValue=""\nplaceholder="Add a description"', Demo: Empty },
  ],
}
