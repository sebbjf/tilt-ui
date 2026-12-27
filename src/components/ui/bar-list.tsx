"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { useSmoothList } from "@/hooks/use-smooth-list"
import { cn } from "@/lib/utils"

export type BarItem = {
  id: string
  label: string
  value: number
  /** Turns the row into a link. */
  href?: string
}

export type BarListProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What is ranked. */
  label: string
  /** Gets the rows, in any order. If it rejects it is tried once more, and then the list offers to try again. */
  load: (signal: AbortSignal) => Promise<BarItem[]>
  /** Change it to load again. The rows that were there glide to their new place. */
  loadKey?: string | number
  /** How many rows before the button that shows the rest. */
  limit?: number
  formatValue?: (value: number) => string
  showAllText?: (count: number) => string
  showLessText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

const button = "cursor-pointer rounded-lg font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The most seen, sold or visited, from more to less, each with its bar behind. */
export function BarList({
  label,
  load,
  loadKey = "",
  limit = 5,
  formatValue = (value) => value.toLocaleString("en"),
  showAllText = (count) => `Show all ${count}`,
  showLessText = "Show less",
  emptyText = "Nothing to rank yet.",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: BarListProps) {
  const id = React.useId()
  const [attempt, setAttempt] = React.useState(0)
  const [shown, setShown] = React.useState<{ run: string; turn: number; items: BarItem[] }>()
  const [failedRun, setFailedRun] = React.useState<string>()
  const [all, setAll] = React.useState(false)
  const list = React.useRef<HTMLUListElement>(null)

  const run = `${attempt} ${loadKey}`
  const failed = failedRun === run
  const waiting = !failed && shown?.run !== run

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (items) => controller.signal.aborted || setShown((old) => ({ run, turn: (old?.turn ?? 0) + 1, items: items.toSorted((a, b) => b.value - a.value) })),
      () => controller.signal.aborted || setFailedRun(run),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [run])

  // The hook looks again when its number changes. This one changes with every load and every unfold, so a new order glides too.
  useSmoothList(list, (shown?.turn ?? 0) * 2 + Number(all))

  const items = shown?.items ?? []
  const highest = Math.max(0, ...items.map((item) => item.value))
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0)
  const share = (value: number) => (total && value > 0 ? (value / total < 0.01 ? "<1%" : `${Math.round((value / total) * 100)}%`) : "0%")

  return (
    <section {...props} tabIndex={-1} aria-label={label} aria-busy={waiting || undefined} className={cn("w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <div className="flex min-h-5 flex-wrap items-baseline justify-between gap-x-4 text-sm text-muted-foreground">
        <p>{label}</p>
        {failed && (
          <p role="alert">
            {errorText}{" "}
            <button
              type="button"
              onClick={(event) => {
                // This button goes away, so the focus waits on the card.
                event.currentTarget.closest("section")?.focus({ preventScroll: true })
                setAttempt(attempt + 1)
              }}
              className={cn(button, "underline underline-offset-4 pointer-coarse:py-3")}
            >
              {retryText}
            </button>
          </p>
        )}
      </div>

      <ul ref={list} id={id} aria-label={label} className={cn("relative mt-3 text-sm transition-opacity duration-300", shown && (waiting || failed) && "opacity-40")}>
        {!shown && Array.from({ length: limit }, (_, i) => (
          <li key={` ${i}`} aria-hidden="true" className="flex h-10 items-center pointer-coarse:h-11">
            <span style={{ width: `${70 - (i * 45) / limit}%` }} className={cn("h-8 rounded-lg bg-secondary/70", waiting && "motion-safe:animate-pulse")} />
          </li>
        ))}
        {items.slice(0, all ? undefined : limit).map((item) => (
          <li key={item.id} className="group relative flex h-10 items-center gap-3 rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:h-11">
            {/* The bar and the label share one place. */}
            <span className="grid h-8 min-w-0 flex-1 items-center">
              <span
                aria-hidden="true"
                style={{ width: `${highest ? (Math.max(0, item.value) / highest) * 100 : 0}%` }}
                className="col-start-1 row-start-1 h-full rounded-lg bg-[#257de0]/15 transition-[width,background-color] duration-500 ease-out group-hover:bg-[#257de0]/28 motion-reduce:transition-none dark:bg-[#257de0]/30 dark:group-hover:bg-[#257de0]/45 starting:w-0!"
              />
              {item.href ? (
                // The whole row is the link.
                <a href={item.href} title={item.label} className="col-start-1 row-start-1 truncate px-2.5 outline-none group-hover:underline group-hover:underline-offset-4 before:absolute before:inset-0">
                  {item.label}
                </a>
              ) : (
                <span title={item.label} className="col-start-1 row-start-1 truncate px-2.5">{item.label}</span>
              )}
            </span>
            <span className="font-medium whitespace-nowrap tabular-nums">{formatValue(item.value)}</span>
            <span className="w-9 shrink-0 text-right text-muted-foreground tabular-nums">{share(item.value)}</span>
          </li>
        ))}
      </ul>
      {shown && !items.length && <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>}
      {/* Its room is kept while loading, since most lists are longer than what they show. */}
      {(!shown || items.length > limit) && (
        <div className="mt-2 h-8 pointer-coarse:h-11">
          {shown && (
            <button type="button" aria-expanded={all} aria-controls={id} onClick={() => setAll(!all)} className={cn(button, "flex h-full w-full items-center justify-center gap-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground")}>
              {all ? showLessText : showAllText(items.length)}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={cn("size-3.5 transition-[rotate] duration-400 ease-spring motion-reduce:transition-none", all && "rotate-180")}><path d="m6 9 6 6 6-6" /></svg>
            </button>
          )}
        </div>
      )}
    </section>
  )
}
