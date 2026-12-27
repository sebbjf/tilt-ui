"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type LoadMorePage<Item, Cursor = string> = {
  items: Item[]
  /** Passed to the next call. Leave it out, or null, on the last page. */
  next?: Cursor | null
}

export type LoadMoreProps<Item, Cursor = string> = {
  label: string
  /** Gets no cursor for the first page. If it rejects it is tried once more before the person hears about it. */
  loadPage: (cursor: Cursor | undefined, options: { signal: AbortSignal }) => Promise<LoadMorePage<Item, Cursor>>
  renderItem: (item: Item) => React.ReactNode
  getKey: (item: Item) => React.Key
  /** Also loads when the end comes into view. */
  auto?: boolean
  /** Height of the skeleton rows in px, until a real row can be measured. */
  rowHeight?: number
  skeletonCount?: number
  moreText?: string
  loadingText?: string
  retryText?: string
  errorText?: string
  endText?: string
  emptyText?: string
  loadedText?: (count: number) => string
  className?: string
}

type State<Item, Cursor> = {
  items: Item[]
  next?: Cursor | null
  status: "loading" | "idle" | "error" | "done"
  /** Where the last page starts. */
  from: number
}

const STAGGER = 60

/** A list that fetches page after page. Change its key to start over. */
export function LoadMore<Item, Cursor = string>({
  label,
  loadPage,
  renderItem,
  getKey,
  auto = false,
  rowHeight = 57,
  skeletonCount = 3,
  moreText = "Load more",
  loadingText = "Loading",
  retryText = "Retry",
  errorText = "Couldn’t load more.",
  endText = "You’ve reached the end",
  emptyText = "Nothing here yet",
  loadedText = (count) => `${count} more loaded`,
  className,
}: LoadMoreProps<Item, Cursor>) {
  const [{ items, next, status, from }, setState] = React.useState<State<Item, Cursor>>({ items: [], status: "loading", from: 0 })
  const [height, setHeight] = React.useState(rowHeight)
  const request = React.useRef<AbortController>(undefined)
  const list = React.useRef<HTMLUListElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const footer = React.useRef<HTMLDivElement>(null)
  // Set by a press, so only then does the focus follow the new rows.
  const pressed = React.useRef(false)
  const latest = React.useRef(loadPage)

  React.useEffect(() => {
    latest.current = loadPage
  })

  function load(cursor?: Cursor) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    const row = list.current?.querySelector<HTMLElement>("li[data-row]:last-of-type")
    if (row) setHeight(row.offsetHeight)
    setState((state) => ({ ...state, status: "loading" }))
    const settle = (change: (state: State<Item, Cursor>) => State<Item, Cursor>) => {
      if (controller.signal.aborted) return
      request.current = undefined
      setState(change)
    }
    quietRetry(() => latest.current(cursor, { signal: controller.signal }), controller.signal).then(
      (page) => settle((state) => ({ items: [...state.items, ...page.items], next: page.next, status: page.next == null ? "done" : "idle", from: state.items.length })),
      () => settle((state) => ({ ...state, status: "error" })),
    )
  }

  React.useEffect(() => {
    load()
    return () => {
      request.current?.abort()
      request.current = undefined
    }
  }, [])

  // The new rows come out of their skeletons, one after another.
  React.useLayoutEffect(() => {
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>("li[data-row]") ?? []).slice(from)
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    rows.forEach((row, index) => {
      const timing = { duration: 400, delay: index * STAGGER, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" } as const
      row.firstElementChild?.animate([{ opacity: 0, transform: "translateY(10px)", filter: "blur(4px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], timing)
      row.lastElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], timing)
    })
  }, [items.length, from])

  // After a press the focus goes on to what arrived, even if that is only the end.
  React.useLayoutEffect(() => {
    if (!pressed.current || status === "loading") return
    pressed.current = false
    if (status === "error") return
    // Only if the person is still where they pressed.
    if (document.activeElement !== button.current && document.activeElement !== document.body) return
    ;(list.current?.querySelectorAll<HTMLElement>("li[data-row]")[from] ?? footer.current)?.focus()
  }, [status, from])

  // Observed again after each page, so a short one is followed by the next.
  React.useEffect(() => {
    if (!auto || status !== "idle" || !footer.current) return
    const seen = new IntersectionObserver(([entry]) => {
      if (entry!.isIntersecting) load(next ?? undefined)
    })
    seen.observe(footer.current)
    return () => seen.disconnect()
  }, [auto, status, next])

  const loading = status === "loading"
  const empty = status === "done" && items.length === 0

  return (
    <div className={cn("w-full text-sm", className)}>
      <ul
        ref={list}
        aria-label={label}
        aria-busy={loading || undefined}
        className={cn("divide-y overflow-hidden rounded-xl border border-input bg-card shadow-xs", !items.length && !loading && !empty && "hidden", empty && "border-dashed bg-transparent shadow-none")}
      >
        {items.map((item) => (
          <li key={getKey(item)} data-row tabIndex={-1} className="relative outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
            <div>{renderItem(item)}</div>
            <Skeleton className="absolute inset-0 opacity-0" />
          </li>
        ))}
        {/* Invisible for a moment, so a fast answer does not flash. */}
        {loading &&
          Array.from({ length: skeletonCount }, (_, index) => (
            <li key={`skeleton-${index}`} aria-hidden="true" style={{ height }} className="transition-opacity delay-150 duration-200 starting:opacity-0">
              <Skeleton className="h-full animate-pulse motion-reduce:animate-none" />
            </li>
          ))}
        {empty && <li className="py-8 text-center text-muted-foreground transition-opacity duration-300 starting:opacity-0">{emptyText}</li>}
      </ul>

      {!empty && (
        <div ref={footer} tabIndex={-1} className="flex min-h-16 flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 outline-none">
          {status === "done" ? (
            <p className="text-muted-foreground transition-opacity duration-300 starting:opacity-0">{endText}</p>
          ) : (
            <>
              {status === "error" && <p className="text-muted-foreground transition-opacity duration-300 starting:opacity-0">{errorText}</p>}
              <button
                ref={button}
                type="button"
                aria-disabled={loading || undefined}
                onClick={() => {
                  if (loading) return
                  pressed.current = true
                  load(next ?? undefined)
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-4 font-medium shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] aria-disabled:cursor-default motion-reduce:active:scale-100 pointer-coarse:h-11"
              >
                {loading && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="size-4 animate-spin transition-opacity delay-150 starting:opacity-0 motion-reduce:animate-none">
                    <path d="M21 12a9 9 0 1 1-6.2-8.56" />
                  </svg>
                )}
                {loading ? loadingText : status === "error" ? retryText : moreText}
              </button>
            </>
          )}
        </div>
      )}
      <span role="status" className="sr-only">
        {loading ? loadingText : status === "error" ? "" : empty ? emptyText : from === 0 ? "" : `${loadedText(items.length - from)}${status === "done" ? `. ${endText}` : ""}`}
      </span>
      <span role="alert" className="sr-only">{status === "error" ? errorText : ""}</span>
    </div>
  )
}

function Skeleton({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none flex items-center gap-3 px-3.5", className)}>
      <span className="size-8 shrink-0 rounded-full bg-muted" />
      <span className="flex-1 space-y-2">
        <span className="block h-2.5 w-2/5 rounded-full bg-muted" />
        <span className="block h-2.5 w-3/5 rounded-full bg-muted" />
      </span>
    </span>
  )
}
