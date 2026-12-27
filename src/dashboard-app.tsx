// A whole dashboard, to show that the library is enough for one. Its pages live under /dashboard/.
import { useState, type ReactNode } from 'react'
import { AccountSwitch } from '@/components/ui/account-switch'
import { ActionButton } from '@/components/ui/action-button'
import { ActionMenu } from '@/components/ui/action-menu'
import { ActivityFeed, type Activity } from '@/components/ui/activity-feed'
import { AutosaveField } from '@/components/ui/autosave-field'
import { BarList } from '@/components/ui/bar-list'
import { BoardView, type BoardCard } from '@/components/ui/board-view'
import { CommandMenu } from '@/components/ui/command-menu'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { FilterBar, type Filter } from '@/components/ui/filter-bar'
import { FunnelSteps } from '@/components/ui/funnel-steps'
import { GoalMeter } from '@/components/ui/goal-meter'
import { HeatGrid } from '@/components/ui/heat-grid'
import { InboxBell, type Notice } from '@/components/ui/inbox-bell'
import { MetricCard } from '@/components/ui/metric-card'
import { PanelCard } from '@/components/ui/panel-card'
import { RangePicker, type PickedRange } from '@/components/ui/range-picker'
import { RingChart } from '@/components/ui/ring-chart'
import { SideNav, type NavSection } from '@/components/ui/side-nav'
import { SideSheet } from '@/components/ui/side-sheet'
import { toast, Toaster } from '@/components/ui/toaster'
import { TrendChart } from '@/components/ui/trend-chart'
import { UptimeBar, type UptimeDay } from '@/components/ui/uptime-bar'
import { WidgetGrid, type Widget, type WidgetLayout } from '@/components/ui/widget-grid'
import { cn } from '@/lib/utils'
import { request } from './fake-server'
import { before, channels, daysAgo, euros, iso, makeOrders, people, products, sales, showWhen, statuses, steps, sum, TODAY, visits, within, type Order, type Range, type Status } from './shop'
import { Avatar, buttonClass, Icon, ServerTabs, ThemeButton } from './ui'
import { navigate, useRoute } from './router'

const icons = {
  home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  orders: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  tasks: 'M4 4h4.500v16H4zM10 4h4.500v10H10zM16 4h4v13h-4z',
  status: 'M3 12h4l3-8 4 16 3-8h4',
  back: 'M19 12H5M11 6l-6 6 6 6',
  sent: 'M3 11l18-7-7 17-3-7z',
  refund: 'M9 14l-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3',
  open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  report: 'M12 4v12M7 11l5 5 5-5M4 20h16',
}
const pages: Record<string, string> = { home: 'Home', orders: 'Orders', tasks: 'Tasks', status: 'Status' }
const accounts = [{ id: 'north', name: 'North Coffee', plan: 'Team plan' }, { id: 'harbour', name: 'Harbour Coffee', plan: 'Free plan' }]

/** A request that answers with something. */
const get = <T,>(answer: () => T) => request().then(answer)

