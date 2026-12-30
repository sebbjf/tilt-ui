// A pretend release tool built from the components. Every view stays mounted, so nothing is lost when moving around.
import { useState, type ReactNode } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { AutosaveField } from '@/components/ui/autosave-field'
import { AvailabilityInput } from '@/components/ui/availability-input'
import { CodeInput } from '@/components/ui/code-input'
import { HoldButton } from '@/components/ui/hold-button'
import { InlineEdit } from '@/components/ui/inline-edit'
import { MultiSelect } from '@/components/ui/multi-select'
import { OptimisticSwitch } from '@/components/ui/optimistic-switch'
import { toast, Toaster } from '@/components/ui/toaster'
import { UndoList } from '@/components/ui/undo-list'
import { catalog } from './catalog'
import { FilesDemo, searchPeople } from './demos'
import { checkCode, request } from './fake-server'
import { ShopPreview } from './shop-preview'
import { Avatar, buttonClass, Icon } from './ui'

const views = {
  releases: { label: 'Releases', icon: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', uses: ['inline-edit', 'action-button', 'autosave-field', 'multi-select', 'file-queue', 'toaster'] },
  inbox: { label: 'Inbox', icon: 'M4 13h5l1 3h4l1-3h5M4 13l3-8h10l3 8v6H4z', uses: ['undo-list'] },
  settings: { label: 'Settings', icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', uses: ['availability-input', 'optimistic-switch', 'code-input', 'hold-button'] },
}
type View = keyof typeof views

const past = [
  { version: '2.3.1', title: 'Fix the invoice totals', date: 'Dec 18', author: 'Bruno Salas', commit: '9f2c41a', notes: ['Totals round per line, not per invoice.', 'Old invoices are left as they were sent.'], reviewers: ['Ada Moreno'] },
  { version: '2.3', title: 'Bookings in the inbox', date: 'Dec 4', author: 'Hana Sato', commit: '41be07d', notes: ['Trips and reservations show up next to mail.', 'Search finds them by place.'], reviewers: ['Ada Moreno', 'Goran Ilić'] },
  { version: '2.2', title: 'Dark mode', date: 'Nov 20', author: 'Dafne Ruiz', commit: 'c83a9e2', notes: ['Follows the system until someone picks one.'], reviewers: ['Hana Sato'] },
]

const checks = [
  ['Build', '1 min 42 s'],
  ['Tests', '214 passed'],
  ['Preview', 'release-24.preview.northcoffee.shop'],
]

const notifications = [
  { id: '1', who: 'Hana Sato', title: 'Hana asked for changes on 2.4', description: '“The cover looks cropped on phones.” · 12 min' },
  { id: '2', who: 'Bruno Salas', title: 'Bruno approved 2.4', description: 'release/2.4 · 1 h' },
  { id: '3', who: 'Goran Ilić', title: 'Checkout errors back to normal', description: 'Production · 3 h' },
  { id: '4', who: 'Dafne Ruiz', title: 'Dafne mentioned you', description: '“Can we ship this before the 12th?” · Yesterday' },
  { id: '5', who: 'Ada Moreno', title: '2.3.1 is live', description: 'Production · Dec 18' },
  { id: '6', who: 'Hana Sato', title: 'New domain verified', description: 'northcoffee.shop · Dec 16' },
].map(({ who, ...item }) => ({ ...item, icon: <Avatar name={who} /> }))

const taken = ['northcoffee', 'admin', 'website', 'app']
const lookup = (value: string) => request().then(() => (taken.includes(value) ? { available: false, suggestions: [`${value}-web`, `${value}-site`] } : { available: true }))

function Block({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside && <span className="text-xs text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </section>
  )
}

function Status({ live }: { live: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-amber-400'}`} />
      {live ? 'Published' : 'Draft'}
    </span>
  )
}

function Properties({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="space-y-3 text-sm">
      {rows.map(([term, value]) => (
        <div key={term} className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="truncate font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Activity({ events }: { events: [who: string, what: string, when: string][] }) {
  return (
    <ol className="relative space-y-4 before:absolute before:inset-y-3 before:left-3 before:w-px before:bg-border">
      {events.map(([who, what, when]) => (
        <li key={what + when} className="relative flex items-start gap-3 text-sm">
          <Avatar name={who} />
          <p className="min-w-0 pt-0.5">
            <span className="font-medium">{who.split(' ')[0]}</span> <span className="text-muted-foreground">{what} · {when}</span>
          </p>
        </li>
      ))}
    </ol>
  )
}

const columns = 'grid items-start gap-8 p-5 sm:p-6 @5xl:grid-cols-[minmax(0,1fr)_15rem]'

export function ReleaseApp() {
  const [view, setView] = useState<View>('releases')
  const [version, setVersion] = useState('2.4')
  const [title, setTitle] = useState('Faster checkout and a new cover')
  const [reviewers, setReviewers] = useState(['Bruno Salas', 'Hana Sato'])
  const [published, setPublished] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const old = past.find((release) => release.version === version)
  const releases = [{ version: '2.4', title, date: published ? 'Today' : 'Jan 12', author: 'Ada Moreno', live: published }, ...past.map((release) => ({ ...release, live: true }))]

  return (
    <>
      <div className="@container overflow-hidden rounded-xl border bg-card text-left shadow-float">
        <div className="flex h-[36rem] flex-col @3xl:h-[44rem] @3xl:flex-row">
          <div className="flex shrink-0 gap-1 border-b bg-panel p-2 @3xl:w-52 @3xl:flex-col @3xl:border-r @3xl:border-b-0 @3xl:p-3">
            <div className="mb-4 flex items-center gap-2.5 px-1.5 pt-1 text-sm @max-3xl:hidden">
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-md bg-primary text-xs font-bold text-primary-foreground">N</span>
              <span className="min-w-0 leading-4">
                <span className={`block truncate font-semibold ${deleted ? 'line-through opacity-60' : ''}`}>northcoffee-web</span>
                <span className="block text-xs text-muted-foreground">North Coffee</span>
              </span>
            </div>
            <nav aria-label="Project" className="flex min-w-0 flex-1 gap-0.5 @3xl:flex-none @3xl:flex-col">
              {(Object.keys(views) as View[]).map((key) => (
                <button key={key} type="button" aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)} className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current]:bg-accent aria-[current]:text-foreground pointer-coarse:h-11 @max-3xl:flex-1 @max-3xl:justify-center">
                  <Icon path={views[key].icon} />
                  {views[key].label}
                  {key === 'inbox' && <span className="ml-auto text-xs tabular-nums @max-3xl:ml-0">{notifications.length}</span>}
                </button>
              ))}
            </nav>
            <div className="mt-6 space-y-2 px-2 text-sm @max-3xl:hidden">
              <p className="text-xs font-medium text-muted-foreground">Environments</p>
              {[['Production', published ? '2.4' : '2.3.1'], ['Staging', '2.4']].map(([name, running]) => (
                <p key={name} className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
                  {name}
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{running}</span>
                </p>
              ))}
            </div>
            <div className="mt-auto flex items-center gap-2.5 border-t px-1.5 pt-3 text-sm @max-3xl:hidden">
              <Avatar name="Ada Moreno" className="size-8 text-xs" />
              <span className="min-w-0 leading-4">
                <span className="block truncate font-medium">Ada Moreno</span>
                <span className="block truncate text-xs text-muted-foreground">ada@northcoffee.shop</span>
              </span>
            </div>
          </div>

          <div hidden={view !== 'releases'} className="min-h-0 min-w-0 flex-1">
            <div className="flex h-full">
              <ul aria-label="Releases" className="w-60 shrink-0 overflow-y-auto border-r @max-4xl:hidden">
                {releases.map((release) => (
                  <li key={release.version} className="border-b">
                    <button type="button" aria-current={version === release.version || undefined} onClick={() => setVersion(release.version)} className="block w-full cursor-pointer px-4 py-3 text-left text-sm transition-colors hover:bg-accent/60 aria-[current]:bg-accent">
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span aria-hidden="true" className={`size-1.5 rounded-full ${release.live ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                        <span className="font-mono">{release.version}</span>
                        <span className="ml-auto">{release.date}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-medium">{release.title}</span>
                        <Avatar name={release.author} className="size-5 text-[9px]" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex h-14 shrink-0 items-center gap-3 border-b px-5 sm:px-6">
                  <p className="truncate text-sm text-muted-foreground">
                    <span className="@max-xl:hidden"><button type="button" onClick={() => setVersion('2.4')} className="cursor-pointer rounded hover:text-foreground">Releases</button> / </span><span className="font-mono text-foreground">{version}</span>
                  </p>
                  <Status live={!!old || published} />
                  <div hidden={!!old} className="ml-auto shrink-0">
                    <ActionButton
                      action={request}
                      onSuccess={() => {
                        setPublished(true)
                        toast('Release 2.4 is live', { description: `${reviewers.length} reviewers were told.`, toaster: 'app' })
                      }}
                      resetAfter={Infinity}
                      disabled={deleted}
                      pendingText="Publishing"
                      successText="Published"
                      errorText="Try again"
                    >
                      Publish release
                    </ActionButton>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                  <div hidden={!!old} className={columns}>
                    <div className="min-w-0 space-y-7">
                      <InlineEdit label="Release title" defaultValue={title} onSave={(next) => request().then(() => setTitle(next))} className="-ml-2.5 text-xl font-semibold tracking-tight" />
                      <Block title="Preview" aside="What visitors will see">
                        <ShopPreview />
                      </Block>
                      <AutosaveField label="Release notes" rows={6} defaultValue={'• Checkout takes two steps instead of four.\n• Saved cards load before the page does.\n• New cover for the Lisbon collection.\n\nKnown issue: Apple Pay still opens in a new sheet.'} onSave={request} />
                      <MultiSelect label="Reviewers" placeholder="Add a reviewer…" value={reviewers} onValueChange={setReviewers} loadOptions={searchPeople} max={4} />
                      <Block title="Checks" aside="3 of 3 passed">
                        <ul className="divide-y rounded-lg border text-sm">
                          {checks.map(([name, detail]) => (
                            <li key={name} className="flex items-center gap-2.5 px-3 py-2">
                              <span className="text-emerald-500"><Icon path="m5 12 5 5 9-10" /></span>
                              <span className="font-medium">{name}</span>
                              <span className="ml-auto truncate font-mono text-xs text-muted-foreground">{detail}</span>
                            </li>
                          ))}
                        </ul>
                      </Block>
                      <Block title="Attachments">
                        <FilesDemo auto />
                      </Block>
                      <Block title="Activity">
                        <Activity events={[...(published ? [['Ada Moreno', 'published this release', 'just now'] as [string, string, string]] : []), ['Hana Sato', 'asked for changes', '12 min ago'], ['Bruno Salas', 'approved', '1 h ago'], ['Ada Moreno', 'opened the draft', 'Tuesday']]} />
                      </Block>
                    </div>
                    <Properties rows={[['Author', 'Ada Moreno'], ['Branch', <span className="font-mono text-xs">release/2.4</span>], ['Commit', <span className="font-mono text-xs">a1d9e07</span>], ['Target', 'Jan 12'], ['Changes', '18 commits'], ['Reviewers', <span className="flex -space-x-1.5">{reviewers.map((name) => <Avatar key={name} name={name} className="size-6 text-[10px] ring-2 ring-card" />)}</span>]]} />
                  </div>

                  {old && (
                    <div className={columns}>
                      <div className="min-w-0 space-y-7">
                        <h3 className="text-xl font-semibold tracking-tight">{old.title}</h3>
                        <Block title="Release notes">
                          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                            {old.notes.map((note) => <li key={note}>{note}</li>)}
                          </ul>
                        </Block>
                        <Block title="Activity">
                          <Activity events={[[old.author, 'published this release', old.date], [old.reviewers[0]!, 'approved', old.date]]} />
                        </Block>
                      </div>
                      <Properties rows={[['Author', old.author], ['Commit', <span className="font-mono text-xs">{old.commit}</span>], ['Published', old.date], ['Reviewers', <span className="flex -space-x-1.5">{old.reviewers.map((name) => <Avatar key={name} name={name} className="size-6 text-[10px] ring-2 ring-card" />)}</span>]]} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div hidden={view !== 'inbox'} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className="flex h-14 items-center border-b px-5 text-sm font-semibold sm:px-6">Inbox</div>
            <div className="mx-auto max-w-2xl p-5 sm:p-6">
              <UndoList label="Notifications" defaultItems={notifications} onCommit={request} emptyText="You’re all caught up" />
            </div>
          </div>

          <div hidden={view !== 'settings'} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className="flex h-14 items-center border-b px-5 text-sm font-semibold sm:px-6">Project settings</div>
            <div className="mx-auto max-w-lg space-y-8 p-5 sm:p-6">
              <AvailabilityInput label="Project address" suffix=".northcoffee.shop" defaultValue="web" check={lookup} />
              <Block title="Notifications">
                <div className="space-y-4 rounded-lg border p-4">
                  <OptimisticSwitch label="Review requests" description="When someone asks for your approval." defaultChecked onSave={request} />
                  <OptimisticSwitch label="Failed checks" description="As soon as a build or test fails." defaultChecked onSave={request} />
                  <OptimisticSwitch label="Weekly summary" description="Mondays, what shipped last week." onSave={request} />
                </div>
              </Block>
              <Block title="Delete project">
                <div className="space-y-4 rounded-lg border border-destructive/30 p-4">
                  <CodeInput label="Confirm it’s you" hintText="The code is 123456." successText="Confirmed" onVerify={(code) => checkCode(code).then(() => setUnlocked(true))} />
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <p className="text-sm text-muted-foreground">{deleted ? 'Project deleted.' : unlocked ? 'Hold to delete the project.' : 'Enter the code to unlock.'}</p>
                    {deleted ? (
                      <button type="button" className={buttonClass} onClick={() => setDeleted(false)}>Restore</button>
                    ) : (
                      <HoldButton disabled={!unlocked} holdText="Keep holding" hintText="Hold to delete" pendingText="Deleting" confirmedText="Deleted" onConfirm={() => request().then(() => setDeleted(true))}>
                        Delete
                      </HoldButton>
                    )}
                  </div>
                </div>
              </Block>
            </div>
          </div>
        </div>
      </div>
      <Toaster id="app" />

      <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
        On this screen:
        {views[view].uses.map((name) => (
          <a key={name} href={`/${name}`} className="flex items-center gap-1.5 rounded-full border px-3 py-1 pointer-coarse:py-2.5 transition-colors hover:text-foreground">
            <Icon path={catalog[name]!.icon} className="size-3.5" />
            {catalog[name]!.title}
          </a>
        ))}
      </p>
    </>
  )
}
