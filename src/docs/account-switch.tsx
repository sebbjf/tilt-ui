import type { ComponentProps } from 'react'
import { AccountSwitch, type AccountSwitchProps } from '@/components/ui/account-switch'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const accounts = [
  { id: 'north', name: 'North Coffee', plan: 'Team plan' },
  { id: 'harbour', name: 'Harbour Books', plan: 'Free plan' },
  { id: 'ada', name: 'Ada Moreno', plan: 'Personal' },
]
const action = 'flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent pointer-coarse:h-11'

const props: Props<AccountSwitchProps, ComponentProps<'button'>> = {
  accounts: { type: '{ id, name, plan?, color? }[]', required: true, text: 'The workspaces. The initials come from the name, and each tile gets a colour if it has none.' },
  defaultValue: { type: 'string', required: true, text: 'The id of the open one at the start. Change the key to load another.' },
  onSwitch: { type: '(id, signal) => unknown', required: true, text: 'Switches. If it rejects it is tried once more, and then the last one is back.' },
  compact: { type: 'boolean', default: 'false', text: 'Shows the tile alone, 44px wide. If switching fails the words come out beside it.' },
  children: { type: 'ReactNode | (close) => ReactNode', text: 'More to do, under the workspaces: links or buttons of yours. A function gets one that closes the panel.' },
  label: { type: 'string', default: '"Workspace"', text: 'What is picked. Names the button and the panel.' },
  pendingText: { type: 'string', default: '"Switching…"', text: 'In place of the plan while it switches.' },
  errorText: { type: 'string', default: '"Couldn’t switch"', text: 'In place of the plan for 3 seconds, when it had to go back.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Account switch',
  icon: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9 10l3-3 3 3M9 14l3 3 3-3',
  text: 'Says which workspace is open and takes you to another. The new one shows at once, and the old one is back if that fails.',
  waits: 'Changes first, then says so',
  fails: 'Retries, then goes back',
  undone: 'Pick the last one again',
  keys: [['Enter', 'Opens the panel'], ['↑ ↓', 'Moves through it'], ['Esc', 'Closes it']],
  code: `<AccountSwitch
  defaultValue="north"
  accounts={[
    { id: "north", name: "North Coffee", plan: "Team plan" },
    { id: "harbour", name: "Harbour Books", plan: "Free plan" },
  ]}
  onSwitch={(id, signal) => openWorkspace(id, { signal })}
>
  <a href="/new">New workspace</a>
</AccountSwitch>`,
  Demo: () => (
    <div className="mx-auto max-w-64 rounded-3xl bg-card p-2.5 shadow-md ring-1 shadow-black/5 ring-border">
      <AccountSwitch accounts={accounts} defaultValue="north" onSwitch={request}>
        {(close) => <button type="button" onClick={close} className={action}><Icon path="M12 5v14M5 12h14" />New workspace</button>}
      </AccountSwitch>
    </div>
  ),
  props,
  rest: 'It also takes the props of a button, such as disabled.',
  examples: [
    { title: 'Just the tile', text: 'For a nav folded into a rail. The name is still there for screen readers.', code: 'compact', Demo: () => <div className="mx-auto w-fit rounded-2xl bg-card p-2 shadow-md ring-1 shadow-black/5 ring-border"><AccountSwitch compact accounts={accounts} defaultValue="harbour" onSwitch={request} /></div> },
    {
      title: 'Not only workspaces',
      text: 'Shops, projects or people. Pick the colours yourself if they have some.',
      code: 'label="Shop"\naccounts={[\n  { id: "lisbon", name: "Lisbon", plan: "Open until 19:00", color: "#6a4ce2" },\n  { id: "porto", name: "Porto", plan: "Closed today", color: "#7c7c82" },\n]}',
      Demo: () => (
        <div className="mx-auto max-w-64 rounded-3xl bg-card p-2.5 shadow-md ring-1 shadow-black/5 ring-border">
          <AccountSwitch label="Shop" accounts={[{ id: 'lisbon', name: 'Lisbon', plan: 'Open until 19:00', color: '#6a4ce2' }, { id: 'porto', name: 'Porto', plan: 'Closed today', color: '#7c7c82' }]} defaultValue="lisbon" onSwitch={request} />
        </div>
      ),
    },
  ],
}
