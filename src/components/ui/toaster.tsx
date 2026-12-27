"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type ToastOptions = {
  description?: string
  action?: { label: string; onClick: () => void }
  /** How long it stays, in ms. `Infinity` keeps it. */
  duration?: number
  /** The `id` of the Toaster that shows it. */
  toaster?: string
}

export type ToastPromiseOptions<Value> = {
  pending: string
  success: string | ((value: Value) => string)
  error: string | ((error: unknown) => string)
  description?: string
  toaster?: string
}

export type ToastUndoOptions = {
  onUndo: () => void
  /** Runs when the time to undo is over. Rejecting calls onUndo and says so. */
  onCommit: () => unknown
  description?: string
  duration?: number
  /** Shown if onCommit rejects. */
  errorText?: string
  toaster?: string
}

type Toast = {
  id: number
  toaster: string
  kind: "message" | "pending" | "success" | "error" | "undo"
  message: string
  description?: string
  duration: number
  action?: ToastOptions["action"]
  retry?: () => void
  undo?: () => void
  /** Sends what could still be undone. */
  commit?: () => void
  /** Changes with every update, to restart the clock. */
  revision: number
  leaving?: boolean
}

type Draft = Omit<Toast, "id" | "revision" | "leaving">

// The store lives outside React, so a toast can be sent from anywhere.
let toasts: Toast[] = []
let count = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const snapshot = () => toasts

function set(next: Toast[]) {
  toasts = next
  listeners.forEach((listener) => listener())
}

function add(draft: Draft) {
  const id = ++count
  set([...toasts, { ...draft, id, revision: id }])
  return id
}

/** One on its way out is left alone. */
function update(id: number, draft: Draft) {
  set(toasts.map((other) => (other.id === id && !other.leaving ? { ...draft, id, revision: ++count } : other)))
}

/** Takes it off the screen. Whatever could be undone is sent. */
function dismiss(id: number) {
  const found = toasts.find((other) => other.id === id)
  if (!found || found.leaving) return
  set(toasts.map((other) => (other.id === id ? { ...other, leaving: true, commit: undefined } : other)))
  setTimeout(() => set(toasts.filter((other) => other.id !== id)), 250)
  found.commit?.()
}

function show(message: string, { toaster = "default", duration, ...options }: ToastOptions = {}) {
  return add({ kind: "message", message, toaster, duration: duration ?? (options.action ? 8000 : 4000), ...options })
}

/** One toast that waits and then says how it went. Given a function, a failure can be retried. */
function promise<Value>(input: Promise<Value> | (() => Promise<Value>), { pending, success, error, description, toaster = "default" }: ToastPromiseOptions<Value>) {
  const waiting: Draft = { kind: "pending", message: pending, description, toaster, duration: Infinity }
  let id = add(waiting)
  function run() {
    new Promise<Value>((resolve) => resolve(typeof input === "function" ? input() : input)).then(
      (value) => update(id, { kind: "success", message: typeof success === "function" ? success(value) : success, toaster, duration: 4000 }),
      (reason: unknown) => {
        const failed: Draft = {
          kind: "error",
          message: typeof error === "function" ? error(reason) : error,
          description,
          toaster,
          duration: Infinity,
          retry:
            typeof input === "function"
              ? () => {
                  update(id, waiting)
                  run()
                }
              : undefined,
        }
        // A failure is worth showing even if the wait was dismissed.
        if (toasts.some((other) => other.id === id && !other.leaving)) update(id, failed)
        else id = add(failed)
      },
    )
  }
  run()
  return id
}

/** Says something was done, and sends it only when the time to take it back is over. */
function undo(message: string, { onUndo, onCommit, description, duration = 5000, errorText = "Couldn’t finish, so it’s back.", toaster = "default" }: ToastUndoOptions) {
  function commit() {
    new Promise((resolve) => resolve(onCommit())).catch(() => {
      onUndo()
      add({ kind: "error", message: errorText, toaster, duration: 8000 })
    })
  }
  const id = add({ kind: "undo", message, description, toaster, duration, undo: onUndo, commit })
  // The clock runs in the Toaster. Without one on the page it is sent all the same.
  if (!mounted.get(toaster) && Number.isFinite(duration)) setTimeout(() => !mounted.get(toaster) && dismiss(id), duration)
  return id
}

