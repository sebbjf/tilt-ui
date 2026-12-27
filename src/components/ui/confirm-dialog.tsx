"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type ConfirmDialogProps = Omit<React.ComponentProps<"button">, "title" | "onError"> & {
  /** The question. */
  title: React.ReactNode
  description?: React.ReactNode
  /** Runs on confirm. The dialog closes when it resolves. Cancelling while it runs aborts the signal. */
  onConfirm: (signal: AbortSignal) => unknown
  onError?: (error: unknown) => void
  confirmText?: string
  cancelText?: string
  pendingText?: string
  /** Shown inside the dialog. A function gets what onConfirm threw. */
  errorText?: string | ((error: unknown) => string)
  retryText?: string
  variant?: "primary" | "destructive"
}

const SPINNER_DELAY = 150

const button = cn(
  "inline-grid min-h-10 cursor-pointer touch-manipulation place-items-center rounded-lg px-4 py-2 text-sm font-medium shadow-xs outline-none select-none pointer-coarse:min-h-11",
  "transition-[scale,background-color] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover",
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-default",
)
const secondary = "border border-input bg-card text-foreground hover:bg-accent"
const variants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  destructive: "bg-destructive text-card hover:bg-destructive/90",
}

/** Asks first, then stays open until the action is done. */
export function ConfirmDialog({
  title,
  description,
  onConfirm,
  onError,
  confirmText = "Confirm",
  cancelText = "Cancel",
  pendingText = "Working",
  errorText = "That didn’t work. Nothing has changed.",
  retryText = "Try again",
  variant = "primary",
  type = "button",
  className,
  children,
  onClick,
  ref,
  ...props
}: ConfirmDialogProps) {
  const [status, setStatus] = React.useState<"idle" | "pending" | "slow" | "error">("idle")
  const [message, setMessage] = React.useState("")
  const trigger = React.useRef<HTMLButtonElement>(null)
  const dialog = React.useRef<HTMLDialogElement>(null)
  // Set while the action runs.
  const controller = React.useRef<AbortController | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const id = React.useId()
  const pending = status === "pending" || status === "slow"
  const failed = status === "error"

  function stop() {
    controller.current?.abort()
    controller.current = null
    clearTimeout(timer.current)
  }
  React.useImperativeHandle(ref, () => trigger.current!, [])
  React.useEffect(() => stop, [])

  function open() {
    const node = dialog.current!
    setStatus("idle")
    // Where it grows from: the trigger, seen from the middle of the screen.
    const from = trigger.current!.getBoundingClientRect()
    node.style.setProperty("--from-x", `${from.left + from.width / 2 - window.innerWidth / 2}px`)
    node.style.setProperty("--from-y", `${from.top + from.height / 2 - window.innerHeight / 2}px`)
    node.showModal()
  }

  async function confirm() {
    if (controller.current) return
    const current = (controller.current = new AbortController())
    setStatus("pending")
    timer.current = setTimeout(() => setStatus("slow"), SPINNER_DELAY)
    try {
      await onConfirm(current.signal)
    } catch (error) {
      if (current.signal.aborted) return
      controller.current = null
      clearTimeout(timer.current)
      setMessage(typeof errorText === "function" ? errorText(error) : errorText)
      setStatus("error")
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        dialog.current?.animate({ translate: ["0", "-10px", "8px", "-5px", "3px", "0"], rotate: ["0deg", "-1.2deg", "1deg", "-0.6deg", "0.3deg", "0deg"] }, { duration: 420, easing: "ease-out" })
      }
      onError?.(error)
      return
    }
    if (current.signal.aborted) return
    controller.current = null
    clearTimeout(timer.current)
    dialog.current?.close()
  }

  const labels = {
    idle: confirmText,
    pending: (
      <>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="size-4 animate-spin motion-reduce:animate-none">
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
        {pendingText}
      </>
    ),
    error: retryText,
  }
  const shown = status === "slow" ? "pending" : status === "error" ? "error" : "idle"

  return (
    <>
      <button
        {...props}
        ref={trigger}
        type={type}
        aria-haspopup="dialog"
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) open()
        }}
        className={cn(button, secondary, "focus-visible:ring-offset-background", className)}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-t`}
        aria-describedby={description ? `${id}-d` : undefined}
        // Escape does not leave while it runs: Cancel does, on purpose.
        onKeyDown={(event) => {
          if (event.key === "Escape" && controller.current) event.preventDefault()
        }}
        onCancel={(event) => {
          if (controller.current) event.preventDefault()
        }}
        onClose={() => {
          // However it closed, nothing keeps running unseen.
          stop()
          // Safari does not focus a clicked button, so it cannot give the focus back.
          trigger.current?.focus({ preventScroll: true })
        }}
        className={cn(
          "m-auto w-[min(24rem,calc(100%-2rem))] overscroll-contain rounded-xl border border-border bg-popover p-5 text-left text-sm text-foreground shadow-lg outline-none",
          "transition-[translate,scale,opacity,overlay,display] transition-discrete [transition-duration:400ms,400ms,150ms,400ms,400ms] [transition-timing-function:var(--ease-spring),var(--ease-spring),ease-out,linear,linear] motion-reduce:transition-none",
          "translate-x-(--from-x) translate-y-(--from-y) scale-20 opacity-0 open:translate-x-0 open:translate-y-0 open:scale-100 open:opacity-100",
          "starting:open:translate-x-(--from-x) starting:open:translate-y-(--from-y) starting:open:scale-20 starting:open:opacity-0",
          "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0",
        )}
      >
        <h2 id={`${id}-t`} className="text-base font-semibold text-balance">{title}</h2>
        {description && <p id={`${id}-d`} className="mt-1.5 text-muted-foreground">{description}</p>}
        <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", failed ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="overflow-hidden">
            <p role="alert" className="pt-3">
              {failed && <span className="block rounded-lg bg-destructive/10 px-3 py-2 font-medium text-destructive">{message}</span>}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button type="button" className={cn(button, secondary)} onClick={() => dialog.current?.close()}>
            {cancelText}
          </button>
          <button
            type="button"
            aria-busy={pending || undefined}
            aria-disabled={pending || undefined}
            onClick={() => void confirm()}
            className={cn(button, variants[variant], pending && "scale-[0.97] shadow-none motion-reduce:scale-100")}
          >
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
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
            ))}
          </button>
        </div>
        <span role="status" className="sr-only">
          {status === "slow" ? pendingText : ""}
        </span>
      </dialog>
    </>
  )
}