const marks: Record<Status, string> = { New: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', Packed: icons.orders, Sent: 'M20 6 9 17l-5-5', Refunded: icons.refund }
const StatusMark = ({ status }: { status: Status }) => (
  <span className={cn('inline-flex items-center gap-1.5 align-middle', status !== 'New' && 'text-muted-foreground')}>
    <Icon path={marks[status]} className="size-3.5" />
    {status}
  </span>
)

function Page({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3 pt-6 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {tools && <div className="flex flex-wrap items-center gap-2">{tools}</div>}
      </div>
      {children}
    </main>
  )
}

const LAYOUT = 'tilt-dashboard-layout'
function savedLayout(): WidgetLayout | undefined {
  try {
    return JSON.parse(localStorage.getItem(LAYOUT) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

const team = (orders: Order[]): Activity[] => {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
  return [
    { id: '1', who: 'Hana', text: `packed order #${orders[20]!.id}`, at: ago(6) },
    { id: '2', who: 'Bruno', text: 'archived the page Old prices', at: ago(48), undoable: true },
    { id: '3', who: 'Chiara', text: 'moved Spring menu to In progress', at: ago(130), undoable: true },
    { id: '4', who: 'Ada', text: 'invited Goran to the shop', at: ago(1500) },
    { id: '5', who: 'Farah', text: 'raised the goal for March', at: ago(1730) },
    { id: '6', who: 'Goran', text: 'uploaded 14 photos of the roastery', at: ago(4400) },
  ]
}

function Home({ orders, range, setRange }: { orders: Order[]; range: PickedRange; setRange: (range: PickedRange) => void }) {
  const [editing, setEditing] = useState(false)
  const picked = within(orders, range)
  const month: Range = { from: `${TODAY.slice(0, 7)}-01`, to: TODAY }
  const loadKey = `${range.from} ${range.to} ${range.previous?.from}`

  /** One number, step by step, next to that of the days before. */
  const metric = (id: string, title: string, count: (orders: Order[]) => number, formatValue?: (value: number) => string): Widget => ({
    id,
    title,
    content: (
      <MetricCard
        label={title}
        periods={[{ id: 'range', label: 'those dates' }]}
        loadKey={loadKey}
        formatValue={formatValue}
        compareText="vs. before"
        load={() => get(() => ({
          points: steps(range).map((step) => ({ label: step.label, value: count(within(picked, step)) })),
          previous: count(within(orders, before(range))),
        }))}
      />
    ),
  })

  const widgets: Widget[] = [
    metric('sales', 'Sales', sales, euros),
    metric('orders', 'Orders', (list) => list.length),
    metric('visits', 'Visits', visits),
    metric('items', 'Things sold', (list) => sum(list, (order) => sum(order.lines, (line) => line.count))),
    {
      id: 'trend',
      title: 'Sales by channel',
      span: 3,
      content: (
        <TrendChart
          label="Sales by channel"
          className="h-full min-h-80"
          loadKey={loadKey}
          formatValue={euros}
          load={() => get(() => ({
            labels: steps(range).map((step) => step.label),
            series: channels.map((channel) => ({ id: channel, label: channel, values: steps(range).map((step) => sales(within(picked, step).filter((order) => order.channel === channel))) })),
            previous: range.previous && steps(range.previous).map((step) => sales(within(orders, step))),
          }))}
        />
      ),
    },
    {
      id: 'kinds',
      title: 'What sells',
      content: (
        <PanelCard title="What sells">
          <RingChart
            label="Sales"
            className="mx-auto"
            loadKey={loadKey}
            formatValue={euros}
            load={() => get(() => ['Coffee', 'Brewing', 'Cups', 'Extras'].map((kind) => ({
              id: kind,
              label: kind,
              value: sum(picked.filter((order) => order.status !== 'Refunded'), (order) => sum(order.lines.filter((line) => line.product.kind === kind), (line) => line.product.price * line.count)),
            })))}
          />
        </PanelCard>
      ),
    },
    {
      id: 'products',
      title: 'Best sellers',
      span: 2,
      content: (
        <BarList
          label="Best sellers"
          loadKey={loadKey}
          load={() => get(() => products.map(({ name }) => ({ id: name, label: name, value: sum(picked, (order) => sum(order.lines.filter((line) => line.product.name === name), (line) => line.count)) })))}
        />
      ),
    },
    {
      id: 'funnel',
      title: 'From visit to order',
      span: 2,
      content: (
        <FunnelSteps
          label="From visit to order"
          loadKey={loadKey}
          load={() => get(() => [['Visit', visits(picked)], ['Product', visits(picked) * 0.41], ['Cart', picked.length * 2.3], ['Paid', picked.length]].map(([label, value]) => ({ id: `${label}`, label: `${label}`, value: Math.round(Number(value)) })))}
        />
      ),
    },
    {
      id: 'goal',
      title: 'Goal for March',
      content: <GoalMeter label="Goal for March" value={sales(within(orders, month))} defaultTarget={15_000} elapsed={Number(TODAY.slice(8)) / 31} formatValue={euros} onTargetChange={request} />,
    },
    {
      id: 'days',
      title: 'Orders by day',
      span: 2,
      content: <HeatGrid label="Orders by day" load={() => get(() => Array.from({ length: 182 }, (_, i) => ({ date: daysAgo(i), value: within(orders, { from: daysAgo(i), to: daysAgo(i) }).length })))} />,
    },
    { id: 'team', title: 'Team', content: <ActivityFeed label="Team" className="h-72" load={() => get(() => ({ entries: team(orders) }))} onUndo={request} /> },
  ]

  return (
    <Page
      title="Home"
      tools={
        <>
          <RangePicker label="Dates" defaultValue={range} today={TODAY} min={daysAgo(199)} max={TODAY} compare={range.previous ? 'on' : 'off'} onChange={setRange} />
          <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} className={cn(buttonClass, 'rounded-full')}>{editing ? 'Done' : 'Arrange'}</button>
        </>
      }
    >
      <WidgetGrid
        label="Home"
        widgets={widgets}
        editing={editing}
        defaultLayout={savedLayout()}
        onChange={async (layout, signal) => {
          await request()
          if (signal.aborted) return
          try {
            localStorage.setItem(LAYOUT, JSON.stringify(layout))
          } catch {
            // Storage can be blocked; the layout still lasts for this visit.
          }
        }}
      />
    </Page>
  )
}

type SetStatus = (ids: string[], status: Status) => void

function refund(order: Order, setStatus: SetStatus) {
  setStatus([order.id], 'Refunded')
  toast.undo(`Order #${order.id} refunded`, { description: `${euros(order.total)} back to ${order.who}`, onUndo: () => setStatus([order.id], order.status), onCommit: request })
}

const Photo = ({ src, className }: { src: string; className: string }) => <img src={src} alt="" loading="lazy" className={cn('shrink-0 rounded-lg bg-muted object-cover', className)} />

const columns: DataTableColumn<Order>[] = [
  { id: 'who', header: 'Customer', sortable: true, cell: (order) => <>{order.who} <span className="font-normal text-muted-foreground max-sm:hidden">#{order.id}</span></> },
  {
    id: 'items',
    header: 'Items',
    hideBelow: 'xl',
    cell: ({ lines }) => (
      <span className="flex min-w-0 items-center gap-2.5 text-muted-foreground">
        <Photo src={lines[0]!.product.photo} className="size-7" />
        <span className="truncate">{lines[0]!.product.name}{lines.length > 1 && ` +${lines.length - 1}`}</span>
      </span>
    ),
  },
  { id: 'day', header: 'Placed', width: '8.5rem', hideBelow: 'lg', sortable: true, cell: (order) => <span className="text-muted-foreground tabular-nums">{showWhen(order)}</span> },
  { id: 'city', header: 'City', width: '8rem', hideBelow: '2xl', cell: (order) => <span className="text-muted-foreground">{order.city}</span> },
  { id: 'status', header: 'Status', width: '8rem', hideBelow: 'sm', cell: (order) => <StatusMark status={order.status} /> },
  { id: 'total', header: 'Total', width: '6rem', align: 'end', sortable: true, cell: (order) => euros(order.total) },
]

const options = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

function Orders({ orders, setStatus, opened }: { orders: Order[]; setStatus: SetStatus; opened?: string }) {
  const [filters, setFilters] = useState<Filter[]>([{ field: 'status', values: ['New', 'Packed'] }])
  const order = orders.find((one) => one.id === opened)
  // The sheet still shows it while it slides away.
  const [last, setLast] = useState(order)
  if (order && order !== last) setLast(order)

  return (
    <Page title="Orders">
      <FilterBar
        label="Filter the orders"
        className="mb-4"
        value={filters}
        onChange={setFilters}
        fields={[
          { id: 'status', label: 'Status', multiple: true, options: options(statuses) },
          { id: 'channel', label: 'Came from', multiple: true, options: options(channels) },
          { id: 'who', label: 'Customer', multiple: true, options: () => get(() => options(people)) },
        ]}
      />
      <DataTable
        label="Orders"
        columns={columns}
        rowKey={(row) => row.id}
        query={filters}
        // Something in the list changed.
        refresh={orders.map((row) => row.status[0]).join('')}
        load={({ page, pageSize, sort, query }) => get(() => {
          const found = orders.filter((row) => query.every(({ field, values }) => values.includes(row[field as 'status' | 'channel' | 'who'])))
          if (sort) {
            const by = sort.column as 'who' | 'day' | 'total'
            found.sort((a, b) => (a[by] < b[by] ? -1 : a[by] > b[by] ? 1 : 0) * (sort.descending ? -1 : 1))
          }
          return { rows: found.slice((page - 1) * pageSize, page * pageSize), total: found.length }
        })}
        actions={[{ id: 'Packed', label: 'Packed', icon: <Icon path={icons.orders} /> }, { id: 'Sent', label: 'Sent', icon: <Icon path={icons.sent} /> }]}
        onAction={(ids, action) => get(() => setStatus(ids, action as Status))}
        onOpen={(row) => (navigate(`/dashboard/orders/${row.id}`))}
        rowActions={(row) => (
          <ActionMenu
            label={`Actions for #${row.id}`}
            items={[
              { id: 'open', label: 'Open', icon: <Icon path={icons.open} />, onSelect: () => void (navigate(`/dashboard/orders/${row.id}`)) },
              { id: 'sent', label: 'Mark as sent', icon: <Icon path={icons.sent} />, disabled: row.status === 'Sent' || row.status === 'Refunded', onSelect: () => get(() => setStatus([row.id], 'Sent')) },
              'separator',
              { id: 'refund', label: 'Refund', icon: <Icon path={icons.refund} />, disabled: row.status === 'Refunded', onSelect: () => refund(row, setStatus) },
            ]}
          />
        )}
        empty="No order is all of that."
      />

      <SideSheet
        open={!!order}
        onOpenChange={(open) => !open && (navigate('/dashboard/orders'))}
        title={`Order #${last?.id}`}
        description={last && `${last.who} · ${showWhen(last)}`}
        load={() => get(() => last!)}
        footer={
          last && (
            <div className="flex justify-end gap-2">
              <button type="button" disabled={last.status === 'Refunded'} onClick={() => refund(last, setStatus)} className={cn(buttonClass, 'disabled:pointer-events-none disabled:opacity-50')}>Refund</button>
              <ActionButton key={last.id} disabled={last.status === 'Sent' || last.status === 'Refunded'} action={request} onSuccess={() => setStatus([last.id], 'Sent')} pendingText="Sending" successText="Sent">Mark as sent</ActionButton>
            </div>
          )
        }
      >
        {() => last && (
          <div className="space-y-6 text-sm">
            <StatusMark status={last.status} />
            <ul className="divide-y">
              {last.lines.map(({ product, count }) => (
                <li key={product.name} className="flex items-center gap-3 py-2.5">
                  <Photo src={product.photo} className="size-11" />
                  <span className="mr-auto">{product.name}{count > 1 && <span className="text-muted-foreground"> × {count}</span>}</span>
                  <span className="tabular-nums">{euros(product.price * count)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-4 py-2.5 font-medium">
                <span>Total</span>
                <span className="tabular-nums">{euros(last.total)}</span>
              </li>
            </ul>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              {[['Ship to', last.city], ['Paid with', last.payment], ['Came from', last.channel]].map(([term, value]) => (
                <div key={term} className="contents">
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <AutosaveField key={last.id} label="Note for the team" placeholder="Leave it with the neighbour" onSave={request} />
          </div>
        )}
      </SideSheet>
    </Page>
  )
}

const by = (who: string, tag: string, when: string) => (
  <span className="flex items-center gap-2">
    <Avatar name={who} />
    <span className="rounded-full bg-foreground/8 px-2 py-0.5 text-foreground">{tag}</span>
    <span className="ml-auto">{when}</span>
  </span>
)
const tasks: BoardCard[] = [
  { id: 'labels', column: 'todo', title: 'New labels for the Decaf', description: 'The old ones peel off in the fridge.', meta: by('Ada Moreno', 'Packaging', 'Mar 18') },
  { id: 'filters', column: 'todo', title: 'Reorder paper filters', description: '40 packs left, about two weeks.', meta: by('Bruno Salas', 'Stock', 'Mar 12') },
  { id: 'market', column: 'todo', title: 'Book a stall at the Bolhão market', meta: by('Goran Ilić', 'Events', 'Mar 22') },
  { id: 'wholesale', column: 'todo', title: 'Quote for the hotel in Foz', description: '12 kg a month, House blend.', meta: by('Farah Nassar', 'Wholesale', 'Mar 16') },
  { id: 'menu', column: 'doing', title: 'Spring menu', description: 'Two cold drinks and one with cardamom.', meta: by('Chiara Greco', 'Café', 'Mar 14') },
  { id: 'photos', column: 'doing', title: 'Product photos for the new mugs', meta: by('Goran Ilić', 'Website', 'Mar 11') },
  { id: 'prices', column: 'done', title: 'Update prices for 2027', meta: by('Farah Nassar', 'Website', 'Mar 2') },
  { id: 'kenya', column: 'done', title: 'Cupping: new Kenya lot', description: 'Scored 87. Ordered 4 bags.', meta: by('Hana Sato', 'Roasting', 'Mar 5') },
]

function Tasks({ cards, setCards }: { cards: BoardCard[]; setCards: (change: (old: BoardCard[]) => BoardCard[]) => void }) {
  return (
    <Page title="Tasks">
      <BoardView
        label="Tasks"
        columns={[{ id: 'todo', title: 'To do', color: '#7c7c82' }, { id: 'doing', title: 'In progress', color: '#6a4ce2', limit: 3 }, { id: 'done', title: 'Done', color: '#00b894' }]}
        defaultCards={cards}
        onMove={({ id, to, index }) => get(() => setCards((old) => {
          const rest = old.filter((card) => card.id !== id)
          const column = rest.filter((card) => card.column === to)
          column.splice(index, 0, { ...old.find((card) => card.id === id)!, column: to })
          return [...rest.filter((card) => card.column !== to), ...column]
        }))}
      />
    </Page>
  )
}

const services: { name: string; bad: Record<number, Omit<UptimeDay, 'date'>> }[] = [
  { name: 'Shop', bad: { 23: { state: 'down', uptime: 0.913, note: 'A power cut in Porto' } } },
  { name: 'Payments', bad: { 6: { state: 'degraded', uptime: 0.991, note: 'Slow cards' }, 7: { state: 'degraded', uptime: 0.984, note: 'Slow cards' } } },
  { name: 'Emails', bad: { 41: { state: 'unknown', note: 'We were not looking' } } },
]

const Status = () => (
  <Page title="Status">
    <div className="grid gap-4 lg:grid-cols-2">
      {services.map(({ name, bad }) => (
        <UptimeBar key={name} label={name} load={() => get(() => ({ now: 'ok' as const, days: Array.from({ length: 60 }, (_, ago) => ({ date: iso(Date.parse(daysAgo(ago))), ...(bad[ago] ?? { state: 'ok' as const, uptime: 1 }) })) }))} />
      ))}
    </div>
  </Page>
)

export function DashboardApp() {
  const [, wanted = 'home', opened] = useRoute()
  const page = Object.hasOwn(pages, wanted) ? wanted : 'home'
  const [shop, setShop] = useState('north')
  const [orders, setOrders] = useState(() => makeOrders('north'))
  const [cards, setCards] = useState(tasks)
  const [range, setRange] = useState<PickedRange>({ from: daysAgo(29), to: TODAY })
  const setStatus: SetStatus = (ids, status) => setOrders((old) => old.map((order) => (ids.includes(order.id) ? { ...order, status } : order)))

  const fresh = orders.filter((order) => order.status === 'New')
  const item = (id: string, badge?: number) => ({ id, label: pages[id]!, href: `/dashboard/${id}`, icon: <Icon path={icons[id as 'home']} />, badge })
  const sections: NavSection[] = [{ items: [item('home'), item('orders', fresh.length), item('tasks')] }, { label: 'System', items: [item('status')] }]
  const [newest, second] = orders
  const notices: Notice[] = [
    { id: 'a', title: `${newest!.who} ordered for ${euros(newest!.total)}`, text: newest!.lines.map((line) => line.product.name).join(', '), time: newest!.time, icon: <Icon path={icons.orders} />, href: `/dashboard/orders/${newest!.id}` },
    { id: 'b', title: `${second!.who} ordered for ${euros(second!.total)}`, text: second!.lines.map((line) => line.product.name).join(', '), time: second!.time, icon: <Icon path={icons.orders} />, href: `/dashboard/orders/${second!.id}` },
    { id: 'c', title: 'Payments were slow', text: 'All good again.', time: '4 Mar', icon: <Icon path={icons.status} />, href: '/dashboard/status', read: true },
  ]

  return (
    <div className="flex h-dvh flex-col">
      {/* About the demo, not the shop, so it sits outside the app. The thumbnails leave it out. */}
      {!new URLSearchParams(location.search).has('preview') && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-panel px-4 py-1.5 text-sm text-muted-foreground">
          <a href="/examples" className="flex h-9 items-center gap-2 rounded-lg font-medium transition-colors hover:text-foreground pointer-coarse:h-11">
            <Icon path={icons.back} />
            Tilt UI
          </a>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="max-sm:hidden">Demo server</span>
            <ServerTabs />
          </span>
        </div>
      )}
      <div className="min-h-0 flex-1">
      <SideNav
        sections={sections}
        current={page}
        storageKey="tilt-dashboard-nav"
        className="md:p-2"
        header={(rail) => (
          <AccountSwitch
            compact={rail}
            accounts={accounts}
            defaultValue={shop}
            onSwitch={async (id, signal) => {
              await request()
              if (signal.aborted) return
              setShop(id)
              setOrders(makeOrders(id))
            }}
          />
        )}
        footer={(rail) => (
          <div className={cn('flex items-center gap-2.5 py-1 text-sm', !rail && 'px-2')}>
            <Avatar name="Ada Moreno" className="size-8 text-xs" />
            <span className={cn('min-w-0 leading-4', rail && 'sr-only')}>
              <span className="block truncate font-medium">Ada Moreno</span>
              <span className="block truncate text-xs text-muted-foreground">Owner</span>
            </span>
          </div>
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-end gap-1 px-4 pt-3 sm:px-6">
          <CommandMenu
            className="mr-auto min-w-0 max-w-xs flex-1"
            groups={[
              { label: 'Go to', commands: Object.entries(pages).map(([id, label]) => ({ id, label, href: `/dashboard/${id}`, icon: <Icon path={icons[id as 'home']} /> })) },
              { label: 'Do', commands: [{ id: 'report', label: 'Send me the report for February', keywords: 'export email', icon: <Icon path={icons.report} />, run: request }] },
              { label: 'New orders', commands: fresh.slice(0, 8).map((order) => ({ id: order.id, label: `${order.who} #${order.id}`, hint: euros(order.total), href: `/dashboard/orders/${order.id}`, icon: <Icon path={icons.orders} /> })) },
            ]}
          />
          <InboxBell key={shop} unread={2} load={() => get(() => notices)} onRead={request} />
          <ThemeButton />
        </div>
        {page === 'home' && <Home key={shop} orders={orders} range={range} setRange={setRange} />}
        {page === 'orders' && <Orders key={shop} orders={orders} setStatus={setStatus} opened={opened} />}
        {page === 'tasks' && <Tasks cards={cards} setCards={setCards} />}
        {page === 'status' && <Status />}
      </SideNav>
      </div>
      <Toaster />
    </div>
  )
}
