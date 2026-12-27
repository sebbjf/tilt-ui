"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type HoldButtonProps = Omit<React.ComponentProps<"button">, "onError"> & {
  /** Runs once per completed hold. If it returns a promise the button waits for it. */
  onConfirm: () => unknown
  onError?: (error: unknown) => void
  /** How long to hold, in ms. */
  duration?: number
  holdText?: string
  /** Shown after a quick tap, and used as the button's description. */
  hintText?: string
  /** Shown when a screen reader activates the button, which cannot hold. */
  confirmText?: string
  pendingText?: string
  confirmedText?: string
  errorText?: string
}

type Phase = "idle" | "holding" | "hint" | "armed" | "pending" | "done" | "error"
type Press = { pointerId: number } | { key: string }

const HINT_MS = 1500
const ARMED_MS = 4000

export function HoldButton({
  onConfirm,
  onError,
  duration = 800,
  holdText = "Keep holding",
  hintText = "Hold to confirm",
  confirmText = "Press again",
  pendingText = "Working",
  confirmedText = "Confirmed",
  errorText = "Hold to retry",
  disabled,
  type = "button",
  className,
  style,
  children,
  onClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onKeyDown,
  onKeyUp,
  onBlur,
  onContextMenu,
  "aria-describedby": describedBy,
  ...props
}: HoldButtonProps) {
  const [phase, setPhase] = React.useState<Phase>("idle")
  const press = React.useRef<Press | null>(null)
  const armed = React.useRef(false)
  const busy = React.useRef(false)
  const touch = React.useRef(false)
  const mounted = React.useRef(true)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = React.useRef({ onConfirm, onError })
  const label = React.useRef<HTMLSpanElement>(null)
  const hintId = React.useId()

  React.useEffect(() => {
    latest.current = { onConfirm, onError }
  })

  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      press.current = null
      armed.current = false
      clearTimeout(timer.current)
    }
  }, [])

  React.useEffect(() => {
    if (!disabled || busy.current) return
    clearTimeout(timer.current)
    press.current = null
    armed.current = false
    setPhase("idle")
  }, [disabled])

  // Safari does not focus a clicked button, so a held pointer also listens on the window.
  React.useEffect(() => {
    if (phase !== "holding") return
    const cancel = () => {
      press.current = null
      enter("idle")
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }
    window.addEventListener("keydown", onEscape, true)
    window.addEventListener("blur", cancel)
    return () => {
      window.removeEventListener("keydown", onEscape, true)
      window.removeEventListener("blur", cancel)
    }
  }, [phase])

  // One timer drives every timed phase, so entering a phase cancels the previous one.
  function enter(next: Phase, after?: number, then?: () => void) {
    clearTimeout(timer.current)
    armed.current = next === "armed"
    setPhase(next)
    if (after !== undefined) timer.current = setTimeout(then ?? (() => enter("idle")), after)
  }

  function succeed() {
    busy.current = false
    if (!mounted.current) return
    // Stays full while the press that confirmed it is still down.
    enter("done", press.current ? undefined : HINT_MS)
  }

  function fail(error: unknown) {
    busy.current = false
    if (mounted.current) {
      enter("error")
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        label.current?.animate({ translate: ["0", "-5px", "4px", "-2px", "1px", "0"] }, { duration: 320, easing: "ease-out" })
      }
    }
    latest.current.onError?.(error)
  }

  function confirm() {
    if (busy.current) return
    busy.current = true
    clearTimeout(timer.current)
    armed.current = false
    let result: unknown
    try {
      result = latest.current.onConfirm()
    } catch (error) {
      fail(error)
      return
    }
    if (typeof (result as PromiseLike<unknown> | undefined)?.then === "function") {
      if (mounted.current) enter("pending")
      ;(result as PromiseLike<unknown>).then(succeed, fail)
    } else succeed()
  }

  function start(next: Press) {
    if (press.current || busy.current || disabled) return false
    press.current = next
    enter("holding", duration, confirm)
    return true
  }

  /** Ends the current press. `tapped` means the person let go on purpose, too early. */
  function end(tapped = false) {
    if (!press.current) return
    press.current = null
    if (busy.current) return
    if (phase === "error") return
    if (tapped && phase !== "done") enter("hint", HINT_MS)
    else enter("idle")
  }

  const isPointer = (id: number) => press.current !== null && "pointerId" in press.current && press.current.pointerId === id

  const labels: Record<Phase, React.ReactNode> = {
    idle: children,
    holding: holdText,
    hint: hintText,
    armed: confirmText,
    pending: pendingText,
    done: confirmedText,
    error: errorText,
  }
  const full = phase === "holding" || phase === "pending" || phase === "done"
  const stack = (Object.keys(labels) as Phase[]).map((key) => (
    <span
      key={key}
      aria-hidden={key !== phase || undefined}
      className={cn(
        "col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        key === phase ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
      )}
    >
      {labels[key]}
    </span>
  ))
  const layer = "pointer-events-none grid place-content-center justify-items-center px-4 py-2"

  return (
    <>
      <button
        {...props}
        type={type}
        disabled={disabled}
        data-phase={phase}
        aria-busy={phase === "pending" || undefined}
        aria-disabled={phase === "pending" || undefined}
        aria-describedby={cn(describedBy, hintId)}
        onPointerDown={(event) => {
          onPointerDown?.(event)
          touch.current = event.pointerType === "touch"
          if (event.defaultPrevented || event.button !== 0 || event.ctrlKey) return
          if (!start({ pointerId: event.pointerId })) return
          event.currentTarget.setPointerCapture?.(event.pointerId)
        }}
        onPointerMove={(event) => {
          onPointerMove?.(event)
          if (!isPointer(event.pointerId)) return
          const box = event.currentTarget.getBoundingClientRect()
          const { clientX: x, clientY: y } = event
          if (x < box.left || x > box.right || y < box.top || y > box.bottom) end()
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event)
          if (isPointer(event.pointerId)) end(true)
        }}
        onPointerCancel={(event) => {
          onPointerCancel?.(event)
          if (isPointer(event.pointerId)) end()
        }}
        onLostPointerCapture={(event) => {
          onLostPointerCapture?.(event)
          if (isPointer(event.pointerId)) end()
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented) return
          if (event.key === "Escape") {
            if (press.current || armed.current) {
              event.preventDefault()
              event.stopPropagation()
              press.current = null
              if (!busy.current) enter("idle")
            }
            return
          }
          if (event.key !== " " && event.key !== "Enter") return
          // Stops the native click, which would otherwise look like a screen reader.
          event.preventDefault()
          if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) start({ key: event.key })
        }}
        onKeyUp={(event) => {
          onKeyUp?.(event)
          if (event.key !== " " && event.key !== "Enter") return
          event.preventDefault()
          if (press.current && "key" in press.current && press.current.key === event.key) end(true)
        }}
        onBlur={(event) => {
          onBlur?.(event)
          end()
        }}
        onContextMenu={(event) => {
          onContextMenu?.(event)
          if (press.current || touch.current) event.preventDefault()
        }}
        onClick={(event) => {
          onClick?.(event)
          // Pointer clicks have detail >= 1 and key clicks are prevented above.
          if (event.defaultPrevented || event.detail !== 0 || press.current || busy.current) return
          if (armed.current) confirm()
          else enter("armed", ARMED_MS)
        }}
        className={cn(
          "relative inline-grid min-h-10 max-w-full cursor-pointer touch-manipulation rounded-lg bg-destructive/12 text-sm font-medium text-destructive transition-[scale,box-shadow,background-color] ease-out hover:bg-destructive/18 motion-reduce:transition-none outline-none select-none [-webkit-touch-callout:none] pointer-coarse:min-h-11 pointer-coarse:min-w-11",
          // It goes in for as long as it is held, and is all the way in when it confirms.
          full && "scale-[0.95] shadow-none motion-reduce:scale-100",
          phase === "holding" && "ease-linear",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-default",
          className,
        )}
        style={{ ...style, transitionDuration: `${phase === "holding" ? duration : 150}ms` }}
      >
        <span ref={label} className={layer}>{stack}</span>
        <span
          aria-hidden="true"
          data-slot="fill"
          className={cn(
            layer,
            "absolute inset-0 rounded-[inherit] bg-destructive text-card transition-[clip-path]",
            phase === "holding"
              ? "ease-linear motion-reduce:ease-[steps(4,end)]"
              : "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          )}
          style={{
            clipPath: full ? "inset(0 0 0 0)" : "inset(0 100% 0 0)",
            transitionDuration: `${phase === "holding" ? duration : 200}ms`,
          }}
        >
          {stack}
        </span>
      </button>
      <span id={hintId} hidden>
        {hintText}
      </span>
      <span role="status" className="sr-only">
        {phase === "hint" || phase === "armed" || phase === "pending" || phase === "done" ? labels[phase] : ""}
      </span>
      <span role="alert" className="sr-only">
        {phase === "error" ? errorText : ""}
      </span>
    </>
  )
}
