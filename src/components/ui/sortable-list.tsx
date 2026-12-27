"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type SortableListItem = {
  id: string
  title: string
  description?: string
  /** Shown before the title. */
  icon?: React.ReactNode
}

export type SortableListProps = {
  label: string
  defaultItems: SortableListItem[]
  /** Saves the new order. Saves never overlap, and the last order wins. If it rejects it is tried once more, and then the rows go back. */
  onSave: (ids: string[]) => unknown
  handleText?: (title: string) => string
  hintText?: string
  liftedText?: (title: string, position: number, total: number) => string
  movedText?: (title: string, position: number, total: number) => string
  droppedText?: (title: string, position: number, total: number) => string
  cancelledText?: (title: string) => string
  savingText?: string
  savedText?: string
  errorText?: string
  retryText?: string
  className?: string
}

type Drag = { id: string; pointerId: number; y: number; dy: number; from: number; to: number; rows: { top: number; height: number }[] }

const SPRING = "cubic-bezier(0.34, 1.35, 0.64, 1)"

function move(ids: string[], from: number, to: number) {
  const next = ids.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/** Rows reordered by their handle, with a pointer or the keyboard. */
export function SortableList({
  label,
  defaultItems,
  onSave,
  handleText = (title) => `Reorder ${title}`,
  hintText = "Drag a handle, or press Space on it.",
  liftedText = (title, position, total) => `${title} lifted, position ${position} of ${total}. Arrows move, Space drops, Escape cancels.`,
  movedText = (title, position, total) => `${title}, position ${position} of ${total}`,
  droppedText = (title, position, total) => `${title} dropped at position ${position} of ${total}`,
  cancelledText = (title) => `${title} put back`,
  savingText = "Saving order",
  savedText = "Order saved",
  errorText = "Couldn’t save, so the order is back.",
  retryText = "Retry",
  className,
}: SortableListProps) {
  const [items] = React.useState(defaultItems)
  const [order, setOrder] = React.useState(() => defaultItems.map((item) => item.id))
  const [drag, setDrag] = React.useState<Drag | null>(null)
  // Lifted with the keyboard. `from` is where Escape goes back to.
  const [held, setHeld] = React.useState<{ id: string; from: string[] } | null>(null)
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved" | "error">("idle")
  const [said, setSaid] = React.useState("")
  const list = React.useRef<HTMLUListElement>(null)
  const saved = React.useRef(order)
  const queued = React.useRef<string[]>(undefined)
  const failed = React.useRef<string[]>(undefined)
  const busy = React.useRef(false)
  const tops = React.useRef<Map<Element, number>>(undefined)
  const hintId = React.useId()

  /** Remembers where the rows are seen, so the next render can glide them from there. */
  function snapshot() {
    const middle = (row: Element) => row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2
    tops.current = new Map(Array.from(list.current?.children ?? [], (row) => [row, middle(row)]))
  }

  React.useLayoutEffect(() => {
    const before = tops.current
    tops.current = undefined
    if (!before || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    for (const [row, old] of before) {
      const box = row.getBoundingClientRect()
      const delta = old - box.top - box.height / 2
      if (Math.abs(delta) > 1) row.animate([{ translate: `0 ${delta}px` }, { translate: "0 0" }], { duration: 400, easing: SPRING })
    }
  })

  // React may move the focused row, which drops the focus.
  React.useLayoutEffect(() => {
    if (held) list.current?.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(held.id)}"]`)?.focus()
  }, [held, order])

  async function save(ids: string[]) {
    queued.current = ids
    if (busy.current) return
    busy.current = true
    setStatus("saving")
    while (queued.current) {
      const next: string[] = queued.current
      queued.current = undefined
      try {
        await quietRetry(() => onSave(next))
        saved.current = next
      } catch {
        // A newer order is waiting: it replaces the one that failed.
        if (queued.current) continue
        busy.current = false
        failed.current = next
        snapshot()
        setHeld(null)
        setDrag(null)
        setOrder(saved.current)
        setStatus("error")
        return
      }
    }
    busy.current = false
    setStatus("saved")
  }

  const title = (id: string) => items.find((item) => item.id === id)!.title

  function drop(next: string[], id: string, before: string[]) {
    setSaid(droppedText(title(id), next.indexOf(id) + 1, next.length))
    if (next.join("\n") !== before.join("\n")) void save(next)
  }

  function lift(id: string) {
    setHeld({ id, from: order })
    setSaid(liftedText(title(id), order.indexOf(id) + 1, order.length))
  }

  function release() {
    if (!held) return
    setHeld(null)
    drop(order, held.id, held.from)
  }

  function cancel() {
    const id = held?.id ?? drag?.id
    if (!id) return
    snapshot()
    if (held) setOrder(held.from)
    setHeld(null)
    setDrag(null)
    setSaid(cancelledText(title(id)))
  }

  function endDrag() {
    if (!drag) return
    snapshot()
    const next = move(order, drag.from, drag.to)
    setOrder(next)
    setDrag(null)
    drop(next, drag.id, order)
  }

  function retry() {
    const ids = failed.current!
    list.current?.focus({ preventScroll: true })
    snapshot()
    setOrder(ids)
    void save(ids)
  }

  /** Where a row would end up if the dragged one were dropped now. */
  function position(index: number) {
    if (!drag) return index
    const { from, to } = drag
    if (index === from) return to
    return index - (index > from && index <= to ? 1 : 0) + (index < from && index >= to ? 1 : 0)
  }

  /** How far a row steps aside for the dragged one. */
  function shift(index: number) {
    if (!drag) return 0
    const { from, to, rows, dy } = drag
    if (index === from) return dy
    const step = rows[from]!.height + (rows.length > 1 ? rows[1]!.top - rows[0]!.top - rows[0]!.height : 0)
    if (index > from && index <= to) return -step
    if (index < from && index >= to) return step
    return 0
  }

  return (
    <div className={cn("w-full text-sm", className)}>
      <ul ref={list} tabIndex={-1} aria-label={label} className="relative flex flex-col gap-2 rounded-xl outline-none">
        {order.map((id, index) => {
          const item = items.find((other) => other.id === id)!
          const dragged = drag?.id === id
          const lifted = dragged || held?.id === id
          return (
            <li key={id} style={{ translate: `0 ${shift(index)}px` }} className={cn("relative", lifted && "z-10", drag && !dragged && "transition-[translate] duration-400 ease-spring motion-reduce:transition-none")}>
              <div
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border border-input bg-card py-2 pr-4 pl-1.5 shadow-xs transition-[scale,rotate,box-shadow,border-color] duration-400 ease-spring motion-reduce:transition-none",
                  lifted && "scale-[1.03] -rotate-[1.5deg] border-ring/50 shadow-lg motion-reduce:scale-100 motion-reduce:rotate-0",
                )}
              >
                <button
                  type="button"
                  data-id={id}
                  aria-label={handleText(item.title)}
                  aria-describedby={hintId}
                  aria-pressed={lifted}
                  onPointerDown={(event) => {
                    if (event.button !== 0 || drag) return
                    release()
                    event.currentTarget.focus()
                    event.currentTarget.setPointerCapture(event.pointerId)
                    const rows = Array.from(list.current!.children as HTMLCollectionOf<HTMLElement>, (row) => ({ top: row.offsetTop, height: row.offsetHeight }))
                    setDrag({ id, pointerId: event.pointerId, y: event.clientY, dy: 0, from: index, to: index, rows })
                  }}
                  onPointerMove={(event) => {
                    if (drag?.id !== id || drag.pointerId !== event.pointerId) return
                    const { rows, from } = drag
                    const row = rows[from]!
                    const last = rows.at(-1)!
                    const dy = Math.min(Math.max(event.clientY - drag.y, rows[0]!.top - row.top), last.top + last.height - row.top - row.height)
                    // A neighbour gives way once the leading edge passes its middle.
                    const to = rows.reduce((at, other, i) => {
                      const middle = other.top + other.height / 2
                      if (i > from && row.top + row.height + dy > middle) return at + 1
                      if (i < from && row.top + dy < middle) return at - 1
                      return at
                    }, from)
                    setDrag({ ...drag, dy, to })
                  }}
                  onPointerUp={(event) => {
                    if (drag?.pointerId === event.pointerId) endDrag()
                  }}
                  onPointerCancel={cancel}
                  onClick={(event) => {
                    // Screen readers click without a pointer or key press.
                    if (event.detail !== 0) return
                    if (held?.id === id) release()
                    else lift(id)
                  }}
                  onKeyDown={(event) => {
                    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
                    if (event.key === " " || event.key === "Enter") {
                      event.preventDefault()
                      if (event.repeat || drag) return
                      if (held?.id === id) release()
                      else lift(id)
                    } else if (event.key === "Escape" && (held || drag)) {
                      event.preventDefault()
                      event.stopPropagation()
                      cancel()
                    } else if (step && held?.id === id) {
                      event.preventDefault()
                      const to = index + step
                      if (to < 0 || to >= order.length) return
                      snapshot()
                      setOrder(move(order, index, to))
                      setSaid(movedText(item.title, to + 1, order.length))
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === " ") event.preventDefault()
                  }}
                  onBlur={release}
                  className={cn(
                    "grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground outline-none transition-colors duration-150 select-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11",
                    lifted && "cursor-grabbing text-primary hover:text-primary",
                  )}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4">
                    <path d="M9 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm-6 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />
                  </svg>
                </button>
                {item.icon && <span aria-hidden="true" className="shrink-0 text-muted-foreground">{item.icon}</span>}
                <span className="min-w-0 flex-1 select-none">
                  <span className="block truncate font-medium">{item.title}</span>
                  {item.description && <span className="block truncate text-muted-foreground">{item.description}</span>}
                </span>
                <span aria-hidden="true" className="shrink-0 text-muted-foreground tabular-nums">{position(index) + 1}</span>
              </div>
            </li>
          )
        })}
      </ul>

      {/* Fixed height, so nothing moves when the message changes. */}
      <div className="mt-3 flex min-h-11 items-center justify-between gap-3 pl-1">
        <p key={status} className={cn("flex min-w-0 items-center gap-2 text-muted-foreground transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[3px]", status === "saving" && "delay-150")}>
          {status === "saving" && <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className="animate-spin motion-reduce:animate-none" />}
          {status === "saved" && <Icon path="M4 12l5 5L20 6" />}
          {status === "idle" ? hintText : status === "saving" ? savingText : status === "saved" ? savedText : errorText}
        </p>
        {status === "error" && (
          <button type="button" onClick={retry} className="h-10 shrink-0 cursor-pointer rounded-lg border border-input bg-card px-4 font-medium shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11">
            {retryText}
          </button>
        )}
      </div>
      <span id={hintId} hidden>{hintText}</span>
      <span role="status" className="sr-only">{said}</span>
      <span role="status" className="sr-only">{status === "saved" ? savedText : ""}</span>
      <span role="alert" className="sr-only">{status === "error" ? errorText : ""}</span>
    </div>
  )
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}
