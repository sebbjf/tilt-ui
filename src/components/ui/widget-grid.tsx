"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type Widget = {
  id: string
  /** Names it while the grid is being edited. */
  title: string
  /** How many of the four columns it takes when the layout does not say. One if left out. */
  span?: number
  /** Brings its own card. */
  content: React.ReactNode
}

/** Plain data, so it can be saved as it is. */
export type WidgetLayout = { id: string; span: number; hidden?: boolean }[]

export type WidgetGridProps = Omit<React.ComponentProps<"div">, "children" | "onChange"> & {
  /** Names the grid for screen readers. */
  label: string
  widgets: Widget[]
  /** The saved layout. Widgets it does not know go last, and ids that are gone are left out. Change the key to load another. */
  defaultLayout?: WidgetLayout
  /** Saves the layout. If it rejects it is tried once more, and then the grid goes back. The signal aborts when a newer layout replaces this one. */
  onChange?: (layout: WidgetLayout, signal: AbortSignal) => unknown
  /** Lets the widgets be moved, resized and hidden. Their content cannot be used meanwhile. */
  editing?: boolean
  undoText?: string
  hideText?: string
  showText?: string
  handleText?: (title: string) => string
  sizeText?: (title: string) => string
  spanText?: (span: number) => string
  /** Under the grid while nothing is hidden, and read out on each handle. */
  hintText?: string
  hiddenText?: string
  /** Instead of the grid when every widget is hidden. */
  emptyText?: string
  /** Read out while a widget moves. */
  spokenText?: (what: "lifted" | "moved" | "dropped" | "cancelled" | "hidden" | "shown", title: string, position: number, total: number) => string
  errorText?: string
  retryText?: string
}

type Point = { x: number; y: number }
type Box = Point & { width: number }

const SPANS = [1, 2, 3, 4]
/** How far the mouse goes before a press becomes a drag. */
const SLOP = 4
/** How near the top or bottom the pointer has to be for the page to scroll. */
const EDGE = 56
const SPRING = "cubic-bezier(0.34, 1.35, 0.64, 1)"
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

const press = "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
const columns = ["", "@[26rem]:col-span-2", "@[26rem]:col-span-2 @3xl:col-span-3", "@[26rem]:col-span-2 @3xl:col-span-4"]

/** The layout with only the widgets there are, each one once, and the new ones at the end. */
function arrange(layout: WidgetLayout, widgets: Widget[]): WidgetLayout {
  const known = new Map(widgets.map((widget) => [widget.id, widget]))
  const places: WidgetLayout = []
  for (const { id, span, hidden } of [...layout, ...widgets.map((widget) => ({ id: widget.id, span: widget.span ?? 1, hidden: false }))]) {
    // Taken off once it has its place.
    if (!known.delete(id)) continue
    // It may come from a database, so the span is not to be trusted.
    places.push({ id, span: Math.min(4, Math.max(1, Math.round(span) || 1)), ...(hidden && { hidden: true }) })
  }
  return places
}

/** Puts one where the other is. */
function moveTo(layout: WidgetLayout, id: string, target: string) {
  const from = layout.findIndex((place) => place.id === id)
  const to = layout.findIndex((place) => place.id === target)
  return layout.toSpliced(from, 1).toSpliced(to, 0, layout[from]!)
}

/** What scrolls when the page around the element does. */
function scrollParent(element: HTMLElement) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node
  }
  return document.scrollingElement
}

