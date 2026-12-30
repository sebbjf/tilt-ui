import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { agentPrompt, catalog, grouped, names } from './catalog'
import { ComponentPage } from './component-page'
import { ComponentsPage } from './components-page'
import { ExamplesPage } from './examples-page'
import { Install } from './install'
import { GroupPreview } from './group-preview'
import { Compare, Failing } from './landing'
import { AgentPromptButton } from './logos'
import { SetupPage } from './setup-page'
import { Showcase } from './showcase'
import { Stage } from './stage'
import { buttonClass, Command, Icon, installCommand, StateChip, states, ThemeButton } from './ui'
import { latest } from './releases'
import { ReleasesPage } from './releases-page'
import { navigate, useRoute } from './router'
import { meta } from './seo'

const repo = 'https://github.com/sebbjf/tilt-ui'

// Its own file to download: only those who open it pay for it.
const DashboardApp = lazy(() => import('./dashboard-app').then((module) => ({ default: module.DashboardApp })))

/** The pages that are not a component. */
const pages = [
  { id: 'setup', title: 'Setup', text: 'Get your project ready, once.', icon: 'M4 17l6-5-6-5M12 19h8' },
  { id: 'components', title: 'Components', text: 'All of them, live.', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { id: 'releases', title: 'Versions', text: 'What changed in each one.', icon: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  { id: 'examples', title: 'Examples', text: 'Whole screens made of these.', icon: 'M4 5h16v14H4zM4 10h16M10 10v9' },
]
const titleOf = (name: string) => catalog[name]?.title ?? pages.find((page) => page.id === name)!.title

// The moods of "state", in the colours of the states. It ends well.
const moods = [
  { ...states.waiting, tilt: -4 },
  { ...states.failed, tilt: 5 },
  { ...states.undone, tilt: -7 },
  { ...states.done, tilt: -2 },
]

/** "state" is a sticker that loads, fails, gets undone and succeeds, once. Pressing it goes on. */
function Headline() {
  const [i, setI] = useState(0)
  useEffect(() => {
    // Under five seconds in all, so it needs no pause button, and it leaves the cards below to move alone.
    if (i === moods.length - 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setI(i + 1), 1500)
    return () => clearTimeout(timer)
  }, [i])
  const { color, icon, tilt } = moods[i]!

  return (
    <h1 aria-label="Every state, already designed." className="text-[clamp(2.75rem,6vw,4.5rem)] leading-[1.2] font-semibold tracking-[-0.04em]">
      <span aria-hidden="true">
        <span className="inline-block">Every</span>{' '}
        <span className="inline-block"><button type="button" tabIndex={-1} onClick={() => setI((i + 1) % moods.length)} style={{ backgroundColor: color, rotate: `${tilt}deg` }} className="inline-flex items-center gap-[0.18em] rounded-[0.3em] px-[0.22em] leading-[1.1] text-neutral-950 motion-safe:transition-[rotate,background-color,scale] motion-safe:duration-500 motion-safe:ease-spring hover:scale-110 active:scale-95">
          <span key={i} className="swap inline-flex">
            <Icon path={icon} className={`size-[0.62em] stroke-3 ${i === 0 ? 'motion-safe:animate-spin' : 'drawn'}`} />
          </span>
          state,
        </button></span>
        <span className="block">already designed.</span>
      </span>
    </h1>
  )
}

// The title on one side and what it says on the other, or both centered. `big` is for the moments the page is about.
function Section({ id, title, text, center, big, children }: { id: string; title: ReactNode; text: string; center?: boolean; big?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="pt-24 sm:pt-32">
      <div className={cn('mb-10', center ? 'text-center' : '@3xl:flex @3xl:items-end @3xl:justify-between @3xl:gap-12')}>
        <h2 id={id} className={cn('text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-4xl', big && 'text-4xl sm:text-6xl')}>{title}</h2>
        <p className={cn('mt-3 text-pretty text-muted-foreground', !center && '@3xl:max-w-sm', big && 'sm:text-lg')}>{text}</p>
      </div>
      {children}
    </section>
  )
}

// A component, so the address is read while rendering: at build time there is none before that.
function OneCommand() {
  return <span className="mt-3 block"><Command text={installCommand('action-button')} /></span>
}

// Answers to what someone asks before adding it. Keep each one to what the repo shows.
const questions: [string, ReactNode][] = [
  ['Does it work with my shadcn setup?', 'Yes, if the project uses React, Tailwind CSS 4 and shadcn (a components.json). Files are copied to components/ui and use your shadcn tokens, dark mode included. Some also add a CSS variable or keyframe for their own motion.'],
  ['Can I install just one?', <>Yes. Every component has its own command.<OneCommand /></>],
  ['What dependencies does it add?', 'No npm packages. The components import React and the cn helper that shadcn sets up. Some bring a small hook file, copied along with them.'],
  ['Is it accessible?', 'They have screen reader labels, keyboard support and reduced motion, and each component page lists any extra keys. That is not a certification, so test them in your own app.'],
  ['Is it free?', 'Yes, under the MIT License. Use it in commercial work and change what you like; keep the license notice with the code.'],
]

function Overview() {
  return (
    <div className="relative isolate flex flex-col items-center pt-8 text-center">
      {/* A soft, still glow in the stickers' colours behind the headline. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-10 -z-10 h-96 *:absolute *:rounded-full *:opacity-30 *:blur-[90px] dark:*:opacity-20">
        <span className="top-6 left-[calc(50%-19rem)] size-64 bg-(--sticker-violet)" />
        <span className="top-24 left-[calc(50%-9rem)] size-72 bg-(--sticker-pink)" />
        <span className="top-2 left-[calc(50%+3rem)] size-64 bg-(--sticker-blue)" />
      </div>
      <Headline />
      <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">{names.length} React components that handle loading, errors and undo. shadcn copies them into your project.</p>
      <div className="mt-11 mb-1 flex flex-wrap justify-center gap-x-3 gap-y-9">
        <a href="#components" className={cn(buttonClass, 'group btn-solid h-10 rounded-full border-0 px-5 hover:brightness-110')}>
          Browse components
          <Icon path="m6 9 6 6 6-6" className="transition-[translate] duration-200 ease-out group-hover:translate-y-0.5" />
        </a>
        <AgentPromptButton text={agentPrompt} />
      </div>
      <a href="#install" className="rounded py-2 text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground pointer-coarse:py-3">Or install them with one command</a>
      <div className="mt-6 mb-8 w-full">
        <Showcase />
      </div>

      <div className="w-full text-left">
        <Section id="twice" title="One order, not three." text="Press each Place order button three times." center big>
          <Compare />
        </Section>
        <Section id="states" title="Errors and undo." text="The server here is failing. Archive, type or save.">
          <Failing />
        </Section>
        <Section id="alive" title="A whole app, working." text="A release tool built from these components. Set its server to Fails, then publish.">
          <Stage start />
        </Section>
        <Section id="why" title="Why not just ask your agent?" text="You can, and shadcn alone is a good start. Tilt covers the states that are easy to leave out." center>
          <ol className="grid gap-x-8 gap-y-8 @3xl:grid-cols-3">
            {[
              ['shadcn gives you the pieces.', 'Buttons, inputs and dialogs, copied into your project. Tilt installs through it and uses its tokens.'],
              ['Your agent puts them together.', 'It writes the screen and wires the request. It can write the states too, if you ask for each one.'],
              ['Tilt adds the states.', 'What the person sees while it waits, when it fails and when they undo it.'],
            ].map(([title, text], i) => (
              <li key={title} className="border-t pt-5">
                <h3 className="text-lg font-medium tracking-tight">{title}</h3>
                <p className="mt-2 text-pretty text-muted-foreground">{text}</p>
                {i === 2 && (
                  <p className="mt-4 flex flex-wrap gap-2">
                    <StateChip state="waiting">Waiting</StateChip>
                    <StateChip state="failed">Failed</StateChip>
                    <StateChip state="undone">Undone</StateChip>
                    <StateChip state="done">Done</StateChip>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Section>
        <Section id="components" title="All components." text="Grouped by what you need them for.">
          <a href="/components" className={cn(buttonClass, 'mb-4 rounded-full px-5')}>See them all live</a>
          <ul className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
            {grouped.map((group) => (
              // The link stretches over the card, so the miniature is not inside it.
              <li key={group.title} className="group relative flex min-w-0 flex-col rounded-3xl bg-panel p-1.5 transition-colors duration-200 hover:bg-accent">
                <GroupPreview group={group.title} />
                <a href={`/${group.names[0]}`} className="flex flex-1 flex-col px-3.5 py-3 outline-none after:absolute after:inset-0 after:z-10 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-ring">
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="text-lg font-medium tracking-tight">{group.title}</span>
                    <span className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
                      {group.names.length} components
                      <Icon path="m9 6 6 6-6 6" className="size-3.5 transition-[translate] duration-200 ease-out group-hover:translate-x-0.5" />
                    </span>
                  </span>
                  <span className="mt-1 text-sm text-pretty text-muted-foreground">{group.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
        <section aria-labelledby="faq" className="pt-24 sm:pt-32 @3xl:grid @3xl:grid-cols-[2fr_3fr] @3xl:items-start @3xl:gap-12">
          <h2 id="faq" className="mb-8 text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-4xl">Questions.</h2>
          <div className="min-w-0 border-b">
            {questions.map(([question, answer]) => (
              <details key={question} className="group border-t">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded py-4 font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <Icon path="m6 9 6 6 6-6" className="text-muted-foreground transition-[rotate] duration-200 group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="pb-5 text-pretty text-muted-foreground">{answer}</div>
              </details>
            ))}
          </div>
        </section>
        <Section
          id="install"
          title={<>Every <span style={{ backgroundColor: states.done.color }} className="inline-flex -rotate-2 items-center gap-[0.18em] rounded-[0.3em] px-[0.22em] leading-[1.2] text-neutral-950"><Icon path={states.done.icon} className="size-[0.62em] stroke-3" />state,</span> one command.</>}
          text="The code is copied into your project, so you can change it."
          center
          big
        >
          <Install />
        </Section>
        <footer className="mt-24 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-6 text-sm sm:mt-32">
          <span className="mr-auto"><Logo /></span>
          {[['/setup', 'Setup'], ['/components', 'All components'], ['/examples', 'Examples'], ['/releases', 'Versions'], [repo, 'GitHub'], [`${repo}/blob/main/LICENSE`, 'MIT License']].map(([href, label]) => (
            <a key={href} href={href} className="rounded py-2 text-muted-foreground transition-colors hover:text-foreground pointer-coarse:py-3">{label}</a>
          ))}
        </footer>
      </div>
    </div>
  )
}

function NavLink({ href, icon, current, children }: { href: string; icon: string; current: boolean; children: ReactNode }) {
  return (
    <a
      href={href}
      aria-current={current ? 'page' : undefined}
      className="flex h-8 items-center gap-3 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current]:bg-card aria-[current]:shadow-card aria-[current]:font-medium aria-[current]:text-foreground pointer-coarse:h-11"
    >
      <Icon path={icon} />
      {children}
    </a>
  )
}

function Logo() {
  return (
    <a href="/" className="group flex h-9 shrink-0 items-center gap-1.5 rounded px-2 font-semibold tracking-tight whitespace-nowrap pointer-coarse:h-11">
      {/* A sticker like the one in the headline. It straightens under the pointer. */}
      <span className="-rotate-6 rounded-md bg-(--sticker-violet) px-1.5 leading-6 text-neutral-950 group-hover:rotate-0 motion-safe:transition-[rotate] motion-safe:duration-400 motion-safe:ease-spring">Tilt</span>{' '}
      UI
    </a>
  )
}

const searchKeys = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'

/** Ctrl K or the button. It opens on the groups; type a name, then Enter opens the first match. */
function Search({ name }: { name?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const wanted = query.trim().toLowerCase()
  // A group finds everything in it. Matches in the title go first.
  const found = [
    ...names.filter((name) => catalog[name]!.title.toLowerCase().includes(wanted)),
    ...names.filter((name) => !catalog[name]!.title.toLowerCase().includes(wanted) && catalog[name]!.group.toLowerCase().includes(wanted)),
  ]
  const foundPages = pages.filter((page) => page.id.startsWith(wanted))
  const open = () => {
    if (!dialog.current!.open) dialog.current!.showModal()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      // A command menu on the page got it first.
      if (event.defaultPrevented) return
      event.preventDefault()
      open()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <button
        type="button"
        aria-label={name ? `Search components, now on ${titleOf(name)}` : 'Search components'}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={open}
        className={cn('flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-input hover:text-foreground pointer-coarse:h-11', name && 'lg:order-last lg:basis-full lg:rounded-lg lg:bg-card')}
      >
        <Icon path="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5" />
        {/* Small screens have no list at the side, so this says where you are. */}
        {name && <span className="truncate font-medium text-foreground lg:hidden">{titleOf(name)}</span>}
        <span className={name ? 'max-lg:hidden' : 'max-sm:hidden'}>Search</span>
        <kbd className="ml-auto font-mono text-xs whitespace-nowrap max-md:hidden">{searchKeys}</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search components"
        onClose={() => setQuery('')}
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="mx-auto mt-24 mb-auto w-[min(28rem,calc(100%-1.5rem))] rounded-2xl bg-popover text-foreground shadow-float backdrop:bg-black/50"
      >
        <form
          className="p-2"
          onSubmit={(event) => {
            event.preventDefault()
            const first = foundPages[0]?.id ?? found[0]
            if (!wanted || !first) return
            dialog.current!.close()
            navigate(`/${first}`)
          }}
        >
          <input ref={input} autoFocus aria-label="Component name" placeholder="Search components…" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring" />
          <ul className="mt-2 max-h-[50dvh] overflow-y-auto [scrollbar-color:var(--color-input)_transparent] [scrollbar-width:thin]">
            {foundPages.map((page) => (
              <li key={page.id}>
                <a href={`/${page.id}`} aria-current={name === page.id ? 'page' : undefined} onClick={() => dialog.current!.close()} className="flex items-center gap-3.5 rounded-xl p-2.5 transition-colors hover:bg-accent">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-card shadow-xs"><Icon path={page.icon} /></span>
                  <span>
                    <span className="block text-sm font-medium">{page.title}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">{page.text}</span>
                  </span>
                </a>
              </li>
            ))}
            {!wanted && grouped.map((group) => (
              <li key={group.title}>
                <button
                  type="button"
                  onClick={() => {
                    setQuery(group.title)
                    // Selected once it is in the field, so the next key replaces it.
                    requestAnimationFrame(() => input.current?.select())
                  }}
                  className="flex w-full items-center gap-3.5 rounded-xl p-2.5 text-left transition-colors hover:bg-accent"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-card shadow-xs"><Icon path={catalog[group.names[0]!]!.icon} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{group.title}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">{group.text}</span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">{group.names.length}</span>
                </button>
              </li>
            ))}
            {wanted && found.map((n) => (
              <li key={n}>
                <a href={`/${n}`} aria-current={n === name ? 'page' : undefined} onClick={() => dialog.current!.close()} className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors hover:bg-accent aria-[current]:font-medium pointer-coarse:h-11">
                  <Icon path={catalog[n]!.icon} />
                  {catalog[n]!.title}
                  <span className="ml-auto text-xs font-normal text-muted-foreground">{catalog[n]!.group}</span>
                </a>
              </li>
            ))}
            {!found.length && !foundPages.length && <li className="px-3 py-2 text-sm text-muted-foreground">No component with that name.</li>}
          </ul>
        </form>
      </dialog>
    </>
  )
}

/** Logo, search and theme, always in view: a bar that floats at the top. On a component, wide screens get it at the side with the full list. */
function Header({ name, page }: { name?: string; page: string }) {
  const nav = useRef<HTMLElement>(null)
  // The one that is open may be further down the list than fits.
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [name])
  return (
    <header className={cn('sticky top-3 z-40 mx-auto w-[min(38rem,calc(100%-1.5rem))]', name && 'lg:top-0 lg:mx-0 lg:flex lg:h-dvh lg:w-auto lg:flex-col lg:p-5')}>
      <div className={cn('flex h-14 items-center gap-1.5 rounded-full bg-popover px-2.5 shadow-float', name && 'lg:h-auto lg:flex-wrap lg:justify-between lg:gap-y-3 lg:rounded-none lg:bg-transparent lg:px-0 lg:shadow-none')}>
        <Logo />
        <a href="/releases" aria-label={`Version ${latest}, see all versions`} className="-ml-1.5 rounded-full border px-1.5 font-mono text-xs leading-5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground max-sm:hidden">v{latest}</a>
        {!name && (
          <nav aria-label="Site" className="mr-1 flex shrink-0">
            {[['setup', 'Docs'], ['components', 'Components'], ['examples', 'Examples']].map(([id, label]) => (
              <a key={id} href={`/${id}`} aria-current={id === page ? 'page' : undefined} className={cn('flex h-9 items-center rounded-full px-2.5 text-sm font-medium transition-colors hover:bg-secondary aria-[current]:bg-secondary pointer-coarse:h-11', id === 'components' && 'max-sm:hidden')}>{label}</a>
            ))}
          </nav>
        )}
        <Search name={name} />
        <div className="flex shrink-0 items-center">
          <a href={repo} aria-label="GitHub" className={cn('grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground pointer-coarse:size-11', !name && 'max-sm:hidden')}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4.5"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
          </a>
          <ThemeButton />
        </div>
      </div>
      {name && (
        <nav ref={nav} aria-label="Main" className="-m-1 mt-3 min-h-0 overflow-y-auto p-1 [scrollbar-color:var(--color-input)_transparent] max-lg:hidden">
          <NavLink href="/" icon="M4 11l8-7 8 7v9h-5v-6H9v6H4z" current={false}>Overview</NavLink>
          {pages.map((page) => <NavLink key={page.id} href={`/${page.id}`} icon={page.icon} current={name === page.id}>{page.title}</NavLink>)}
          {grouped.map((group) => (
            <section key={group.title} aria-labelledby={`side-${group.title}`} className="mt-4">
              <h2 id={`side-${group.title}`} className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">{group.title}</h2>
              {group.names.map((n) => <NavLink key={n} href={`/${n}`} icon={catalog[n]!.icon} current={n === name}>{catalog[n]!.title}</NavLink>)}
            </section>
          ))}
        </nav>
      )}
    </header>
  )
}

export default function App() {
  const route = useRoute()
  const hash = route[0]!
  const dashboard = hash === 'dashboard'
  const name = hash === 'setup' || Object.hasOwn(catalog, hash) ? hash : undefined

  // The page behind the address: every section of the landing is the same one.
  const page = name ?? (dashboard || hash === 'examples' || hash === 'components' || hash === 'releases' ? hash : '')
  const shown = useRef(page)
  useEffect(() => {
    document.title = meta(hash).title
    // A link can also name a section: #undo-list/props, or #components on the landing.
    const section = document.getElementById(location.hash.slice(1))
    // Within a page it glides, as the CSS says. A new page is just there.
    if (section) section.scrollIntoView({ behavior: shown.current === page ? 'auto' : 'instant' })
    else if (shown.current !== page) scrollTo({ top: 0, behavior: 'instant' })
    shown.current = page
  }, [name, hash, page, dashboard])

  if (dashboard) return <Suspense><DashboardApp /></Suspense>
  return (
    <div className={cn('overflow-x-clip pt-3', name && 'lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:pt-0')}>
      <Header name={name} page={hash} />
      <main className={`@container min-w-0 px-4 pt-6 pb-6 sm:px-6 lg:px-8 ${name ? 'min-h-[calc(100dvh-4.25rem)] lg:min-h-dvh lg:border-l lg:pt-5' : 'mx-auto max-w-6xl'}`}>
        {hash === 'components' ? <ComponentsPage /> : hash === 'examples' ? <ExamplesPage /> : hash === 'releases' ? <ReleasesPage /> : !name ? <Overview /> : name === 'setup' ? <SetupPage /> : <ComponentPage key={name} name={name} />}
      </main>
    </div>
  )
}
