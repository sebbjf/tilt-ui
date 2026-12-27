"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type Activity = {
  id: string
  /** Who did it. The initials come from here. */
  who: string
  /** What they did, written to follow the name: "sent invoice 1042". */
  text: React.ReactNode
  /** When, as an ISO date with its time zone. */
  at: string
  /** Shown instead of the initials. */
  icon?: React.ReactNode
  /** Offers to undo it. Needs `onUndo`. */
  undoable?: boolean
}

export type ActivityFeedHandle = {
  /** Adds what just happened. It waits behind the pill until the person asks for it. */
  receive: (...entries: Activity[]) => void
}

export type ActivityFeedProps = Omit<React.ComponentProps<"section">, "children" | "ref"> & {
  /** The title of the card. */
  label: string
  /** Gets one page. No cursor means the newest. `next` is the cursor of the page after, and is left out on the last one. If it rejects it is tried once more. */
  load: (cursor: string | undefined, signal: AbortSignal) => Promise<{ entries: Activity[]; next?: string | null }>
  /** Undoes an entry. It shows at once. If it rejects it is tried once more, and then the entry goes back. */
  onUndo?: (entry: Activity) => unknown
  ref?: React.Ref<ActivityFeedHandle>
  /** For the days and the times. */
  locale?: string
  newText?: (count: number) => string
  olderText?: string
  undoText?: string
  undoneText?: string
  undoErrorText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

type State = {
  entries: Activity[]
  /** What came in and has not been asked for yet. */
  waiting: Activity[]
  /** The ones that unfold as they come in. */
  fresh: string[]
  next?: string | null
  loaded: boolean
}

const MINUTE = 60_000
const DAY = 86_400_000
const COLORS = ["#257de0", "#00b894", "#6a4ce2", "#d28e05", "#d6409f"]
const press = "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"

const initials = (who: string) => who.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]!.toUpperCase()).join("")

/** The same person always gets the same colour. */
function tint(who: string) {
  const color = COLORS[[...who].reduce((sum, letter) => sum + letter.codePointAt(0)!, 0) % COLORS.length]!
  return { color: `color-mix(in oklab, ${color} 62%, var(--color-foreground))`, backgroundColor: `color-mix(in oklab, ${color} 14%, var(--color-card))` }
}

/** Newest first, and each one only once. */
const merge = (...lists: Activity[][]) => [...new Map(lists.flat().map((entry) => [entry.id, entry])).values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
// Rounded, because a day has 23 or 25 hours when the clocks change.
const daysAgo = (at: number, now: number) => Math.max(0, Math.round((midnight(now) - midnight(at)) / DAY))

function dayName(at: number, now: number, locale: string) {
  const days = daysAgo(at, now)
  if (days > 1) return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric" }).format(at)
  const name = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day")
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}

function timeName(at: number, now: number, locale: string) {
  if (daysAgo(at, now)) return new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(at)
  const say = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })
  const minutes = Math.max(0, Math.round((now - at) / MINUTE))
  if (minutes < 1) return say.format(0, "second")
  return minutes < 60 ? say.format(-minutes, "minute") : say.format(-Math.round(minutes / 60), "hour")
}

