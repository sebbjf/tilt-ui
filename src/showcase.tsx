// The top of the landing: whole apps made of the components, each on its own artwork, with one piece in front to use.
import { useState } from 'react'
import { StatusPill, type StatusOption } from '@/components/ui/status-pill'
import { UndoList } from '@/components/ui/undo-list'
import { catalog } from './catalog'
import { request } from './fake-server'
import { art, Icon, Tabs } from './ui'

// The piece in front belongs to the app behind it: its sales goal, its orders, its tasks.
const orders = [
  { id: '3367', title: 'Noor Haddad', description: 'Paper filters · €6' },
  { id: '3366', title: 'Ana Kovač', description: 'Kenya, light roast · €28' },
  { id: '3365', title: 'Carmen Vidal', description: 'Dripper + 2 · €59' },
]
const stages: StatusOption[] = [
  { id: 'todo', label: 'To do', progress: 0 },
  { id: 'doing', label: 'In progress', progress: 0.5, color: '#8b5cf6' },
  { id: 'done', label: 'Done', progress: 1, color: '#00a35c' },
]
const tasks = [['Spring menu', 'doing'], ['New labels for the Decaf', 'todo'], ['Update prices for 2027', 'done']] as const

function ToSend() {
  return <UndoList label="Orders to send" defaultItems={orders} actionText="Send" removedText={(items) => `${items.length} sent`} emptyText="All sent" onCommit={request} />
}

function TaskList() {
  return (
    <ul className="divide-y rounded-2xl border bg-card text-sm">
      {tasks.map(([title, status]) => (
        <li key={title} className="flex items-center justify-between gap-3 px-3 py-2">
          <span className="min-w-0 truncate font-medium">{title}</span>
          <StatusPill label={title} options={stages} defaultValue={status} onChange={request} />
        </li>
      ))}
    </ul>
  )
}

// Orders goes first: it is the one that shows undo.
const scenes = {
  Orders: { href: '/dashboard/orders', piece: 'undo-list', Piece: ToSend, art: art('#8b4dff', '#ff3ea5', '#c026d3') },
  Dashboard: { href: '/dashboard', piece: 'goal-meter', Piece: catalog['goal-meter']!.Demo, art: art('#2563ff', '#22b8ff', '#7c5cff') },
  Tasks: { href: '/dashboard/tasks', piece: 'status-pill', Piece: TaskList, art: art('#10d68a', '#1677ff', '#0e9f9a') },
}
type Scene = keyof typeof scenes

export function Showcase() {
  const [scene, setScene] = useState<Scene>('Orders')
  const { href, piece, Piece, art: background } = scenes[scene]
  const { title } = catalog[piece]!

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <Tabs label="App" options={Object.keys(scenes)} value={scene} onChange={(value) => setScene(value as Scene)} />
      <div className="@container relative w-full text-left">
        <div style={{ background }} className="overflow-hidden rounded-[2rem] px-4 pt-4 @3xl:px-14 @3xl:pt-14">
          {/* The real app, at its own size and scaled down. A phone gets its narrow layout. */}
          <a href={href} aria-label={`Open the ${scene.toLowerCase()} app`} className="swap @container block aspect-[390/600] overflow-hidden rounded-t-2xl bg-background shadow-[0_0_0_6px_rgb(255_255_255/0.08),0_24px_48px_rgb(0_0_0/0.2)] @xl:aspect-[1280/800]" key={scene}>
            {/* The query is there because a browser will not open a page inside itself. */}
            <iframe
              src={`${href}?preview`}
              title={`${scene} app`}
              inert
              aria-hidden="true"
              tabIndex={-1}
              className="pointer-events-none h-[600px] w-[390px] origin-top-left border-0 [scale:tan(atan2(100cqw,390px))] @xl:h-[800px] @xl:w-[1280px] @xl:[scale:tan(atan2(100cqw,1280px))]"
            />
          </a>
        </div>
        {/* In front of the app and past its edge. Under it on small screens, where there is no room to overlap. */}
        <div className="shadow-float rounded-2xl bg-popover p-3 @max-3xl:mt-3 @3xl:absolute @3xl:-right-4 @3xl:-bottom-8 @3xl:w-80">
          <div className="@container"><Piece key={piece} /></div>
          <a href={`/${piece}`} className="group mt-2 flex items-center justify-between gap-3 px-1 text-sm font-medium">
            {title}
            <Icon path="m9 6 6 6-6 6" className="size-3.5 text-muted-foreground transition-[translate] duration-200 ease-out group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </div>
  )
}