export const toast = Object.assign(show, { promise, undo, dismiss })

export type ToasterProps = {
  /** Shows the toasts sent with the same `toaster`. */
  id?: string
  label?: string
  undoText?: string
  retryText?: string
  closeText?: string
  className?: string
}

const mounted = new Map<string, number>()
// Behind the front one, only this many peek out.
const PEEK = 3
const GAP = 8

/** Where toasts show up. Put one near the root of your app. */
export function Toaster({ id = "default", label = "Notifications", undoText = "Undo", retryText = "Retry", closeText = "Dismiss", className }: ToasterProps) {
  const all = React.useSyncExternalStore(subscribe, snapshot, snapshot)
  // Newest first: it is the one in front. Unless something failed: that must not wait behind good news.
  const mine = all.filter((item) => item.toaster === id).reverse().sort((a, b) => Number(b.kind === "error") - Number(a.kind === "error"))
  const live = mine.filter((item) => !item.leaving)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [hidden, setHidden] = React.useState(false)
  const [sizes, setSizes] = React.useState<Record<number, { width: number; height: number }>>({})
  const region = React.useRef<HTMLDivElement>(null)
  const cameFrom = React.useRef<HTMLElement>(null)
  const expanded = (hovered || focused) && live.length > 0
  const newest = Math.max(0, ...live.map((item) => item.revision))
  const [said, setSaid] = React.useState<Toast>()
  const latest = live.find((item) => item.revision === newest)
  // Only what is new gets announced, not what is left after a dismissal.
  if (latest && latest.revision > (said?.revision ?? 0)) setSaid(latest)

  React.useEffect(() => {
    mounted.set(id, (mounted.get(id) ?? 0) + 1)
    const visibility = () => setHidden(document.hidden)
    const flush = () => toasts.forEach((item) => item.toaster === id && item.commit && dismiss(item.id))
    visibility()
    document.addEventListener("visibilitychange", visibility)
    window.addEventListener("pagehide", flush)
    return () => {
      document.removeEventListener("visibilitychange", visibility)
      window.removeEventListener("pagehide", flush)
      mounted.set(id, mounted.get(id)! - 1)
      // Waits a tick: StrictMode mounts again at once.
      queueMicrotask(() => {
        if (mounted.get(id)) return
        flush()
        set(toasts.filter((item) => item.toaster !== id))
      })
    }
  }, [id])

  // In the top layer, above the page. A new toast also climbs over a dialog opened since.
  React.useEffect(() => {
    const element = region.current!
    if (!element.showPopover) return
    if (element.matches(":popover-open")) {
      if (!document.querySelector("dialog:modal") || element.matches(":focus-within")) return
      element.hidePopover()
    }
    element.showPopover()
  }, [newest])

  // A removed toast cannot tell that the pointer or the focus left.
  if (!live.length && (hovered || focused)) {
    setHovered(false)
    setFocused(false)
  }

  function close(item: Toast, send = true) {
    const element = region.current!
    const active = document.activeElement as HTMLElement
    if (element.querySelector(`[data-toast="${item.id}"]`)?.contains(active)) {
      const at = live.indexOf(item)
      const other = live[at + 1] ?? live[at - 1]
      const target = other ? element.querySelector<HTMLElement>(`[data-toast="${other.id}"]`) : cameFrom.current
      // Only the keyboard is moved along: after a click, holding the focus would hold every clock.
      if (active.matches(":focus-visible")) target?.focus({ preventScroll: true })
      else active.blur()
    }
    if (!send) set(toasts.map((other) => (other.id === item.id ? { ...other, commit: undefined } : other)))
    dismiss(item.id)
  }

  const measure = React.useCallback((toastId: number, width: number, height: number) => {
    setSizes((all) => (all[toastId]?.width === width && all[toastId].height === height ? all : { ...all, [toastId]: { width, height } }))
  }, [])

  const front = sizes[live[0]?.id ?? 0]
  const span = (items: Toast[]) => items.reduce((sum, item) => sum + (sizes[item.id]?.height ?? 0) + GAP, 0)
  const placed = mine.map((item) => {
    // A leaving toast takes no room.
    const depth = Math.max(live.indexOf(item), 0)
    return { item, depth, y: expanded ? span(live.slice(0, depth)) : depth * 10, size: expanded || depth === 0 ? sizes[item.id] : front }
  })
  const height = !live.length ? 0 : expanded ? span(live) - GAP : (front?.height ?? 0) + (Math.min(live.length, PEEK) - 1) * 10

  return (
    <>
      <div
        ref={region}
        popover="manual"
        role="region"
        aria-label={label}
        style={{ height }}
        onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) cameFrom.current = event.relatedTarget as HTMLElement | null
          setFocused(true)
        }}
        onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setFocused(false)}
        className={cn("fixed inset-auto right-4 bottom-4 z-50 m-0 w-[22rem] max-w-[calc(100vw-2rem)] overflow-visible border-0 bg-transparent p-0 text-sm text-foreground", !live.length && "pointer-events-none", className)}
      >
        <ol>
          {placed.map(({ item, depth, y, size }) => (
            <Item
              key={item.id}
              item={item}
              depth={depth}
              y={y}
              size={size}
              expanded={expanded}
              paused={expanded || hidden}
              measure={measure}
              onClose={close}
              undoText={undoText}
              retryText={retryText}
              closeText={closeText}
            />
          ))}
        </ol>
      </div>
      <span role="status" className="sr-only">
        {said && said.kind !== "error" && <span key={said.revision}>{`${said.message}. ${said.description ?? ""}${said.kind === "undo" ? ` ${undoText}?` : ""}`}</span>}
      </span>
      <span role="alert" className="sr-only">
        {said?.kind === "error" && <span key={said.revision}>{`${said.message}. ${said.description ?? ""}`}</span>}
      </span>
    </>
  )
}

