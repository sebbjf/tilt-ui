"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type Notice = {
  id: string
  title: string
  text?: string
  /** As it should read, such as "2 min ago". */
  time?: string
  icon?: React.ReactNode
  /** Where it leads. Without one, pressing it only marks it as read. */
  href?: string
  read?: boolean
}

export type InboxBellProps = Omit<React.ComponentProps<"button">, "children" | "popoverTarget"> & {
  /** How many are unread, known before the list is. When it grows, the list is loaded again the next time it is seen. */
  unread: number
  /** Gets the list the first time it opens, newest first. If it rejects it is tried once more, and then there is a button for it. */
  load: (signal: AbortSignal) => Promise<Notice[]>
  /** Saves these as read. If it rejects it is tried once more, and then they are unread again. */
  onRead: (ids: string[]) => unknown
  /** Runs when a link is followed here, not in a new tab. A router calls `event.preventDefault()` and goes there itself. */
  onNavigate?: (notice: Notice, event: React.MouseEvent<HTMLAnchorElement>) => void
  /** Time to undo "mark all as read", in ms. Only then is it saved. Closing the panel saves it at once. */
  undoFor?: number
  label?: string
  unreadText?: (count: number) => string
  /** Read out on each one that is unread. */
  newText?: string
  readAllText?: string
  undoText?: string
  emptyText?: string
  loadingText?: string
  errorText?: string
  saveErrorText?: string
  retryText?: string
}

const small = "group relative cursor-pointer overflow-hidden rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100 pointer-coarse:min-h-11 pointer-coarse:px-3"

