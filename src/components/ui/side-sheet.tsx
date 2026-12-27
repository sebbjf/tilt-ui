"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type SideSheetProps<Data = unknown> = Omit<React.ComponentProps<"dialog">, "open" | "title" | "children" | "onClose" | "onCancel" | "onClick" | "onKeyDown" | "onPointerDown"> & {
  open: boolean
  /** Called with false when someone asks to leave. It closes once `open` is false. */
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  /** What it shows. With `load`, a function that gets what was loaded. */
  children: React.ReactNode | ((data: Data) => React.ReactNode)
  /** Runs every time it opens. If it rejects it is tried once more, and then the sheet offers to try again. */
  load?: (signal: AbortSignal) => Promise<Data>
  /** Stays in view under the body, for the buttons. It cannot be used until the content is there. */
  footer?: React.ReactNode
  /** There is something to lose, so closing asks first. */
  dirty?: boolean
  closeText?: string
  /** The question, and its two answers. */
  dirtyText?: string
  keepText?: string
  discardText?: string
  loadingText?: string
  errorText?: string
  retryText?: string
}

/** How far down, or how fast in px per ms, before letting go closes it. */
const FAR = 120
const FAST = 0.5

const button = "inline-flex h-10 cursor-pointer touch-manipulation items-center justify-center rounded-xl px-4 text-sm font-medium outline-none transition-[scale,background-color] duration-150 ease-out select-none active:scale-[0.97] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card pointer-coarse:h-11"

