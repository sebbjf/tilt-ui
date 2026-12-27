"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type BoardColumn = {
  id: string
  title: string
  /** Any CSS colour, for the dot before the title. */
  color?: string
  /** With this many cards it is full and takes no more. */
  limit?: number
}

export type BoardCard = {
  id: string
  /** The id of the column it starts in. */
  column: string
  title: string
  description?: string
  /** At the foot of the card, such as who has it or when it is due. */
  meta?: React.ReactNode
}

export type BoardMove = {
  id: string
  /** The column it goes to. */
  to: string
  /** Its place there, from 0, once it has moved. */
  index: number
}

export type BoardViewProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Names the board for screen readers. */
  label: string
  columns: BoardColumn[]
  /** The cards at the start, in order. Change the key to load others. */
  defaultCards: BoardCard[]
  /** Saves one move. Moves are sent one after another. If one rejects it is tried once more, and then the card goes back. */
  onMove: (move: BoardMove) => unknown
  countText?: (count: number, limit?: number) => string
  fullText?: string
  emptyText?: string
  handleText?: (title: string) => string
  /** Tells screen readers how to use the handle. */
  hintText?: string
  /** Read out while a card moves. */
  spokenText?: (what: "lifted" | "moved" | "dropped" | "cancelled", title: string, column: string, position: number, total: number) => string
  /** Gets the titles of the cards that went back. */
  errorText?: (titles: string[]) => string
  retryText?: string
}

type Layout = Record<string, string[]>
type Point = { x: number; y: number }

const GAP = 8
/** How far the mouse goes before a press becomes a drag. */
const SLOP = 4
/** How near the side the pointer has to be for the board to scroll. */
const EDGE = 40
const SPRING = "cubic-bezier(0.34, 1.35, 0.64, 1)"

function apply(layout: Layout, { id, to, index }: BoardMove): Layout {
  const next = Object.fromEntries(Object.entries(layout).map(([column, ids]) => [column, ids.filter((other) => other !== id)]))
  next[to] = (next[to] ?? []).toSpliced(index, 0, id)
  return next
}

const columnOf = (layout: Layout, id: string) => Object.keys(layout).find((column) => layout[column]!.includes(id))!
const middle = (box: DOMRect): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
const all = (root: HTMLElement, selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector))