/** A bell that counts what is new. The list loads when it is first opened. */
export function InboxBell({
  unread,
  load,
  onRead,
  onNavigate,
  undoFor = 5000,
  label = "Notifications",
  unreadText = (count) => `${count} unread`,
  newText = "Unread",
  readAllText = "Mark all as read",
  undoText = "Undo",
  emptyText = "Nothing new. Enjoy the quiet.",
  loadingText = "Loading…",
  errorText = "Couldn’t load them.",
  saveErrorText = "Couldn’t mark that as read.",
  retryText = "Try again",
  className,
  ...props
}: InboxBellProps) {
  const id = React.useId()
  const [items, setItems] = React.useState<Notice[]>()
  // Read here. It is laid over the list, so one that loads meanwhile does not bring them back.
  const [read, setRead] = React.useState<ReadonlySet<string>>(new Set())
  const [status, setStatus] = React.useState<"idle" | "loading" | "failed">("idle")
  const [open, setOpen] = React.useState(false)
  const [stale, setStale] = React.useState(false)
  // Marked with "all" and not saved yet.
  const [held, setHeld] = React.useState<string[]>([])
  const [unsaved, setUnsaved] = React.useState<string[]>([])
  const request = React.useRef<AbortController>(undefined)
  const panel = React.useRef<HTMLDivElement>(null)

  const isRead = (notice: Notice) => notice.read || read.has(notice.id)
  const fresh = items?.filter((notice) => !isRead(notice)) ?? []

  const [seen, setSeen] = React.useState(unread)
  if (seen !== unread) {
    // The server agrees with what was marked here, or it knows of something new.
    setSeen(unread)
    if (items && unread !== fresh.length) setStale(true)
  }
  // ponytail: once loaded, only what is in the list counts. If load gives just a page of a long inbox, have it give every unread one.
  const count = items && !stale ? fresh.length : unread

  async function fetchList() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setStatus("loading")
    try {
      const next = await quietRetry(() => load(controller.signal), controller.signal)
      if (controller.signal.aborted) return
      setItems(next)
      setStale(false)
      setStatus("idle")
    } catch {
      if (!controller.signal.aborted) setStatus("failed")
    }
  }

  const needed = !items || stale
  const start = React.useEffectEvent(() => {
    if (status !== "loading") void fetchList()
  })
  React.useEffect(() => {
    if (open && needed) start()
  }, [open, needed])

  function mark(ids: string[], on: boolean) {
    setRead((old) => {
      const next = new Set(old)
      for (const one of ids) {
        if (on) next.add(one)
        else next.delete(one)
      }
      return next
    })
  }

  async function save(ids: string[]) {
    mark(ids, true)
    setUnsaved((old) => old.filter((one) => !ids.includes(one)))
    try {
      await quietRetry(() => onRead(ids))
    } catch {
      mark(ids, false)
      setUnsaved((old) => [...old, ...ids])
    }
  }

  function commit() {
    if (!held.length) return
    setHeld([])
    void save(held)
  }

  // Leaving the page does not lose what was marked.
  const flush = React.useEffectEvent(commit)
  React.useEffect(() => {
    const leave = () => flush()
    window.addEventListener("pagehide", leave)
    return () => {
      window.removeEventListener("pagehide", leave)
      leave()
      request.current?.abort()
    }
  }, [])

  function all() {
    if (held.length) {
      mark(held, false)
      setHeld([])
      return
    }
    const ids = fresh.map((notice) => notice.id)
    mark(ids, true)
    setHeld(ids)
    setUnsaved([])
  }

  function press(notice: Notice, event: React.MouseEvent<HTMLElement>) {
    if (!isRead(notice)) void save([notice.id])
    if (!notice.href || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    onNavigate?.(notice, event as React.MouseEvent<HTMLAnchorElement>)
    panel.current!.hidePopover()
  }

  /** The pressed button goes away, so the focus stays in the panel. */
  function again(run: () => Promise<void>) {
    panel.current!.focus()
    void run()
  }

  const waiting = needed && status !== "failed"

  return (
    <>
      <button
        type="button"
        {...props}
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-label={count ? `${label}, ${unreadText(count)}` : label}
        className={cn(
          "group relative grid size-10 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border outline-none select-none pointer-coarse:size-11",
          "transition-[background-color,scale] duration-150 ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
          className,
        )}
      >
        {/* It swings from the top, and the clapper follows. */}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5 origin-top transition-[rotate] duration-400 ease-spring group-hover:rotate-12 motion-reduce:transition-none motion-reduce:group-hover:rotate-0">
          <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 7.5H4c0-1 2-2.5 2-7.5z" />
          <path d="M10 20.5h4" className="transition-[translate] duration-400 ease-spring group-hover:-translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
        </svg>
        {count > 0 && (
          <span key={count} aria-hidden="true" className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[0.6875rem] leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-background transition-[scale] duration-400 ease-spring starting:scale-50 motion-reduce:transition-none">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        tabIndex={-1}
        aria-label={label}
        onToggle={(event) => {
          const next = event.newState === "open"
          setOpen(next)
          if (!next) commit()
        }}
        className={cn(
          // Hangs from the bell. A browser that cannot do that puts it in the middle.
          "fixed inset-0 m-auto h-fit w-[min(23rem,calc(100vw-1rem))] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline,bottom]",
          "overflow-hidden rounded-3xl border border-border bg-popover outline-none text-sm text-foreground shadow-xl shadow-black/5 transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        <div className="flex h-14 items-center justify-between gap-3 pr-3 pl-5">
          <h2 className="truncate text-base font-medium">{label}</h2>
          {/* The same button takes it back, so nobody has to look for it. */}
          {(held.length > 0 || fresh.length > 0) && (
            <button type="button" onClick={(event) => event.detail < 2 && all()} className={cn(small, "shrink-0", held.length ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
              {held.length ? undoText : readAllText}
              {/* This line is the timer. Hover or focus pauses it. */}
              {held.length > 0 && (
                <span
                  aria-hidden="true"
                  onAnimationEnd={commit}
                  style={{ animationDuration: `${undoFor}ms` }}
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left animate-undo-countdown bg-foreground/50 group-hover:[animation-play-state:paused] group-focus-visible:[animation-play-state:paused] motion-reduce:opacity-0"
                />
              )}
            </button>
          )}
        </div>

        {/* As tall while it loads as with a few in it. */}
        <div aria-busy={waiting || undefined} className="flex h-[min(20rem,calc(100dvh-12rem))] flex-col overflow-y-auto overscroll-contain px-2 pb-2">
          {items?.length ? (
            <ul className={cn("space-y-0.5 transition-opacity duration-300 motion-reduce:transition-none", waiting && "opacity-50")}>
              {items.map((notice) => {
                const done = isRead(notice)
                const Row = notice.href ? "a" : "button"
                return (
                  <li key={notice.id}>
                    <Row
                      {...(notice.href ? { href: notice.href } : { type: "button" as const })}
                      onClick={(event: React.MouseEvent<HTMLElement>) => press(notice, event)}
                      className="flex w-full cursor-pointer items-start gap-3 rounded-2xl p-3 text-left outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      {notice.icon && <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-foreground [&>svg]:size-4">{notice.icon}</span>}
                      <span className="min-w-0 flex-1">
                        <span className={cn("line-clamp-2 wrap-anywhere transition-colors duration-300", done ? "text-muted-foreground" : "font-medium")}>{notice.title}</span>
                        {notice.text && <span className="mt-0.5 line-clamp-2 wrap-anywhere text-muted-foreground">{notice.text}</span>}
                        {notice.time && <span className="mt-1 block text-xs text-muted-foreground">{notice.time}</span>}
                      </span>
                      <span className="mt-1.5 size-2 shrink-0">
                        <span aria-hidden="true" className={cn("block size-2 rounded-full bg-[#257de0] transition-[scale] duration-300 ease-out motion-reduce:transition-none", done && "scale-0")} />
                        {!done && <span className="sr-only">{newText}</span>}
                      </span>
                    </Row>
                  </li>
                )
              })}
            </ul>
          ) : waiting ? (
            <div aria-hidden="true">
              {["w-3/4", "w-1/2", "w-2/3", "w-3/5"].map((width) => (
                <div key={width} className="flex gap-3 p-3 motion-safe:animate-pulse">
                  <span className="size-9 shrink-0 rounded-full bg-secondary" />
                  <span className="flex-1 space-y-2 pt-1">
                    <span className={cn("block h-3 rounded-full bg-secondary", width)} />
                    <span className="block h-3 w-1/4 rounded-full bg-secondary" />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="m-auto max-w-60 p-4 text-center text-pretty text-muted-foreground">
              {status === "failed" ? (
                <>
                  <p>{errorText}</p>
                  <button type="button" onClick={() => again(fetchList)} className={cn(small, "mt-3 bg-secondary text-foreground hover:bg-accent")}>{retryText}</button>
                </>
              ) : (
                <>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 size-8">
                    <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 7.5H4c0-1 2-2.5 2-7.5zM10 20.5h4" />
                  </svg>
                  <p>{emptyText}</p>
                </>
              )}
            </div>
          )}
        </div>

        {(unsaved.length > 0 || (status === "failed" && !!items?.length)) && (
          <div className="flex min-h-12 items-center justify-between gap-3 border-t border-border py-1.5 pr-3 pl-5">
            <span className="text-muted-foreground">{unsaved.length ? saveErrorText : errorText}</span>
            <button type="button" onClick={() => again(unsaved.length ? () => save(unsaved) : fetchList)} className={cn(small, "shrink-0 bg-secondary text-foreground hover:bg-accent")}>{retryText}</button>
          </div>
        )}
      </div>
      <span role="status" className="sr-only">{unsaved.length ? saveErrorText : open && status === "failed" ? errorText : open && waiting ? loadingText : ""}</span>
    </>
  )
}