/** The grid under a dashboard. While it is being edited its widgets can be moved, resized and hidden. */
export function WidgetGrid({
  label,
  widgets,
  defaultLayout = [],
  onChange,
  editing = false,
  undoText = "Undo",
  hideText = "Hide",
  showText = "Show",
  handleText = (title) => `Move ${title}`,
  sizeText = (title) => `Width of ${title}`,
  spanText = (span) => (span === 1 ? "1 column" : `${span} columns`),
  hintText = "Drag to move. With the keyboard, Space lifts and the arrows move.",
  hiddenText = "Hidden",
  emptyText = "Every widget is hidden.",
  spokenText = (what, title, position, total) => (what === "lifted" || what === "moved" || what === "dropped" ? `${title} ${what}, position ${position} of ${total}` : what === "cancelled" ? `${title} put back` : `${title} ${what}`),
  errorText = "Couldn’t save the layout, so it is back as it was.",
  retryText = "Try again",
  className,
  ...props
}: WidgetGridProps) {
  const id = React.useId()
  const [raw, setRaw] = React.useState(defaultLayout)
  const settled = arrange(raw, widgets)
  const [history, setHistory] = React.useState<WidgetLayout[]>([])
  const [failed, setFailed] = React.useState<WidgetLayout>()
  /** The widget in the air, and the layout if it were dropped now. */
  const [lifted, setLifted] = React.useState<{ id: string; by: "pointer" | "keys"; layout: WidgetLayout }>()
  const [said, setSaid] = React.useState("")

  const grid = React.useRef<HTMLUListElement>(null)
  const undoButton = React.useRef<HTMLButtonElement>(null)
  const pressed = React.useRef<{ id: string; pointerId: number; start: Point; at: Point; grab: Point; over?: string }>(undefined)
  const before = React.useRef<{ boxes: Map<string, Box>; focused?: string }>(undefined)
  const saved = React.useRef(raw)
  const request = React.useRef<AbortController>(undefined)

  // Leaving the edit mode puts down what was in the air.
  if (!editing && lifted) setLifted(undefined)

  const layout = lifted ? arrange(lifted.layout, widgets) : settled
  const shown = layout.filter((place) => !place.hidden)
  const hidden = layout.filter((place) => place.hidden)
  const dragging = lifted?.by === "pointer"
  const widgetOf = (wanted: string) => widgets.find((widget) => widget.id === wanted)!

  function say(what: Parameters<typeof spokenText>[0], wanted: string, now: WidgetLayout) {
    const visible = now.filter((place) => !place.hidden)
    setSaid(spokenText(what, widgetOf(wanted).title, visible.findIndex((place) => place.id === wanted) + 1, visible.length))
  }

  const rows = () => Array.from(grid.current?.children ?? []) as HTMLElement[]
  const row = (wanted: string) => rows().find((one) => one.dataset.widget === wanted)

  /** Remembers where the widgets are seen, so the next render can glide them from there. */
  function snapshot(focused?: string) {
    before.current = {
      boxes: new Map(rows().map((one) => [one.dataset.widget!, one.getBoundingClientRect()])),
      focused: focused ?? (document.activeElement?.closest<HTMLElement>("[data-widget]")?.dataset.widget),
    }
  }

  /** Keeps the dragged widget under the pointer, wherever its place in the grid is now. */
  function follow() {
    const held = pressed.current
    const own = held && row(held.id)
    if (!own) return
    const box = grid.current!.getBoundingClientRect()
    own.style.translate = `${held.at.x - held.grab.x - box.left - own.offsetLeft}px ${held.at.y - held.grab.y - box.top - own.offsetTop}px`
  }

  /** The widget whose place is under the pointer. By the layout, so those still gliding do not count. */
  function under({ x, y }: Point) {
    const box = grid.current!.getBoundingClientRect()
    return rows().find((one) => {
      const left = x - box.left - one.offsetLeft
      const top = y - box.top - one.offsetTop
      return left >= 0 && top >= 0 && left < one.offsetWidth && top < one.offsetHeight
    })?.dataset.widget
  }

  React.useLayoutEffect(() => {
    const old = before.current
    before.current = undefined
    if (!old) return
    if (old.focused) {
      const own = row(old.focused)
      if (own && !own.contains(document.activeElement)) own.querySelector<HTMLElement>("[data-handle]")?.focus({ preventScroll: true })
      if (lifted?.by === "keys") own?.scrollIntoView({ block: "nearest", behavior: "instant" })
    }
    if (dragging) {
      follow()
      // What slid under the pointer by itself was not pointed at. Without this two widgets could swap for ever.
      pressed.current!.over = under(pressed.current!.at)
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    for (const own of rows()) {
      if (dragging && own.dataset.widget === lifted.id) continue
      own.getAnimations().forEach((one) => (one.id === "glide" || one.id === "grow") && one.cancel())
      const from = old.boxes.get(own.dataset.widget!)
      if (!from) {
        own.animate([{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 300, easing: EASE })
        continue
      }
      const to = own.getBoundingClientRect()
      const x = from.x - to.x
      const y = from.y - to.y
      if (Math.hypot(x, y) > 1) own.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { id: "glide", duration: 400, easing: SPRING })
      if (Math.abs(from.width - to.width) > 1) own.animate([{ width: `${from.width}px` }, { width: `${to.width}px` }], { id: "grow", duration: 400, easing: EASE })
    }
  })

  async function save(next: WidgetLayout) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    try {
      await quietRetry(() => onChange?.(next, controller.signal), controller.signal)
      if (request.current === controller) saved.current = next
    } catch {
      if (request.current !== controller) return
      if (grid.current) snapshot()
      setRaw(saved.current)
      setHistory([])
      setFailed(next)
    }
  }

  /** The one way to a new layout. */
  function change(next: WidgetLayout, past = [...history, settled]) {
    setHistory(past)
    setRaw(next)
    setFailed(undefined)
    void save(next)
  }

  function resize(wanted: string, span: number) {
    snapshot()
    change(settled.map((place) => (place.id === wanted ? { ...place, span } : place)))
  }

  function hide(wanted: string) {
    snapshot()
    change(settled.map((place) => (place.id === wanted ? { ...place, hidden: true } : place)))
    say("hidden", wanted, settled)
    // The pressed button is going away, and this one takes it back.
    undoButton.current?.focus({ preventScroll: true })
  }

  function show(wanted: string) {
    snapshot(wanted)
    change(settled.map(({ id: own, span, hidden: off }) => ({ id: own, span, ...(off && own !== wanted && { hidden: true }) })))
    say("shown", wanted, settled)
  }

  function undo() {
    if (!history.length) return
    snapshot()
    change(history.at(-1)!, history.slice(0, -1))
    setSaid("")
  }

  function putDown() {
    const held = pressed.current
    pressed.current = undefined
    // Read first with the drag still on, so it glides from where it was let go.
    snapshot()
    const own = held && row(held.id)
    own?.style.removeProperty("translate")
    setLifted(undefined)
  }

  function drop() {
    if (!lifted) return
    putDown()
    say("dropped", lifted.id, layout)
    if (layout.some((place, i) => place.id !== settled[i]?.id)) change(layout)
  }

  function cancel() {
    if (!lifted) return void (pressed.current = undefined)
    putDown()
    say("cancelled", lifted.id, settled)
  }

  function aim() {
    const held = pressed.current
    if (!held || !lifted) return
    follow()
    const over = under(held.at)
    if (over === held.over) return
    held.over = over
    if (!over || over === held.id) return
    snapshot()
    setLifted({ ...lifted, layout: moveTo(layout, held.id, over) })
  }

  const step = React.useEffectEvent((scroller: Element) => {
    const y = pressed.current?.at.y
    if (y === undefined) return
    const box = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect()
    const by = y < box.top + EDGE ? -10 : y > box.bottom - EDGE ? 10 : 0
    if (!by) return
    scroller.scrollBy({ top: by, behavior: "instant" })
    aim()
  })
  const escape = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape") return
    event.preventDefault()
    cancel()
  })
  React.useEffect(() => {
    if (!dragging) return
    const scroller = scrollParent(grid.current!)
    let frame = requestAnimationFrame(function loop() {
      if (scroller) step(scroller)
      frame = requestAnimationFrame(loop)
    })
    const onKey = (event: KeyboardEvent) => escape(event)
    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
    }
  }, [dragging])

  function onPointerDown(event: React.PointerEvent<HTMLElement>, wanted: string) {
    const target = event.target as HTMLElement
    // A mouse can grab the whole widget. A finger needs the handle, or it could not scroll.
    if (!editing || event.button !== 0 || pressed.current || (!target.closest("[data-handle]") && (event.pointerType !== "mouse" || target.closest("button, label")))) return
    const box = event.currentTarget.getBoundingClientRect()
    const at = { x: event.clientX, y: event.clientY }
    pressed.current = { id: wanted, pointerId: event.pointerId, start: at, at, grab: { x: at.x - box.x, y: at.y - box.y }, over: wanted }
  }

  function onPointerMove(event: React.PointerEvent) {
    const held = pressed.current
    if (held?.pointerId !== event.pointerId) return
    // Let go outside, before the drag began.
    if (!event.buttons) return cancel()
    held.at = { x: event.clientX, y: event.clientY }
    if (dragging) return aim()
    if (Math.hypot(held.at.x - held.start.x, held.at.y - held.start.y) < SLOP) return
    // The grid, because React may take the widget out for a moment to reorder it.
    event.currentTarget.setPointerCapture(event.pointerId)
    setLifted({ id: held.id, by: "pointer", layout: settled })
    say("lifted", held.id, settled)
  }

  function toggle(wanted: string) {
    if (lifted?.id === wanted) return drop()
    setLifted({ id: wanted, by: "keys", layout: settled })
    say("lifted", wanted, settled)
  }

  function onKeyDown(event: React.KeyboardEvent, wanted: string) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault()
      if (!event.repeat && !dragging) toggle(wanted)
      return
    }
    if (lifted?.by !== "keys" || lifted.id !== wanted) return
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      return cancel()
    }
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key]
    if (!by) return
    event.preventDefault()
    // Past the hidden ones, or nothing would seem to happen.
    const target = shown[shown.findIndex((place) => place.id === wanted) + by]
    if (!target) return
    const next = moveTo(layout, wanted, target.id)
    snapshot()
    setLifted({ ...lifted, layout: next })
    say("moved", wanted, next)
  }

  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        if (!editing || lifted || !history.length || event.key.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey) return
        event.preventDefault()
        undo()
      }}
      className={cn("@container w-full min-w-0 text-foreground", className)}
    >
      {!shown.length && <p className="py-12 text-center text-sm text-muted-foreground">{emptyText}</p>}
      <ul
        ref={grid}
        tabIndex={-1}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => {
          if (pressed.current?.pointerId !== event.pointerId) return
          if (dragging) drop()
          else pressed.current = undefined
        }}
        onPointerCancel={cancel}
        className={cn("relative grid grid-cols-1 gap-4 outline-none @[26rem]:grid-cols-2 @3xl:grid-cols-4", dragging && "cursor-grabbing")}
      >
        {shown.map((place) => {
          const { title, content } = widgetOf(place.id)
          const up = lifted?.id === place.id
          return (
            <li key={place.id} data-widget={place.id} onPointerDown={(event) => onPointerDown(event, place.id)} className={cn("relative grid min-w-0", columns[place.span - 1], editing && "select-none pointer-fine:cursor-grab", up && "z-10")}>
              <div inert={editing} className={cn("grid min-w-0 rounded-3xl transition-[scale,opacity,box-shadow] duration-300 ease-out *:min-w-0 motion-reduce:transition-none", editing && !up && "scale-[0.98]", up && "opacity-90 shadow-xl shadow-black/15 ring-2 ring-ring")}>
                {content}
              </div>
              {editing && (
                <div className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-center gap-x-1 rounded-2xl bg-popover p-1 text-sm shadow-lg ring-1 shadow-black/10 ring-border transition-opacity duration-200 ease-out starting:opacity-0">
                  <button
                    type="button"
                    data-handle
                    aria-label={handleText(title)}
                    aria-describedby={`${id}hint`}
                    aria-pressed={up}
                    onClick={(event) => {
                      // Screen readers click without a pointer or key press.
                      if (event.detail === 0) toggle(place.id)
                    }}
                    onKeyDown={(event) => onKeyDown(event, place.id)}
                    onKeyUp={(event) => {
                      if (event.key === " ") event.preventDefault()
                    }}
                    onBlur={() => lifted?.by === "keys" && drop()}
                    className={cn(press, "flex h-8 min-w-8 flex-1 cursor-grab touch-none items-center gap-1.5 rounded-xl px-2 text-left font-medium transition-colors duration-150 hover:bg-accent pointer-coarse:h-11", dragging && "cursor-grabbing")}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4 shrink-0 text-muted-foreground">
                      <path d="M9 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm-6 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />
                    </svg>
                    <span className="truncate">{title}</span>
                  </button>
                  {/* Four blocks, filled up to its width. In one column there is nothing to choose. */}
                  <fieldset className="hidden rounded-lg px-1 has-focus-visible:outline-2 has-focus-visible:outline-ring @[26rem]:flex">
                    <legend className="sr-only">{sizeText(title)}</legend>
                    {SPANS.map((span) => (
                      <label key={span} title={spanText(span)} className="group/size grid h-8 w-3.5 cursor-pointer place-items-center pointer-coarse:h-11 pointer-coarse:w-7">
                        <input type="radio" name={`${id}${place.id}`} checked={span === place.span} onChange={() => resize(place.id, span)} aria-label={spanText(span)} className="sr-only" />
                        <span aria-hidden="true" className={cn("h-4 w-2.5 rounded-[3px] transition-colors duration-200", span <= place.span ? "bg-primary" : "bg-foreground/15 group-hover/size:bg-foreground/35")} />
                      </label>
                    ))}
                  </fieldset>
                  <button type="button" aria-label={`${hideText} ${title}`} title={hideText} onClick={() => hide(place.id)} className={cn(press, "grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground pointer-coarse:size-11")}>
                    <Icon path="M6 6l12 12M18 6 6 18" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {editing && (
        <div className="mt-4 flex items-center gap-3 rounded-3xl border border-dashed border-input py-2 pr-2 pl-4 text-sm text-muted-foreground transition-opacity duration-300 starting:opacity-0">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {hidden.length ? (
              <>
                <span className="mr-1">{hiddenText}</span>
                {hidden.map((place) => (
                  <button key={place.id} type="button" aria-label={`${showText} ${widgetOf(place.id).title}`} onClick={() => show(place.id)} className={cn(press, "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-card pr-3 pl-2 font-medium text-foreground shadow-sm ring-1 shadow-black/5 ring-border transition-[scale,background-color,opacity] duration-200 ease-out hover:bg-accent active:scale-[0.97] starting:opacity-0 motion-reduce:transition-none pointer-coarse:h-11")}>
                    <Icon path="M12 6v12M6 12h12" />
                    <span className="truncate">{widgetOf(place.id).title}</span>
                  </button>
                ))}
              </>
            ) : (
              hintText
            )}
          </div>
          <button ref={undoButton} type="button" aria-disabled={!history.length || undefined} aria-keyshortcuts="Control+Z Meta+Z" onClick={undo} className={cn(press, "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium text-foreground transition-[background-color,opacity] duration-200 hover:bg-secondary aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent pointer-coarse:h-11")}>
            <Icon path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
            {undoText}
          </button>
        </div>
      )}
      {failed && (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 px-1 text-sm text-muted-foreground transition-opacity duration-300 starting:opacity-0">
          {errorText}
          <button
            type="button"
            onClick={() => {
              // The pressed button is going away.
              grid.current!.focus({ preventScroll: true })
              snapshot()
              change(failed)
            }}
            className={cn(press, "rounded py-1 font-medium text-foreground underline underline-offset-4 pointer-coarse:py-3")}
          >
            {retryText}
          </button>
        </p>
      )}
      <span id={`${id}hint`} hidden>{hintText}</span>
      <span role="status" className="sr-only">{said}</span>
      <span role="status" className="sr-only">{failed ? errorText : ""}</span>
    </div>
  )
}

function Icon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
      <path d={path} />
    </svg>
  )
}