type ItemProps = {
  item: Toast
  depth: number
  y: number
  size?: { width: number; height: number }
  expanded: boolean
  paused: boolean
  measure: (id: number, width: number, height: number) => void
  onClose: (item: Toast, send?: boolean) => void
  undoText: string
  retryText: string
  closeText: string
}

const button =
  "h-8 cursor-pointer rounded-lg border border-input bg-card px-3 font-medium shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11"

function Item({ item, depth, y, size, expanded, paused, measure, onClose, undoText, retryText, closeText }: ItemProps) {
  const element = React.useRef<HTMLLIElement>(null)
  const content = React.useRef<HTMLDivElement>(null)
  const ring = React.useRef<SVGCircleElement>(null)
  const clock = React.useRef<Animation>(undefined)
  const left = React.useRef(item.duration)
  const press = React.useRef<{ id: number; x: number }>(undefined)
  const [swiping, setSwiping] = React.useState(false)
  const [swipe, setSwipe] = React.useState(0)
  const { id, kind, revision, duration, leaving } = item

  // The box takes the size of what is in it, with a spring.
  React.useLayoutEffect(() => {
    const node = content.current!
    const read = () => measure(id, node.offsetWidth, node.offsetHeight)
    read()
    const observer = new ResizeObserver(read)
    observer.observe(node)
    return () => observer.disconnect()
  }, [id, revision, measure])

  React.useEffect(() => {
    left.current = duration
    clock.current = ring.current?.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], { duration, fill: "forwards" })
    return () => clock.current?.cancel()
  }, [revision, duration])

  React.useEffect(() => {
    if (paused || leaving || !Number.isFinite(duration)) {
      clock.current?.pause()
      return
    }
    clock.current?.play()
    const start = Date.now()
    const timer = setTimeout(() => dismiss(id), left.current)
    return () => {
      clearTimeout(timer)
      left.current -= Date.now() - start
    }
  }, [id, revision, duration, paused, leaving])

  const release = (x: number) => {
    if (!press.current) return
    const moved = x - press.current.x
    press.current = undefined
    setSwiping(false)
    if (Math.abs(moved) > 90) {
      setSwipe(Math.sign(moved) * 420)
      onClose(item)
    } else setSwipe(0)
  }

  const behind = !expanded && depth > 0
  const out = depth >= (expanded ? 5 : PEEK)

  return (
    <li
      ref={element}
      data-toast={id}
      tabIndex={out || leaving ? -1 : 0}
      inert={out || leaving}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.preventDefault()
        event.stopPropagation()
        onClose(item)
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target as Element).closest("button")) return
        press.current = { id: event.pointerId, x: event.clientX }
        event.currentTarget.setPointerCapture(event.pointerId)
        setSwiping(true)
      }}
      onPointerMove={(event) => press.current?.id === event.pointerId && setSwipe(event.clientX - press.current.x)}
      onPointerUp={(event) => release(event.clientX)}
      onPointerCancel={() => release(press.current?.x ?? 0)}
      style={{ translate: `${swipe}px ${-y}px`, scale: expanded ? 1 : 1 - depth * 0.05, width: size?.width, height: size?.height, zIndex: 100 - depth }}
      className={cn(
        "absolute right-0 bottom-0 max-w-full origin-bottom touch-pan-y overflow-hidden rounded-xl border border-input bg-popover shadow-lg outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        "transition-[translate,scale,width,height,opacity] duration-400 ease-spring motion-reduce:transition-none starting:translate-y-8! starting:opacity-0",
        swiping && "transition-none",
        (leaving || out) && "pointer-events-none opacity-0",
        leaving && !swipe && "translate-y-2!",
      )}
    >
      <div ref={content} className={cn("absolute right-0 bottom-0 max-w-[calc(100vw-2rem-2px)]", kind === "pending" ? "w-60" : "w-[calc(22rem-2px)]")}>
        <div key={revision} className={cn("flex items-start gap-3 py-3 pr-2 pl-3.5 transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[3px]", behind && "opacity-0")}>
          <span aria-hidden="true" className="relative mt-0.5 grid size-5 shrink-0 place-items-center">
            {kind === "pending" && <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className="animate-spin motion-reduce:animate-none" />}
            {kind === "success" && <Icon path="M4 12.5l5 5L20 6.5" className="text-primary" draw />}
            {kind === "error" && <Icon path="M12 6v7m0 4.5v.01" className="size-5 rounded-full bg-destructive p-1 text-card" />}
            {kind === "message" && <Icon path="M12 11v6m0-10v.01M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z" className="text-muted-foreground" />}
            {kind === "undo" && (
              <svg viewBox="0 0 20 20" fill="none" strokeWidth="2.5" className="size-5 -rotate-90">
                <circle cx="10" cy="10" r="8" className="stroke-border" />
                <circle ref={ring} cx="10" cy="10" r="8" pathLength="1" strokeDasharray="1" strokeLinecap="round" className="stroke-primary" />
              </svg>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="leading-6 font-medium wrap-break-word">{item.message}</p>
            {item.description && <p className="text-muted-foreground wrap-break-word">{item.description}</p>}
            {(item.retry || item.action || item.undo) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {item.undo && (
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      item.undo!()
                      onClose(item, false)
                    }}
                  >
                    {undoText}
                  </button>
                )}
                {item.retry && (
                  <button
                    type="button"
                    className={button}
                    onClick={(event) => {
                      // The button is going away: the keyboard stays on the toast, a pointer lets go.
                      if (event.currentTarget.matches(":focus-visible")) element.current?.focus({ preventScroll: true })
                      else event.currentTarget.blur()
                      item.retry!()
                    }}
                  >
                    {retryText}
                  </button>
                )}
                {item.action && (
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      item.action!.onClick()
                      onClose(item)
                    }}
                  >
                    {item.action.label}
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label={closeText}
            onClick={() => onClose(item)}
            className="-my-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-[scale,color,background-color] duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:size-11"
          >
            <Icon path="M6 6l12 12M18 6 6 18" />
          </button>
        </div>
      </div>
    </li>
  )
}

/** With `draw`, the line draws itself as it appears. */
function Icon({ path, className, draw }: { path: string; className?: string; draw?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} pathLength={draw ? 1 : undefined} className={draw ? "transition-[stroke-dashoffset] delay-100 duration-500 ease-out [stroke-dasharray:1] motion-reduce:transition-none starting:[stroke-dashoffset:1]" : undefined} />
    </svg>
  )
}