/** The details of a thing, next to the page it came from. On a phone it comes up from the bottom and can be thrown back down. */
export function SideSheet<Data = unknown>({
  open,
  onOpenChange,
  title,
  description,
  children,
  load,
  footer,
  dirty = false,
  closeText = "Close",
  dirtyText = "Leave without saving?",
  keepText = "Keep editing",
  discardText = "Discard",
  loadingText = "Loading",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ref,
  ...props
}: SideSheetProps<Data>) {
  const id = React.useId()
  const [loaded, setLoaded] = React.useState<{ data: Data }>()
  const [failed, setFailed] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)
  const [asking, setAsking] = React.useState(false)
  const [wasOpen, setWasOpen] = React.useState(false)
  const dialog = React.useRef<HTMLDialogElement>(null)
  const body = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ from: number; y: number; at: number; speed: number }>(undefined)
  const outside = React.useRef(false)
  // What had the focus when the question came up.
  const before = React.useRef<HTMLElement>(undefined)
  React.useImperativeHandle(ref, () => dialog.current!, [])

  if (open !== wasOpen) {
    setWasOpen(open)
    // Only when it opens: on the way out it keeps what it had.
    if (open) {
      setLoaded(undefined)
      setFailed(false)
      setAsking(false)
    }
  }
  // Saved in the meantime, so there is nothing left to ask.
  if (asking && !dirty) setAsking(false)

  React.useEffect(() => {
    const node = dialog.current!
    if (open && !node.open) node.showModal()
    if (!open && node.open) node.close()
  }, [open])

  const fetchData = React.useEffectEvent((signal: AbortSignal) => {
    if (!load) return
    quietRetry(() => load(signal), signal).then(
      (data) => signal.aborted || setLoaded({ data }),
      () => signal.aborted || setFailed(true),
    )
  })
  React.useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    fetchData(controller.signal)
    return () => controller.abort()
  }, [open, attempt])

  React.useLayoutEffect(() => {
    if (asking) return
    before.current?.focus({ preventScroll: true })
    before.current = undefined
  }, [asking])

  function leave() {
    if (!dirty) return onOpenChange(false)
    if (asking) return
    before.current = document.activeElement as HTMLElement
    setAsking(true)
  }

  function letGo(event: React.PointerEvent, cancelled = false) {
    const last = drag.current
    if (!last) return
    drag.current = undefined
    const node = dialog.current!
    // From here the transition takes over, from wherever the finger left it.
    delete node.dataset.dragging
    node.style.removeProperty("--drag")
    const down = last.y - last.from
    const speed = event.timeStamp - last.at > 80 ? 0 : last.speed
    if (!cancelled && (down > FAR || (down > 20 && speed > FAST))) leave()
  }

  const waiting = load !== undefined && !loaded && !failed
  const ready = load === undefined || loaded !== undefined

  return (
    <dialog
      aria-labelledby={`${id}-t`}
      aria-describedby={description ? `${id}-d` : undefined}
      {...props}
      ref={dialog}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return
        // A menu or a dialog inside it goes first.
        if ((event.target as Element).closest("dialog") !== event.currentTarget || event.currentTarget.querySelector(":popover-open")) return
        // Here, because a second Escape in a row cannot be stopped in onCancel.
        event.preventDefault()
        if (asking) setAsking(false)
        else leave()
      }}
      onCancel={(event) => {
        // The back gesture of a phone. A file field also sends a cancel of its own.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        leave()
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget || !open) return
        // The browser closed it by force. What was typed is still here, so it comes back to ask.
        if (dirty) {
          event.currentTarget.showModal()
          setAsking(true)
        } else onOpenChange(false)
      }}
      // Both have to be outside: selecting text can end there too.
      onPointerDown={(event) => { outside.current = event.target === event.currentTarget }}
      onClick={(event) => {
        if (outside.current && event.target === event.currentTarget) leave()
      }}
      className={cn(
        "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[calc(100dvh-2rem)] w-full max-w-none flex-col overflow-hidden rounded-t-3xl bg-card p-0 text-left text-sm text-foreground shadow-2xl ring-1 shadow-black/20 ring-border outline-none open:flex",
        "sm:top-3 sm:right-3 sm:bottom-auto sm:left-auto sm:h-[calc(100dvh-1.5rem)] sm:max-h-none sm:w-[27rem] sm:rounded-3xl",
        // Where it waits while closed: below on a phone, at the right elsewhere.
        "[--away:0_100%] sm:[--away:calc(100%_+_1rem)_0]",
        "[translate:var(--away)] open:[translate:0_var(--drag,0px)] starting:open:[translate:var(--away)]",
        "transition-[translate,overlay,display] transition-discrete duration-400 ease-out data-dragging:transition-none motion-reduce:transition-none",
        "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0 motion-reduce:backdrop:transition-none",
        className,
      )}
    >
      {/* ponytail: only the header can be dragged. To drag the body too, start when its scrollTop is 0. */}
      <header
        onPointerDown={(event) => {
          if (event.button || matchMedia("(width >= 40rem)").matches || (event.target as Element).closest("button, a, input, select, textarea")) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { from: event.clientY, y: event.clientY, at: event.timeStamp, speed: 0 }
          dialog.current!.dataset.dragging = ""
        }}
        onPointerMove={(event) => {
          const last = drag.current
          if (!last) return
          const time = event.timeStamp - last.at
          drag.current = { from: last.from, y: event.clientY, at: event.timeStamp, speed: time > 0 ? (event.clientY - last.y) / time : last.speed }
          dialog.current!.style.setProperty("--drag", `${Math.max(0, event.clientY - last.from)}px`)
        }}
        onPointerUp={letGo}
        onPointerCancel={(event) => letGo(event, true)}
        className="relative flex shrink-0 items-start gap-3 px-5 pt-7 pb-4 max-sm:cursor-grab max-sm:touch-none max-sm:select-none max-sm:active:cursor-grabbing sm:pt-5"
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-2.5 mx-auto h-1 w-9 rounded-full bg-input sm:hidden" />
        <div className="min-w-0 flex-1 pt-1">
          <h2 id={`${id}-t`} className="text-lg leading-6 font-medium tracking-tight wrap-anywhere">{title}</h2>
          {description && <p id={`${id}-d`} className="mt-1 text-muted-foreground wrap-anywhere">{description}</p>}
        </div>
        <button type="button" aria-label={closeText} onClick={leave} className="group grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-secondary text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className="size-4 transition-[rotate] duration-400 ease-spring group-hover:rotate-90 motion-reduce:transition-none"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </header>

      <div
        ref={body}
        tabIndex={-1}
        inert={asking}
        aria-busy={waiting || undefined}
        className={cn("min-h-0 flex-auto overflow-y-auto overscroll-contain px-5 pt-1 pb-6 outline-none transition-opacity duration-200", load && "max-sm:min-h-[45dvh]", asking && "opacity-40")}
      >
        {failed ? (
          <div className="grid h-full min-h-40 place-content-center justify-items-center gap-3 text-center">
            <p role="alert" className="text-muted-foreground">{errorText}</p>
            <button
              type="button"
              onClick={() => {
                // The button goes away, so the focus waits in the body.
                body.current?.focus()
                setFailed(false)
                setAttempt(attempt + 1)
              }}
              className={cn(button, "bg-secondary hover:bg-accent")}
            >
              {retryText}
            </button>
          </div>
        ) : waiting ? (
          <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
            {["w-2/3", "w-1/2", "w-3/4", "w-2/5"].map((width) => (
              <div key={width} className="space-y-2">
                <div className="h-3 w-20 rounded bg-secondary" />
                <div className={cn("h-5 rounded-md bg-secondary", width)} />
              </div>
            ))}
          </div>
        ) : (
          <div className={cn(load && "transition-opacity duration-300 starting:opacity-0")}>{typeof children === "function" ? loaded && children(loaded.data) : children}</div>
        )}
      </div>

      {(footer || asking) && (
        <div className="shrink-0 border-t border-border bg-card">
          {/* The question takes the place of the buttons. */}
          {footer && (
            <div inert={asking || !ready} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", asking ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]", !ready && "opacity-50")}>
              <div className="min-h-0 overflow-hidden">
                <div className="px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
              </div>
            </div>
          )}
          <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", asking ? "grid-rows-[1fr] starting:grid-rows-[0fr]" : "grid-rows-[0fr] opacity-0")}>
            <div className="min-h-0 overflow-hidden">
              {asking && (
                <div role="group" aria-labelledby={`${id}-q`} className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <p id={`${id}-q`} className="font-medium">{dirtyText}</p>
                  <div className="ml-auto flex flex-wrap gap-2">
                    <button type="button" onClick={() => { setAsking(false); onOpenChange(false) }} className={cn(button, "bg-destructive/10 text-destructive hover:bg-destructive/15")}>{discardText}</button>
                    <button type="button" ref={focusOnce} onClick={() => setAsking(false)} className={cn(button, "bg-primary text-primary-foreground hover:bg-primary/90")}>{keepText}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <span role="status" className="sr-only">{open && waiting ? loadingText : ""}</span>
    </dialog>
  )
}

/** The safe answer is the one that is ready. Out here, so it is the same function on every render. */
const focusOnce = (node: HTMLButtonElement | null) => node?.focus({ preventScroll: true })