/** Columns of cards. Drag one by any part of it, or lift it with the keyboard. */
export function BoardView({
  label,
  columns,
  defaultCards,
  onMove,
  countText = (count, limit) => (limit === undefined ? `${count}` : `${count} of ${limit}`),
  fullText = "Full",
  emptyText = "Nothing here",
  handleText = (title) => `Move ${title}`,
  hintText = "Press Space to lift it, the arrows to move it and Space again to drop it. Escape puts it back.",
  spokenText = (what, title, column, position, total) => (what === "cancelled" ? `${title} put back` : `${title} ${what}. ${column}, position ${position} of ${total}`),
  errorText = (titles) => (titles.length === 1 ? `“${titles[0]}” couldn’t move, so it is back.` : `${titles.length} cards couldn’t move, so they are back.`),
  retryText = "Try again",
  className,
  ...props
}: BoardViewProps) {
  const hintId = React.useId()
  const [cards] = React.useState(() => new Map(defaultCards.map((card) => [card.id, card])))
  // What the server has, and what is still on its way there. On screen it is one on top of the other, so a move that fails only has to leave the queue.
  const [saved, setSaved] = React.useState<Layout>(() => Object.fromEntries(columns.map((column) => [column.id, defaultCards.filter((card) => card.column === column.id).map((card) => card.id)])))
  const [queue, setQueue] = React.useState<BoardMove[]>([])
  const [failed, setFailed] = React.useState<BoardMove[]>([])
  /** The card in the air, and where it would land. */
  const [lifted, setLifted] = React.useState<BoardMove & { by: "pointer" | "keys" }>()
  const [said, setSaid] = React.useState("")

  const root = React.useRef<HTMLDivElement>(null)
  const scroller = React.useRef<HTMLDivElement>(null)
  const ghost = React.useRef<HTMLDivElement>(null)
  const pressed = React.useRef<{ id: string; pointerId: number; start: Point; at: Point; grab: Point; width: number }>(undefined)
  const before = React.useRef<{ places: Map<string, Point>; focused?: string }>(undefined)
  const line = React.useRef<Promise<void>>(Promise.resolve())
  const latest = React.useRef(onMove)

  React.useEffect(() => {
    latest.current = onMove
  })

  const settled = queue.reduce(apply, saved)
  const layout = lifted ? apply(settled, lifted) : settled
  const dragging = lifted?.by === "pointer"
  const titleOf = (id: string) => cards.get(id)!.title

  function isFull(column: BoardColumn, id: string) {
    const ids = settled[column.id] ?? []
    return column.limit !== undefined && !ids.includes(id) && ids.length >= column.limit
  }

  function say(what: "lifted" | "moved" | "dropped" | "cancelled", { id, to, index }: BoardMove, shown: Layout) {
    setSaid(spokenText(what, titleOf(id), columns.find((column) => column.id === to)!.title, index + 1, shown[to]!.length))
  }

  /** Remembers where the cards are seen, so the next render can glide them from there. */
  function snapshot() {
    const places = new Map(all(root.current!, "[data-card]").map((card) => [card.dataset.card!, middle(card.getBoundingClientRect())]))
    const focused = document.activeElement?.closest<HTMLElement>("[data-card]")
    before.current = { places, focused: focused && root.current!.contains(focused) ? focused.dataset.card : undefined }
  }

  React.useLayoutEffect(() => {
    const old = before.current
    before.current = undefined
    if (!old) return
    // A card that changes column is a new element: the focus follows it.
    if (old.focused) {
      const card = root.current!.querySelector<HTMLElement>(`[data-card="${CSS.escape(old.focused)}"]`)
      if (card && !card.contains(document.activeElement)) card.querySelector<HTMLElement>("[data-handle]")!.focus({ preventScroll: true })
      if (lifted?.by === "keys") card?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" })
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    for (const card of all(root.current!, "[data-card]")) {
      const from = old.places.get(card.dataset.card!)
      card.getAnimations().find((one) => one.id === "glide")?.cancel()
      if (!from) continue
      const to = middle(card.getBoundingClientRect())
      const x = from.x - to.x
      const y = from.y - to.y
      if (Math.hypot(x, y) > 1) card.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { id: "glide", duration: 400, easing: SPRING })
    }
  })

  async function send(move: BoardMove) {
    try {
      await quietRetry(() => latest.current(move))
      setSaved((old) => apply(old, move))
      setFailed((old) => old.filter((other) => other.id !== move.id))
    } catch {
      if (root.current) snapshot()
      setFailed((old) => [...old.filter((other) => other.id !== move.id), move])
    }
    setQueue((old) => old.filter((other) => other !== move))
  }

  // One after another, so the server sees them in the order they were made.
  function enqueue(moves: BoardMove[]) {
    setQueue((old) => [...old, ...moves])
    setFailed((old) => old.filter((other) => !moves.some((move) => move.id === other.id)))
    for (const move of moves) line.current = line.current.then(() => send(move))
  }

  function drop() {
    if (!lifted) return
    const { by, ...move } = lifted
    snapshot()
    if (by === "pointer") before.current!.places.set(move.id, middle(ghost.current!.getBoundingClientRect()))
    pressed.current = undefined
    setLifted(undefined)
    say("dropped", move, layout)
    if (settled[move.to]!.indexOf(move.id) !== move.index) enqueue([move])
  }

  function cancel() {
    pressed.current = undefined
    if (!lifted) return
    snapshot()
    if (lifted.by === "pointer") before.current!.places.set(lifted.id, middle(ghost.current!.getBoundingClientRect()))
    setLifted(undefined)
    say("cancelled", lifted, layout)
  }

  /** Puts the copy under the pointer, and finds the place it would fall into. */
  function aim() {
    const held = pressed.current
    if (!held || !lifted) return
    const left = held.at.x - held.grab.x
    const top = held.at.y - held.grab.y
    ghost.current!.style.width = `${held.width}px`
    ghost.current!.style.left = `${left}px`
    ghost.current!.style.top = `${top}px`

    const away = (list: HTMLElement) => {
      const box = list.getBoundingClientRect()
      return Math.max(box.left - held.at.x, held.at.x - box.right, 0)
    }
    const list = all(root.current!, "[data-column]").reduce((best, other) => (away(other) < away(best) ? other : best))
    const column = columns.find((one) => one.id === list.dataset.column)!
    if (isFull(column, held.id)) return

    // The tops of every free place, as if the card were not there. The nearest one wins.
    // From the layout and not from what is seen, so cards that are still gliding do not count.
    let place = list.getBoundingClientRect().top
    let index = 0
    let nearest = Math.abs(top - place)
    all(list, "[data-card]").filter((card) => card.dataset.card !== held.id).forEach((card, i) => {
      place += card.offsetHeight + GAP
      if (Math.abs(top - place) >= nearest) return
      nearest = Math.abs(top - place)
      index = i + 1
    })
    if (column.id === lifted.to && index === lifted.index) return
    snapshot()
    setLifted({ ...lifted, to: column.id, index })
  }

  const step = React.useEffectEvent(() => {
    const row = scroller.current!
    const box = row.getBoundingClientRect()
    const x = pressed.current?.at.x
    if (x === undefined) return
    const by = x < box.left + EDGE ? -9 : x > box.right - EDGE ? 9 : 0
    if (!by) return
    row.scrollBy({ left: by, behavior: "instant" })
    aim()
  })
  const escape = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape") return
    event.preventDefault()
    cancel()
  })
  const place = React.useEffectEvent(() => aim())
  // The copy is in the top layer, so the board cannot cut it off.
  // ponytail: only scrolls sideways while dragging. The wheel and the keyboard reach the rest of a column taller than the screen.
  React.useLayoutEffect(() => {
    if (!dragging) return
    ghost.current!.showPopover()
    place()
    let frame = requestAnimationFrame(function loop() {
      step()
      frame = requestAnimationFrame(loop)
    })
    const onKey = (event: KeyboardEvent) => escape(event)
    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
    }
  }, [dragging])

  function onPointerDown(event: React.PointerEvent<HTMLElement>, id: string) {
    const target = event.target as HTMLElement
    // A mouse can grab the whole card. A finger needs the handle, or it could not scroll.
    if (event.button !== 0 || pressed.current || (!target.closest("[data-handle]") && (event.pointerType !== "mouse" || target.closest("a, button, input, select, textarea, label")))) return
    const box = event.currentTarget.getBoundingClientRect()
    const at = { x: event.clientX, y: event.clientY }
    pressed.current = { id, pointerId: event.pointerId, start: at, at, grab: { x: at.x - box.x, y: at.y - box.y }, width: box.width }
  }

  function onPointerMove(event: React.PointerEvent) {
    const held = pressed.current
    if (held?.pointerId !== event.pointerId) return
    // Let go outside, before the drag began.
    if (!event.buttons) return cancel()
    held.at = { x: event.clientX, y: event.clientY }
    if (dragging) return aim()
    if (Math.hypot(held.at.x - held.start.x, held.at.y - held.start.y) < SLOP) return
    // The board, because the card itself is made again when it changes column.
    event.currentTarget.setPointerCapture(event.pointerId)
    const to = columnOf(settled, held.id)
    const move = { id: held.id, to, index: settled[to]!.indexOf(held.id) }
    setLifted({ ...move, by: "pointer" })
    say("lifted", move, settled)
  }

  function onKeyDown(event: React.KeyboardEvent, id: string) {
    const mine = lifted?.by === "keys" && lifted.id === id ? lifted : undefined
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (!event.repeat && !dragging) toggle(id)
      return
    }
    if (!mine) return
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      return cancel()
    }
    const down = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!down && !side) return
    event.preventDefault()
    let { to, index } = mine
    if (down) {
      index += down
      if (index < 0 || index >= layout[to]!.length) return
    } else {
      // The next one with room, past any that are full.
      let at = columns.findIndex((column) => column.id === to) + side!
      while (columns[at] && isFull(columns[at]!, id)) at += side!
      if (!columns[at]) return
      to = columns[at]!.id
      index = Math.min(index, layout[to]?.length ?? 0)
    }
    const next = { id, to, index }
    snapshot()
    setLifted({ ...next, by: "keys" })
    say("moved", next, apply(settled, next))
  }

  function toggle(id: string) {
    if (lifted?.id === id) return drop()
    const to = columnOf(settled, id)
    const move = { id, to, index: settled[to]!.indexOf(id) }
    setLifted({ ...move, by: "keys" })
    say("lifted", move, settled)
  }

  function retry() {
    // The pressed button is going away.
    scroller.current!.focus({ preventScroll: true })
    snapshot()
    enqueue(failed)
  }

  const error = failed.length ? errorText(failed.map((move) => titleOf(move.id))) : ""

  return (
    <div
      {...props}
      ref={root}
      role="group"
      aria-label={label}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => {
        if (pressed.current?.pointerId !== event.pointerId) return
        if (dragging) drop()
        else pressed.current = undefined
      }}
      onPointerCancel={cancel}
      className={cn("w-full min-w-0 text-sm text-foreground", dragging && "cursor-grabbing", className)}
    >
      <div ref={scroller} tabIndex={-1} className={cn("flex gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-3xl pb-2 outline-none", !dragging && "snap-x snap-proximity")}>
        {columns.map((column) => {
          const ids = layout[column.id] ?? []
          const full = lifted !== undefined && isFull(column, lifted.id)
          const over = column.limit !== undefined && ids.length > column.limit
          return (
            <section key={column.id} aria-label={column.title} className={cn("flex min-w-[min(15rem,85%)] flex-1 snap-start flex-col rounded-3xl bg-panel p-2 transition-[background-color,opacity] duration-200", lifted?.to === column.id && "bg-secondary", full && "opacity-50")}>
              <div className="flex h-9 items-center gap-2 px-2.5">
                {column.color && <span aria-hidden="true" style={{ backgroundColor: column.color }} className="size-2 shrink-0 rounded-full" />}
                <h3 className="min-w-0 flex-1 truncate font-medium">{column.title}</h3>
                <span className={cn("shrink-0 text-xs text-muted-foreground tabular-nums", over && "font-medium text-destructive")}>{full ? fullText : countText(ids.length, column.limit)}</span>
              </div>
              <div className="relative mt-1 flex min-h-20 flex-1 flex-col">
                <ul data-column={column.id} className="flex flex-1 flex-col gap-2">
                  {ids.map((id) => {
                    const card = cards.get(id)!
                    const up = lifted?.id === id
                    return (
                      <li
                        key={id}
                        data-card={id}
                        onPointerDown={(event) => onPointerDown(event, id)}
                        className={cn(
                          "relative rounded-2xl bg-card shadow-sm ring-1 shadow-black/5 ring-border transition-[box-shadow,scale] duration-200 ease-out select-none hover:shadow-md motion-reduce:transition-none pointer-fine:cursor-grab",
                          // The place it will fall into.
                          up && dragging && "bg-foreground/5 shadow-none ring-0 outline-2 -outline-offset-2 outline-input outline-dashed *:opacity-0 hover:shadow-none",
                          up && !dragging && "z-10 scale-[1.03] shadow-xl ring-ring hover:shadow-xl motion-reduce:scale-100",
                        )}
                      >
                        <Face card={card} />
                        <button
                          type="button"
                          data-handle
                          aria-label={handleText(card.title)}
                          aria-describedby={hintId}
                          aria-pressed={up}
                          onClick={(event) => {
                            // Screen readers click without a pointer or key press.
                            if (event.detail === 0) toggle(id)
                          }}
                          onKeyDown={(event) => onKeyDown(event, id)}
                          onKeyUp={(event) => {
                            if (event.key === " ") event.preventDefault()
                          }}
                          onBlur={() => lifted?.by === "keys" && drop()}
                          className="absolute top-1.5 right-1.5 grid size-8 cursor-grab touch-none place-items-center rounded-xl text-muted-foreground/60 outline-none transition-colors duration-150 hover:bg-secondary hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4">
                            <path d="M9 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm-6 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />
                          </svg>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {!ids.length && <p className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-muted-foreground">{emptyText}</p>}
              </div>
            </section>
          )
        })}
      </div>

      {error && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 px-2 text-muted-foreground transition-opacity duration-300 starting:opacity-0">
          {error}
          <button type="button" onClick={retry} className="cursor-pointer rounded py-1 font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">{retryText}</button>
        </p>
      )}

      {/* The copy that follows the pointer. */}
      {dragging && (
        <div ref={ghost} popover="manual" aria-hidden="true" className="pointer-events-none fixed inset-auto m-0 overflow-visible border-0 bg-transparent p-0 text-sm text-foreground">
          <div className="rotate-2 scale-[1.03] rounded-2xl bg-card shadow-xl ring-1 shadow-black/15 ring-border transition-[rotate,scale] duration-300 ease-spring motion-reduce:rotate-0 motion-reduce:transition-none starting:scale-100 starting:rotate-0">
            <Face card={cards.get(lifted.id)!} />
          </div>
        </div>
      )}
      <span id={hintId} hidden>{hintText}</span>
      <span role="status" className="sr-only">{said}</span>
      <span role="status" className="sr-only">{error}</span>
    </div>
  )
}

function Face({ card }: { card: BoardCard }) {
  return (
    <div className="p-3.5">
      <p className="pr-7 leading-5 font-medium wrap-anywhere pointer-coarse:pr-9">{card.title}</p>
      {card.description && <p className="mt-1 leading-5 text-muted-foreground wrap-anywhere">{card.description}</p>}
      {card.meta && <div className="mt-3 text-xs text-muted-foreground">{card.meta}</div>}
    </div>
  )
}
