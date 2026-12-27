import type { ComponentProps } from 'react'
import { CommandMenu, type CommandGroup, type CommandMenuProps } from '@/components/ui/command-menu'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const href = '#command-menu'
const groups: CommandGroup[] = [
  {
    label: 'Go to',
    commands: [
      { id: 'home', label: 'Home', href, icon: <Icon path="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" /> },
      { id: 'orders', label: 'Orders', href, hint: '12 open', keywords: 'sales', icon: <Icon path="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" /> },
      { id: 'cafe', label: 'Café de la Paix', href, hint: 'Customer', icon: <Icon path="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9h1a3 3 0 0 1 0 6h-1M8 3v2M12 3v2" /> },
      { id: 'settings', label: 'Settings', href, keywords: 'preferences account', icon: <Icon path="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" /> },
    ],
  },
  {
    label: 'Do',
    commands: [
      { id: 'publish', label: 'Publish the shop', run: request, keywords: 'deploy', icon: <Icon path="M12 16V4M7 9l5-5 5 5M4 20h16" /> },
      { id: 'report', label: 'Send the report to Ada', run: request, keywords: 'email', icon: <Icon path="M3 11l18-7-7 17-3-7z" /> },
      { id: 'cache', label: 'Clear the cache', run: request, icon: <Icon path="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /> },
    ],
  },
]

const props: Props<CommandMenuProps, ComponentProps<'button'>> = {
  groups: { type: '{ label, commands }[]', required: true, text: 'A command is { id, label, hint?, icon?, keywords? } and either an href or a run. Each id is used once. If run returns a promise, the row shows how it goes.' },
  onNavigate: { type: '(command, event) => void', text: 'Runs when a link is followed. With a router, call event.preventDefault() and go there yourself.' },
  label: { type: 'string', default: '"Search or jump to…"', text: 'On the button. It also names the panel and the field.' },
  placeholder: { type: 'string', default: '"What do you need?"', text: 'In the empty field.' },
  emptyText: { type: '(query) => ReactNode', text: 'When nothing matches.' },
  pendingText: { type: 'string', default: '"Working…"', text: 'On the row while it runs.' },
  doneText: { type: 'string', default: '"Done"', text: 'On the row when it worked. The panel then closes, unless you went on with something else.' },
  retryText: { type: 'string', default: '"Try again"', text: 'On the row when it failed. Pressing it runs it again.' },
  errorText: { type: '(label) => string', text: 'On the button, when something failed after the panel was closed.' },
  closeText: { type: 'string', default: '"Close"', text: 'The name of the Esc button.' },
  children: { type: 'ReactNode', text: 'In place of what is in the button. With only an icon, add an aria-label.' },
}

const stop: CommandMenuProps['onNavigate'] = (_, event) => event.preventDefault()

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Command menu',
  icon: 'M9 9V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z',
  text: 'Every page and action, a few letters away. Ctrl K or ⌘ K opens it from anywhere, and accents do not matter.',
  waits: 'The row says it is working',
  fails: 'The row offers a retry',
  keys: [['Ctrl K', 'Opens and closes it'], ['↑ ↓', 'Moves through it'], ['Enter', 'Runs it, or goes there'], ['Esc', 'Closes it']],
  code: `<CommandMenu
  groups={[
    { label: "Go to", commands: [
      { id: "orders", label: "Orders", href: "/orders" },
    ] },
    { label: "Do", commands: [
      { id: "publish", label: "Publish the shop", run: () => publish() },
    ] },
  ]}
/>`,
  Demo: () => <CommandMenu groups={groups} onNavigate={stop} className="mx-auto max-w-72" />,
  props,
  rest: 'It also takes the props of a button, such as disabled.',
  examples: [
    {
      title: 'Your own button',
      text: 'Just an icon, for a tight bar.',
      code: '<CommandMenu groups={groups} aria-label="Search" className="w-10 justify-center px-0">\n  <SearchIcon />\n</CommandMenu>',
      Demo: () => <CommandMenu groups={groups} onNavigate={stop} aria-label="Search" className="mx-auto w-10 justify-center px-0 pointer-coarse:w-11"><Icon path="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5" /></CommandMenu>,
    },
    { title: 'Only actions', text: 'Say what is happening in your own words.', code: 'label="Quick actions"\npendingText="On it…"\ndoneText="All set"', Demo: () => <CommandMenu groups={groups.slice(1)} label="Quick actions" pendingText="On it…" doneText="All set" className="mx-auto max-w-72" /> },
  ],
}
