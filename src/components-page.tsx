// Every component at work on one page, filtered by group.
import { useState } from 'react'
import { grouped, names } from './catalog'
import { Live } from './live'
import { ServerTabs, Tabs } from './ui'

/** These need the whole row. */
const wide = ['board-view', 'data-table', 'photo-tunnel', 'side-nav', 'widget-grid']

export function ComponentsPage() {
  const [filter, setFilter] = useState('All')
  const shown = grouped.find((group) => group.title === filter)?.names ?? names

  return (
    <div className="pt-10 sm:pt-14">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">Components</h1>
        <p className="mt-4 text-pretty text-muted-foreground">All {names.length}, live. Set the server to Fails and try them.</p>
      </div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
          <Tabs label="Group" options={['All', ...grouped.map((group) => group.title)]} value={filter} onChange={setFilter} />
        </div>
        <ServerTabs />
      </div>
      <ul className="grid gap-3 @3xl:grid-cols-2">
        {shown.map((name) => (
          <li key={name} className={wide.includes(name) ? 'flex min-w-0 flex-col @3xl:col-span-2' : 'flex min-w-0 flex-col'}>
            <Live name={name} lazy className="flex-1" />
          </li>
        ))}
      </ul>
    </div>
  )
}
