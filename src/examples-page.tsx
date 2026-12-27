// Whole screens made of the components. The previews are the real thing, small and not to be touched.
import { catalog } from './catalog'
import { Stage } from './stage'
import { Icon } from './ui'

const examples = [
  { href: '/dashboard', title: 'Dashboard', text: 'A shop on one screen. Change the dates and every chart follows. Arrange it your way.', uses: ['side-nav', 'widget-grid', 'range-picker', 'metric-card', 'trend-chart', 'ring-chart', 'bar-list', 'funnel-steps', 'goal-meter', 'heat-grid', 'activity-feed'] },
  { href: '/dashboard/orders', title: 'Orders', text: 'Filter, sort, open one and send it. A refund can be undone.', uses: ['data-table', 'filter-bar', 'side-sheet', 'action-menu', 'toaster'] },
  { href: '/dashboard/tasks', title: 'Task board', text: 'Drag the cards. In progress takes only three.', uses: ['board-view', 'command-menu', 'inbox-bell', 'account-switch'] },
]

export function ExamplesPage() {
  return (
    <div className="pt-10 sm:pt-14">
      <div className="mb-10 text-center">
        <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">Examples</h1>
        <p className="mt-4 text-pretty text-muted-foreground">Whole screens, built from these components. Open one and use it.</p>
      </div>
      <ul className="grid gap-3 @2xl:grid-cols-2">
        {examples.map(({ href, title, text, uses }) => (
          <li key={href} className="flex flex-col rounded-3xl bg-panel p-2 @2xl:first:col-span-2">
            <a href={href} className="group block rounded-2xl">
              <div className="@container relative aspect-[1280/800] overflow-hidden rounded-2xl border bg-background">
                {/* The query is there because a browser will not open a page inside itself. */}
                <iframe
                  src={`${href}?preview`}
                  title={title}
                  loading="lazy"
                  inert
                  aria-hidden="true"
                  tabIndex={-1}
                  style={{ scale: 'tan(atan2(100cqw, 1280px))' }}
                  className="pointer-events-none absolute top-0 left-0 h-[800px] w-[1280px] origin-top-left border-0"
                />
              </div>
              <span className="flex items-center justify-between gap-4 px-3 pt-4">
                <span className="text-lg font-medium tracking-tight">{title}</span>
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors group-hover:text-foreground">
                  Open
                  <Icon path="m9 6 6 6-6 6" className="size-3.5 transition-[translate] duration-200 ease-out group-hover:translate-x-0.5" />
                </span>
              </span>
              <span className="block px-3 pt-1 text-sm text-pretty text-muted-foreground">{text}</span>
            </a>
            <ul aria-label={`Components in ${title}`} className="flex flex-wrap gap-1.5 px-3 pt-4 pb-3">
              {uses.map((name) => (
                <li key={name}>
                  <a href={`/${name}`} className="flex h-7 items-center gap-1.5 rounded-full bg-secondary px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground pointer-coarse:h-11 pointer-coarse:px-3.5">
                    <Icon path={catalog[name]!.icon} className="size-3" />
                    {catalog[name]!.title}
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <section aria-labelledby="release" className="pt-24 pb-10">
        <div className="mb-10 text-center">
          <h2 id="release" className="text-3xl font-semibold tracking-[-0.035em]">Release tool</h2>
          <p className="mt-3 text-pretty text-muted-foreground">Set its server to Fails, then publish. Change its accent and corners below it.</p>
        </div>
        <Stage />
      </section>
    </div>
  )
}
