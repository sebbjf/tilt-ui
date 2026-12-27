import type { ComponentProps } from 'react'
import { NestSwitch, type NestSwitchProps, type SwitchOption } from '@/components/ui/nest-switch'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const start: SwitchOption[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'start', label: 'Get started', options: [{ id: 'signup', label: 'Sign up' }, { id: 'login', label: 'Log in' }] },
]

const props: Props<NestSwitchProps, ComponentProps<'fieldset'>> = {
  label: { type: 'string', required: true, text: 'The name of the group, for screen readers.' },
  options: { type: '{ id, label, icon?, options? }[]', required: true, text: 'The choices, all as wide as each other. One with options of its own unfolds into them. Two or three fit well.' },
  defaultValue: { type: 'string', required: true, text: 'The id picked at the start. For something inside another option, the id of the inner one.' },
  onChange: { type: '(id, signal) => unknown', text: 'Called with the pick. It may return a promise: if that rejects it is tried once more, and then the switch goes back.' },
  errorText: { type: 'string', default: '"That didn’t work. Try again."', text: 'Under the switch for 3 seconds when it had to go back.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Nest switch',
  dare: 'Pick a side. It unfolds.',
  icon: 'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6zM16 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  text: 'A switch where one side unfolds into two more. The second choice only shows up when it is needed.',
  waits: 'Changes before the server',
  fails: 'Retries, then goes back',
  undone: 'Pick the last one again',
  keys: [['← →', 'Goes through all of them, also the folded ones']],
  code: `<NestSwitch
  label="Where to"
  defaultValue="explore"
  options={[
    { id: "explore", label: "Explore" },
    { id: "start", label: "Get started", options: [
      { id: "signup", label: "Sign up" },
      { id: "login", label: "Log in" },
    ] },
  ]}
  onChange={(id) => openPanel(id)}
/>`,
  Demo: () => <NestSwitch label="Where to" options={start} defaultValue="explore" onChange={request} className="mx-auto max-w-sm" />,
  props,
  rest: 'It also takes every prop of a fieldset, such as disabled.',
  examples: [
    {
      title: 'As tabs, with icons',
      text: 'Without anything to unfold it is a row of tabs.',
      code: '{ id: "todo", label: "To do", icon: <LoaderIcon /> }',
      Demo: () => (
        <NestSwitch
          label="Tasks"
          defaultValue="todo"
          options={[
            { id: 'todo', label: 'To do', icon: <Icon path="M12 3v4M12 17v4M3 12h4M17 12h4M5.600 5.600l2.800 2.800M15.600 15.600l2.800 2.800M5.600 18.400l2.800-2.800M15.600 8.400l2.800-2.800" className="max-sm:hidden" /> },
            { id: 'done', label: 'Completed', icon: <Icon path="M20 6 9 17l-5-5" className="max-sm:hidden" /> },
            { id: 'pending', label: 'Pending', icon: <Icon path="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" className="max-sm:hidden" /> },
          ]}
        />
      ),
    },
    {
      title: 'Both sides unfold',
      text: 'Each side opens on its first choice.',
      code: 'options={[\n  { id: "rent", label: "Rent", options: [flat, room] },\n  { id: "buy", label: "Buy", options: [newHome, resale] },\n]}',
      Demo: () => (
        <NestSwitch
          label="Homes"
          defaultValue="flat"
          options={[
            { id: 'rent', label: 'Rent', options: [{ id: 'flat', label: 'Flat' }, { id: 'room', label: 'Room' }] },
            { id: 'buy', label: 'Buy', options: [{ id: 'new', label: 'New' }, { id: 'resale', label: 'Resale' }] },
          ]}
        />
      ),
    },
  ],
}
