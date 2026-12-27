import { type ComponentProps, useRef, useState } from 'react'
import { ActionMenu, type ActionMenuItem, type ActionMenuProps } from '@/components/ui/action-menu'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const icons = {
  open: <Icon path="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  copy: <Icon path="M8 8h12v12H8zM16 8V4H4v12h4" />,
  archive: <Icon path="M3 4h18v4H3zM5 8v12h14V8M10 12h4" />,
  trash: <Icon path="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13" />,
}

function Projects() {
  const [projects, setProjects] = useState(['Lisbon guide', 'Checkout', 'Autumn menu'])
  const [said, setSaid] = useState('')
  return (
    <div className="min-h-64">
      <ul className="divide-y rounded-3xl bg-card px-2 text-sm shadow-md ring-1 shadow-black/5 ring-border">
        {projects.map((name) => (
          <li key={name} className="flex min-h-14 items-center justify-between gap-3 pr-1 pl-3">
            <span className="truncate font-medium">{name}</span>
            <ActionMenu
              label={`Actions for ${name}`}
              items={[
                { id: 'open', label: 'Open', icon: icons.open, shortcut: '↵', onSelect: () => setSaid(`${name} would open here.`) },
                { id: 'copy', label: 'Duplicate', icon: icons.copy, shortcut: '⌘D', onSelect: async () => {
                  await request()
                  setSaid(`${name} has a copy.`)
                } },
                { id: 'archive', label: 'Archive', icon: icons.archive, onSelect: async () => {
                  await request()
                  setSaid(`${name} is in the archive.`)
                } },
                'separator',
                { id: 'delete', label: 'Delete', icon: icons.trash, destructive: true, onSelect: async () => {
                  await request()
                  // After the tick, so the row does not leave under it.
                  setTimeout(() => setProjects((old) => old.filter((one) => one !== name)), 700)
                  setSaid(`${name} is gone.`)
                } },
              ]}
            />
          </li>
        ))}
        {!projects.length && <li className="py-6 text-center text-muted-foreground">No projects left. <button type="button" onClick={() => setProjects(['Lisbon guide', 'Checkout', 'Autumn menu'])} className="font-medium text-foreground underline underline-offset-4 pointer-coarse:py-3">Bring them back</button></li>}
      </ul>
      <p role="status" className="mt-4 h-5 text-center text-sm text-muted-foreground">{said}</p>
    </div>
  )
}

/** Refused the first time, so there is something to retry. */
function Refused() {
  const tries = useRef(0)
  const items: ActionMenuItem[] = [
    { id: 'send', label: 'Send the report', onSelect: async () => {
      await request()
      if (tries.current++ === 0) throw new Error('The mail server is busy.')
    } },
    { id: 'print', label: 'Print', onSelect: () => {} },
  ]
  return <div className="flex min-h-36 justify-center"><ActionMenu label="Actions for the report" items={items} /></div>
}

const props: Props<ActionMenuProps, ComponentProps<'button'>> = {
  label: { type: 'string', required: true, text: 'What the actions are for. Names the button and its menu.' },
  items: { type: '(item | "separator")[]', required: true, text: 'Each one has an id, a label and onSelect, and may have an icon, a shortcut, destructive and disabled. The shortcut is only text: listening for the keys is up to you.' },
  confirmText: { type: 'string', default: '"Press again to confirm"', text: 'Under a destructive item after the first press. Going to another row takes it back.' },
  pendingText: { type: 'string', default: '"Working"', text: 'For screen readers, while an item runs.' },
  doneText: { type: 'string', default: '"Done"', text: 'For screen readers, when it is done.' },
  errorText: { type: 'string', default: '"That didn’t work. Press to try again."', text: 'Under the item that failed. It is never repeated on its own.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Action menu',
  icon: 'M5 11v2M12 11v2M19 11v2M3 4h18v16H3z',
  text: 'The three dots at the end of a row. What takes time shows it in the menu, and what can’t be undone asks once more.',
  waits: 'Spins in its own row',
  fails: 'Says so, offers a retry',
  keys: [['↑ ↓', 'Moves through it'], ['A to Z', 'Jumps to what starts with it'], ['Esc', 'Closes it, the work goes on']],
  code: `<ActionMenu
  label="Actions for Checkout"
  items={[
    { id: "open", label: "Open", shortcut: "↵", onSelect: () => open(id) },
    { id: "copy", label: "Duplicate", onSelect: () => duplicate(id) },
    "separator",
    { id: "delete", label: "Delete", destructive: true, onSelect: () => remove(id) },
  ]}
/>`,
  Demo: Projects,
  props,
  rest: 'It also takes the props of a button, such as disabled. They go on the three dots.',
  examples: [
    { title: 'When it fails', text: 'The first send is refused. The menu stays, and the same row is the retry. Close it halfway and the dots keep you posted.', code: 'onSelect: () => sendReport(id)', Demo: Refused },
    {
      title: 'Not right now',
      text: 'A disabled item can still be reached, so people know that it exists.',
      code: '{ id: "merge", label: "Merge", disabled: true, onSelect: merge }',
      Demo: () => <div className="flex min-h-36 justify-center"><ActionMenu label="Actions for the branch" items={[{ id: 'rename', label: 'Rename', onSelect: request }, { id: 'merge', label: 'Merge', disabled: true, onSelect: request }]} /></div>,
    },
  ],
}