/** Who did what, and when. What comes in while you read waits behind a pill. */
export function ActivityFeed({
  label,
  load,
  onUndo,
  ref,
  locale = "en",
  newText = (count) => `${count} new`,
  olderText = "Show older",
  undoText = "Undo",
  undoneText = "Undone",
  undoErrorText = "Couldn’t undo it.",
  emptyText = "Nothing has happened yet.",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: ActivityFeedProps) {
  const id = React.useId()
  const [{ entries, waiting, fresh, next, loaded }, setState] = React.useState<State>({ entries: [], waiting: [], fresh: [], loaded: false })
  const [status, setStatus] = React.useState<"loading" | "idle" | "failed">("loading")
  const [undone, setUndone] = React.useState<Record<string, "undone" | "failed">>({})
  const [said, setSaid] = React.useState("")
  const [now, setNow] = React.useState(0)
  const request = React.useRef<AbortController>(undefined)
  const scroller = React.useRef<HTMLDivElement>(null)
  const more = React.useRef<HTMLButtonElement>(null)
  // The entry that gets the focus after the next render, when the pressed button is going away.
  const goTo = React.useRef<{ id?: string }>(undefined)

  async function read(cursor?: string) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    try {
      const page = await quietRetry(() => load(cursor, controller.signal), controller.signal)
      if (controller.signal.aborted) return
      if (more.current && document.activeElement === more.current) goTo.current = { id: page.entries[0]?.id }
      setNow(Date.now())
      // On the first page nobody is reading yet, so nothing has to wait.
      setState((old) => ({ ...old, entries: merge(old.entries, old.loaded ? [] : old.waiting, page.entries), waiting: old.loaded ? old.waiting : [], next: page.next, loaded: true }))
      setStatus("idle")
    } catch {
      if (controller.signal.aborted) return
      setStatus("failed")
      setSaid(errorText)
    }
    request.current = undefined
  }

  const start = React.useEffectEvent(() => void read())
  React.useEffect(() => {
    start()
    // Keeps "2 min ago" true.
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 2)
    return () => {
      clearInterval(timer)
      request.current?.abort()
      request.current = undefined
    }
  }, [])

  React.useImperativeHandle(ref, () => ({
    receive(...came) {
      setNow(Date.now())
      setState((old) => {
        const added = came.filter((entry) => !old.entries.some((other) => other.id === entry.id))
        // With an empty feed there is nothing to push down.
        if (old.loaded && !old.entries.length) return { ...old, entries: merge(added), fresh: added.map((entry) => entry.id) }
        return { ...old, waiting: merge(old.waiting, added) }
      })
    },
  }), [])

  React.useLayoutEffect(() => {
    if (!goTo.current) return
    const entry = goTo.current.id && scroller.current!.querySelector<HTMLElement>(`[data-entry="${CSS.escape(goTo.current.id)}"]`)
    goTo.current = undefined
    ;(entry || scroller.current!).focus({ preventScroll: true })
  })

  function retryOrMore() {
    if (status === "loading") return
    setStatus("loading")
    setSaid("")
    // Without entries the button gives way to the placeholder.
    if (!entries.length) scroller.current!.focus({ preventScroll: true })
    void read(next ?? undefined)
  }

  function show() {
    goTo.current = { id: waiting[0]?.id }
    setNow(Date.now())
    setState((old) => ({ ...old, entries: merge(old.entries, old.waiting), waiting: [], fresh: old.waiting.map((entry) => entry.id) }))
    scroller.current!.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  }

  async function undo(entry: Activity) {
    goTo.current = { id: entry.id }
    setUndone((all) => ({ ...all, [entry.id]: "undone" }))
    setSaid(undoneText)
    try {
      await quietRetry(() => onUndo?.(entry))
    } catch {
      setUndone((all) => ({ ...all, [entry.id]: "failed" }))
      setSaid(undoErrorText)
    }
  }

  const days: { name: string; entries: Activity[] }[] = []
  for (const entry of entries) {
    const name = dayName(Date.parse(entry.at), now, locale)
    if (days.at(-1)?.name === name) days.at(-1)!.entries.push(entry)
    else days.push({ name, entries: [entry] })
  }
  const loading = status === "loading"
  const held = loaded || status === "failed" ? waiting.length : 0

  return (
    <section {...props} aria-labelledby={id} aria-busy={loading || undefined} className={cn("flex h-112 w-full min-w-0 flex-col overflow-hidden rounded-3xl bg-card text-sm text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <h3 id={id} className="px-5 pt-5 pb-2 text-base leading-6 font-medium">{label}</h3>
      <div className="relative flex min-h-0 flex-1">
        {held > 0 && (
          <button
            type="button"
            onClick={show}
            className="absolute top-1 left-1/2 z-20 inline-flex h-8 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-2.5 font-medium whitespace-nowrap text-background tabular-nums shadow-lg outline-none transition-[opacity,scale,translate] duration-400 ease-spring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.96] starting:opacity-0 motion-safe:starting:-translate-y-3 motion-safe:starting:scale-90 motion-reduce:transition-none pointer-coarse:h-11"
          >
            <Icon path="M12 19V5M6 11l6-6 6 6" />
            {newText(held)}
          </button>
        )}
        <div ref={scroller} role="group" aria-labelledby={id} tabIndex={0} className="min-w-0 flex-1 overflow-y-auto overscroll-contain rounded-b-3xl px-5 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          {days.map((day) => (
            <div key={day.name}>
              <h4 className="sticky top-0 z-10 bg-card py-2 text-xs font-medium text-muted-foreground">{day.name}</h4>
              <ul>
                {day.entries.map((entry, i) => {
                  const at = Date.parse(entry.at)
                  const back = undone[entry.id]
                  const own = `${id}${entry.id}`
                  return (
                    <li key={entry.id} data-entry={entry.id} tabIndex={-1} className={cn("grid grid-rows-[1fr] rounded-xl outline-none transition-[grid-template-rows,opacity] duration-500 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset starting:opacity-0 motion-reduce:transition-none", fresh.includes(entry.id) && "starting:grid-rows-[0fr]")}>
                      <div className="relative flex min-h-0 gap-3 overflow-hidden">
                        {/* The thread that goes from one to the next. */}
                        {i < day.entries.length - 1 && <span aria-hidden="true" className="absolute top-10 bottom-0 left-4 w-px bg-border" />}
                        <span aria-hidden="true" style={entry.icon ? undefined : tint(entry.who)} className={cn("mt-1 grid size-8 shrink-0 place-items-center rounded-full text-xs font-medium transition-opacity duration-300", entry.icon && "bg-secondary text-muted-foreground", back === "undone" && "opacity-50")}>
                          {entry.icon ?? initials(entry.who)}
                        </span>
                        <div className="min-w-0 flex-1 pt-1 pb-4">
                          <p id={`${own}text`} className={cn("leading-5 text-muted-foreground wrap-anywhere transition-opacity duration-300", back === "undone" && "line-through opacity-60")}>
                            <span className="font-medium text-foreground">{entry.who}</span> {entry.text}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-5 text-muted-foreground">
                            <time dateTime={entry.at} title={new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(at)}>{timeName(at, now, locale)}</time>
                            {back && <span>· {back === "undone" ? undoneText : undoErrorText}</span>}
                          </p>
                        </div>
                        {onUndo && entry.undoable && back !== "undone" && (
                          <button id={`${own}undo`} type="button" aria-labelledby={`${own}undo ${own}text`} onClick={() => void undo(entry)} className={cn(press, "mt-1 h-8 shrink-0 self-start rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground focus-visible:ring-inset pointer-coarse:h-11")}>
                            {undoText}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {!entries.length && loading && (
            <div aria-hidden="true" className="pt-10 motion-safe:animate-pulse">
              {[70, 50, 62, 44].map((width) => (
                <div key={width} className="flex h-15 gap-3">
                  <span className="size-8 rounded-full bg-secondary" />
                  <span className="flex-1 space-y-2 pt-1">
                    <span style={{ width: `${width}%` }} className="block h-3 rounded-full bg-secondary" />
                    <span className="block h-2.5 w-16 rounded-full bg-secondary" />
                  </span>
                </div>
              ))}
            </div>
          )}
          {loaded && !entries.length && <p className="grid h-full place-items-center text-center text-muted-foreground">{emptyText}</p>}
          {(entries.length > 0 || status === "failed") && (next != null || !loaded) && (
            <div className={cn("flex min-h-11 flex-wrap items-center justify-center gap-x-2 text-muted-foreground", !entries.length && "h-full content-center")}>
              {status === "failed" && <p>{errorText}</p>}
              <button ref={more} type="button" aria-disabled={loading || undefined} onClick={retryOrMore} className={cn(press, "h-8 rounded-full px-3 font-medium text-foreground transition-[background-color,opacity] duration-150 hover:bg-secondary aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:motion-safe:animate-pulse pointer-coarse:h-11")}>
                {status === "failed" ? retryText : olderText}
              </button>
            </div>
          )}
        </div>
      </div>
      <span role="status" className="sr-only">{held > 0 && newText(held)}</span>
      <span role="status" className="sr-only">{said}</span>
    </section>
  )
}

function Icon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
      <path d={path} />
    </svg>
  )
}
