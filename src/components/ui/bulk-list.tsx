"use client"

import * as React from "react"
import { useSmoothList } from "@/hooks/use-smooth-list"
import { cn } from "@/lib/utils"

export type BulkListItem = {
  id: string
  title: string
  description?: string
}

export type BulkListAction = {
  id: string
  label: string
  icon?: React.ReactNode
}

/** A row the action could not be done to, and why. */
export type BulkListFailure = { id: string; reason?: string }

export type BulkListProps = {
  label: string
  defaultItems: BulkListItem[]
  /** Each one takes the rows it is done to off the list. */
  actions?: BulkListAction[]
  /** Resolves with the rows that failed, or nothing if all went well. Rejecting means that every one failed. */
  onAction: (ids: string[], action: string) => Promise<BulkListFailure[] | void>
  selectAllText?: string
  selectedText?: (count: number) => string
  retryText?: string
  /** Announced when rows have gone. */
  doneText?: (count: number) => string
  /** Takes the place of the count after a failure. */
  failedText?: (count: number) => string
  /** On a row that failed without a reason. */
  reasonText?: string
  emptyText?: string
  className?: string
}

const archive: BulkListAction[] = [{ id: "archive", label: "Archive" }]

/** Rows to pick and act on together. What worked leaves, what did not stays picked and says why. */
export function BulkList({
  label,
  defaultItems,
  actions = archive,
  onAction,
  selectAllText = "Select all",
  selectedText = (count) => `${count} selected`,
  retryText = "Retry",
  doneText = (count) => `${count} done`,
  failedText = (count) => `${count} failed`,
  reasonText = "That didn’t work. Try again.",
  emptyText = "Nothing left here",
  className,
}: BulkListProps) {
  const uid = React.useId()
  const [items, setItems] = React.useState(defaultItems)
  const [selected, setSelected] = React.useState<string[]>([])
  const [running, setRunning] = React.useState<string>()
  // Why each row is still here. It stays until the next try.
  const [failures, setFailures] = React.useState<Record<string, string>>({})
  const [lastAction, setLastAction] = React.useState<string>()
  const [result, setResult] = React.useState("")
  const list = React.useRef<HTMLUListElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  // Where a range starts: the last row that was pressed.
  const anchor = React.useRef<string>(undefined)
  // The row to focus once the others have gone.
  const focusAt = React.useRef<number>(undefined)
  useSmoothList(list, items.length)

  const all = selected.length === items.length
  // Everything picked was refused before, so pressing again is a retry.
  const again = selected.length > 0 && selected.every((id) => Object.hasOwn(failures, id))

  React.useLayoutEffect(() => {
    const index = focusAt.current
    if (index === undefined) return
    focusAt.current = undefined
    const boxes = list.current?.querySelectorAll<HTMLInputElement>("li:not([inert]) input")
    ;(boxes?.[Math.min(index, boxes.length - 1)] ?? list.current)?.focus()
  }, [items])

  function pick(id: string, on: boolean, range: boolean) {
    const ids = items.map((item) => item.id)
    const from = range && anchor.current ? ids.indexOf(anchor.current) : -1
    const to = ids.indexOf(id)
    const changed = from < 0 ? [id] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
    anchor.current = id
    setResult("")
    // In the order of the list, whatever the order they were pressed in.
    setSelected(ids.filter((other) => (changed.includes(other) ? on : selected.includes(other))))
  }

  async function run(action: string) {
    if (running !== undefined || !selected.length) return
    const ids = selected
    setRunning(action)
    setLastAction(action)
    setResult("")
    let failed: BulkListFailure[]
    try {
      failed = (await onAction(ids, action)) ?? []
    } catch {
      failed = ids.map((id) => ({ id }))
    }
    const reasons = Object.fromEntries(failed.filter(({ id }) => ids.includes(id)).map(({ id, reason }) => [id, reason || reasonText]))
    const stay = ids.filter((id) => Object.hasOwn(reasons, id))
    const gone = ids.filter((id) => !Object.hasOwn(reasons, id))
    // With nothing left to retry the pressed button goes away: the focus moves to the row that takes their place.
    if (!stay.length && bar.current?.contains(document.activeElement)) focusAt.current = items.findIndex((item) => gone.includes(item.id))
    setItems((now) => now.filter((item) => !gone.includes(item.id)))
    setFailures((before) => ({ ...Object.fromEntries(Object.entries(before).filter(([id]) => !ids.includes(id))), ...reasons }))
    setSelected(stay)
    setRunning(undefined)
    setResult([gone.length && doneText(gone.length), stay.length && failedText(stay.length)].filter(Boolean).join(". "))
  }

  // Undoes the press altogether, the dash included.
  const hold = (event: React.MouseEvent) => {
    if (running !== undefined) event.preventDefault()
  }

  return (
    <div className={cn("flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-input bg-card text-sm shadow-xs", items.length === 0 && "border-dashed bg-transparent shadow-none", className)}>
      {/* The actions come into a bar that is always there, so no row moves. */}
      {items.length > 0 && (
        <div ref={bar} role="group" aria-label={label} className="flex h-13 shrink-0 items-center gap-1 border-b pr-2">
          <label className="relative flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-tl-xl pl-3.5 select-none has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset">
            <input
              type="checkbox"
              aria-label={selectAllText}
              checked={all}
              ref={(input) => {
                if (input) input.indeterminate = selected.length > 0 && !all
              }}
              onClick={hold}
              onChange={() => {
                setResult("")
                anchor.current = undefined
                setSelected(all ? [] : items.map((item) => item.id))
              }}
              className="sr-only"
            />
            <Box mark={all ? "check" : selected.length ? "dash" : undefined} />
            <span className={cn("truncate font-medium tabular-nums", !selected.length && "text-muted-foreground", again && "text-destructive")}>
              {again ? failedText(selected.length) : selected.length ? selectedText(selected.length) : selectAllText}
            </span>
          </label>
          {selected.length > 0 &&
            actions.map(({ id, label: name, icon }) => {
              const retry = again && id === lastAction
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={retry ? `${retryText}: ${name}` : undefined}
                  aria-disabled={running !== undefined || undefined}
                  onClick={() => run(id)}
                  className="relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 font-medium outline-none transition-[scale,background-color,opacity] duration-200 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] aria-disabled:cursor-default aria-disabled:hover:bg-transparent aria-disabled:active:scale-100 starting:opacity-0 motion-reduce:active:scale-100 pointer-coarse:h-11 [&_svg]:size-4"
                >
                  <span className={cn("inline-flex items-center gap-1.5 transition-opacity duration-200", running !== undefined && (running === id ? "opacity-0 delay-150" : "opacity-50"))}>
                    {icon && <span aria-hidden="true">{icon}</span>}
                    {retry ? retryText : name}
                  </span>
                  {/* Over the words, so the button keeps its width. */}
                  {running === id && (
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="absolute inset-0 m-auto animate-spin transition-opacity delay-150 starting:opacity-0 motion-reduce:animate-none">
                      <path d="M21 12a9 9 0 1 1-6.2-8.56" />
                    </svg>
                  )}
                </button>
              )
            })}
        </div>
      )}

      <ul ref={list} tabIndex={-1} aria-label={label} aria-busy={running !== undefined || undefined} className="relative min-h-0 flex-auto divide-y overflow-y-auto overscroll-contain outline-none">
        {items.map(({ id, title, description }) => {
          const on = selected.includes(id)
          const reason = Object.hasOwn(failures, id) ? failures[id] : undefined
          const line = reason ?? description
          return (
            <li
              key={id}
              className={cn(
                "relative flex min-h-13 items-center gap-3 px-3.5 py-2 transition-[background-color,opacity] duration-200 hover:bg-secondary/60",
                on && "bg-secondary hover:bg-secondary",
                reason && "bg-destructive/10 hover:bg-destructive/10",
                on && running !== undefined && "opacity-50 delay-150",
              )}
            >
              {/* It covers the row, so all of it can be pressed, and Shift works in every browser. A label ignores it in some. */}
              <input
                type="checkbox"
                aria-label={title}
                aria-describedby={line ? `${uid}${id}` : undefined}
                checked={on}
                onClick={hold}
                onChange={(event) => pick(id, !on, (event.nativeEvent as MouseEvent).shiftKey)}
                className="absolute inset-0 size-full cursor-pointer appearance-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              />
              <Box mark={on ? "check" : undefined} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{title}</span>
                {line && <span id={`${uid}${id}`} className={cn("block", reason ? "font-medium wrap-anywhere text-destructive" : "truncate text-muted-foreground")}>{line}</span>}
              </span>
            </li>
          )
        })}
        {items.length === 0 && <li key="empty" className="py-8 text-center text-muted-foreground transition-opacity duration-500 starting:opacity-0">{emptyText}</li>}
      </ul>
      <span role="status" className="sr-only">
        {result || (selected.length && running === undefined ? selectedText(selected.length) : "")}
      </span>
    </div>
  )
}

/** The square that is seen. The real checkbox is next to it. */
function Box({ mark }: { mark?: "check" | "dash" }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none grid size-[1.125rem] shrink-0 place-items-center rounded-[5px] border border-input transition-colors duration-150", mark ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>
      <svg viewBox="0 0 16 16" fill="none" className={cn("size-3 transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none", !mark && "scale-50 opacity-0")}>
        <path d={mark === "dash" ? "M3.5 8h9" : "M3 8.5l3.2 3L13 4.5"} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
