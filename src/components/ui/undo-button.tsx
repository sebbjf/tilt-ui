"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type UndoButtonProps = Omit<React.ComponentProps<"button">, "onError"> & {
  /** Runs when the time to undo is over. Throwing or rejecting shows the retry. */
  action: () => unknown
  onError?: (error: unknown) => void
  /** Time to undo, in ms. */
  duration?: number
  /** How long the success label stays, in ms. `Infinity` keeps it, and the button stays done. */
  resetAfter?: number
  undoText?: string
  /** Announced while the clock runs. */
  hintText?: string
  /** Announced after undoing. */
  undoneText?: string
  pendingText?: string
  successText?: string
  errorText?: string
}

type Phase = "idle" | "waiting" | "pending" | "success" | "error"

const SPINNER_DELAY = 150

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}

/** Waits before it acts: a second press takes it back. Leaving the page or unmounting runs it at once. */
export function UndoButton({
  action,
  onError,
  duration = 5000,
  resetAfter = 2000,
  undoText = "Undo",
  hintText = "Press again to undo",
  undoneText = "Undone",
  pendingText = "Working",
  successText = "Done",
  errorText = "Try again",
  type = "button",
  className,
  children,
  onClick,
  onKeyDown,
  "aria-disabled": ariaDisabled,
  ...props
}: UndoButtonProps) {
  const [phase, setPhase] = React.useState<Phase>("idle")
  // The label on screen. It lags behind `phase` while a pending action is still fast.
  const [shown, setShown] = React.useState<Phase>("idle")
  const [undone, setUndone] = React.useState(false)
  // What was pressed and has not run yet. Kept as it was at the press.
  const queued = React.useRef<Pick<UndoButtonProps, "action" | "onError"> | null>(null)
  const busy = React.useRef(false)
  const mounted = React.useRef(true)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const content = React.useRef<HTMLSpanElement>(null)

  const latest = React.useRef<() => void>(null)
  React.useEffect(() => {
    latest.current = commit
  })
  // Unmounting or closing the tab does not lose what was pressed.
  React.useEffect(() => {
    mounted.current = true
    const flush = () => latest.current?.()
    window.addEventListener("pagehide", flush)
    return () => {
      mounted.current = false
      window.removeEventListener("pagehide", flush)
      clearTimeout(timer.current)
      flush()
    }
  }, [])

  function go(next: Phase) {
    setPhase(next)
    setShown(next)
  }

  async function run({ action, onError }: Pick<UndoButtonProps, "action" | "onError">) {
    busy.current = true
    setPhase("pending")
    clearTimeout(timer.current)
    if (mounted.current) timer.current = setTimeout(() => setShown("pending"), SPINNER_DELAY)
    try {
      await action()
    } catch (error) {
      busy.current = false
      if (mounted.current) {
        clearTimeout(timer.current)
        go("error")
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          content.current?.animate({ translate: ["0", "-5px", "4px", "-2px", "1px", "0"] }, { duration: 320, easing: "ease-out" })
        }
      }
      onError?.(error)
      return
    }
    if (!mounted.current) return
    clearTimeout(timer.current)
    go("success")
    if (Number.isFinite(resetAfter)) {
      timer.current = setTimeout(() => {
        busy.current = false
        go("idle")
      }, resetAfter)
    }
  }

  function commit() {
    const next = queued.current
    if (!next) return
    queued.current = null
    void run(next)
  }

  function undo() {
    queued.current = null
    clearTimeout(timer.current)
    setUndone(true)
    go("idle")
  }

  const labels: Record<Phase, React.ReactNode> = {
    idle: children,
    waiting: (
      <>
        <Icon path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
        {undoText}
      </>
    ),
    pending: (
      <>
        <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className="animate-spin motion-reduce:animate-none" />
        {pendingText}
      </>
    ),
    success: (
      <>
        <Icon path="M4 12l5 5L20 6" />
        {successText}
      </>
    ),
    error: (
      <>
        <Icon path="M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5" />
        {errorText}
      </>
    ),
  }
  const layer = "grid place-items-center px-4 py-2"
  const stack = (Object.keys(labels) as Phase[]).map((key) => (
    <span
      key={key}
      aria-hidden={key !== shown || undefined}
      className={cn(
        "col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-[opacity,translate,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        key !== shown && "pointer-events-none translate-y-3 opacity-0 blur-[3px]",
      )}
    >
      {labels[key]}
    </span>
  ))
  const waiting = phase === "waiting"

  return (
    <>
      <button
        {...props}
        type={type}
        data-phase={phase}
        aria-busy={phase === "pending" || undefined}
        aria-disabled={phase === "pending" || ariaDisabled || undefined}
        onClick={(event) => {
          if (ariaDisabled === true || ariaDisabled === "true" || (busy.current && !queued.current)) {
            event.preventDefault()
            return
          }
          if (queued.current) {
            event.preventDefault()
            undo()
            return
          }
          onClick?.(event)
          if (event.defaultPrevented) return
          setUndone(false)
          // A retry already had its time to think.
          if (phase === "error") return void run({ action, onError })
          queued.current = { action, onError }
          go("waiting")
          clearTimeout(timer.current)
          timer.current = setTimeout(commit, duration)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          // A held key must not send and undo over and over.
          if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
          if (event.key === "Escape" && queued.current) {
            event.preventDefault()
            event.stopPropagation()
            undo()
          }
        }}
        className={cn(
          "relative inline-grid min-h-10 max-w-full cursor-pointer touch-manipulation rounded-lg bg-secondary text-sm font-medium text-secondary-foreground shadow-xs outline-none select-none pointer-coarse:min-h-11 pointer-coarse:min-w-11",
          "transition-[scale,box-shadow,background-color,color] duration-200 ease-out motion-reduce:transition-none",
          "active:scale-[0.97] active:shadow-none motion-reduce:active:scale-100",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-default",
          phase === "error" && "bg-destructive/12 text-destructive",
          className,
        )}
      >
        <span ref={content} className={layer}>{stack}</span>
        {/* The fill is the clock: it drains while there is time, and springs back. */}
        <span
          aria-hidden="true"
          data-slot="fill"
          className={cn(
            layer,
            "pointer-events-none absolute inset-0 rounded-[inherit] bg-primary text-primary-foreground transition-[clip-path]",
            waiting ? "ease-linear motion-reduce:ease-[steps(5,end)]" : "duration-400 ease-spring motion-reduce:transition-none",
          )}
          style={{
            clipPath: waiting || phase === "error" ? "inset(0 100% 0 0)" : "inset(0 0% 0 0)",
            transitionDuration: waiting ? `${duration}ms` : undefined,
          }}
        >
          <span className="grid place-items-center">{stack}</span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {waiting ? hintText : shown === "pending" ? pendingText : shown === "success" ? successText : undone ? undoneText : ""}
      </span>
      <span role="alert" className="sr-only">
        {phase === "error" ? errorText : ""}
      </span>
    </>
  )
}
