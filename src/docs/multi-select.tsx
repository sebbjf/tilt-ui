import type { ComponentProps } from 'react'
import { MultiSelect, type MultiSelectProps } from '@/components/ui/multi-select'
import { SearchDemo } from '../demos'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const teams = [
  { value: 'design', label: 'Design', hint: '4 people' },
  { value: 'engineering', label: 'Engineering', hint: '11 people' },
  { value: 'support', label: 'Support', hint: '6 people' },
  { value: 'legal', label: 'Legal', hint: 'Invite only', disabled: true },
]

const props: Props<MultiSelectProps, ComponentProps<'input'>> = {
  options: { type: '{ value, label, hint?, disabled? }[]', default: '[]', text: 'The choices, filtered as you type.' },
  loadOptions: { type: '(query, signal) => Promise<Option[]>', text: 'Searches on the server instead. Rejecting offers a retry.' },
  value: { type: 'string[]', text: 'The selection, when you keep the state.' },
  defaultValue: { type: 'string[]', default: '[]', text: 'The selection at the start, when the component keeps it.' },
  onValueChange: { type: '(value) => void', text: 'Runs on every change.' },
  onCreate: { type: '(label) => Option | Promise<Option>', text: 'Lets people add a choice that is not there.' },
  max: { type: 'number', text: 'How many can be selected.' },
  label: { type: 'ReactNode', text: 'The visible label.' },
  name: { type: 'string', text: 'Sends each value with a form.' },
  messages: { type: 'Partial<MultiSelectMessages>', text: 'Every other text, for translation.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Multi-select',
  icon: 'm3 7 2 2 3-4M3 17l2 2 3-4M12 7h9M12 17h9',
  text: 'Searches as you type, on the server if you like. Keeps the old results until the new ones are in.',
  waits: 'Old results stay',
  fails: 'Retry in the list',
  undone: 'Backspace removes',
  keys: [['↑ ↓', 'Move through the list'], ['Enter', 'Adds or removes'], ['←', 'Goes to the chips'], ['Esc', 'Closes the list']],
  code: `<MultiSelect
  label="Reviewers"
  loadOptions={(query, signal) =>
    searchPeople(query, signal)
  }
  max={4}
/>`,
  Demo: SearchDemo,
  props,
  rest: 'It also takes the props of an input, such as placeholder and disabled.',
  examples: [
    { title: 'Create what is missing', text: 'Type a tag that is not there and add it from the list.', code: 'onCreate={(label) => saveTag(label)}', Demo: () => <MultiSelect label="Tags" placeholder="Add a tag…" options={['Bug', 'Idea', 'Question'].map((label) => ({ value: label, label }))} defaultValue={['Idea']} onCreate={(label) => request().then(() => ({ value: label, label }))} /> },
    { title: 'Hints and closed options', text: 'A plain list, filtered in the browser. Hints are searched too.', code: "{ value: 'legal', label: 'Legal',\n  hint: 'Invite only', disabled: true }", Demo: () => <MultiSelect label="Teams" placeholder="Choose teams…" options={teams} /> },
  ],
}
