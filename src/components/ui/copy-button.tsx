"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type CopyButtonProps = Omit<React.ComponentProps<"button">, "value"> & {
  /** The text, or a function that gets it when pressed. If that rejects it is asked once more. */
  value: string | (() => string | Promise<string>)
  /** Replaces the label for a moment, and is read out. */
  copiedText?: string
  /** Read out while the value is on its way. */
  pendingText?: string
  /** Shown when the value could not be fetched. The next press tries again. */
  errorText?: string
  /** Above the field with the text, for when the browser does not allow copying. */
  manualText?: string
  /** How long the tick stays, in ms. */
  resetAfter?: number
}

type Status = "idle" | "pending" | "copied" | "error"

const SPINNER_DELAY = 150
const GAP = 8

const icons: Record<Status, string> = {
  idle: "M9 9h11v11H9zM5 15H4V4h11v1",
  pending: "M21 12a9 9 0 1 1-6.2-8.56",
  copied: "M4 12l5 5L20 6",
  error: "M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5",
}

async function write(text: string | Promise<string>) {
  if (typeof text === "string") return navigator.clipboard.writeText(text)
  if (typeof ClipboardItem !== "undefined") {
    const blob = text.then((t) => new Blob([t], { type: "text/plain" }))
    blob.catch(() => {})
    try {
      // Safari only allows this during the press, so it gets the promise and not the text.
      return await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })])
    } catch {
      // Older browsers do not take a promise.
    }
  }
  return navigator.clipboard.writeText(await text)
}

export function CopyButton({
  value,
  copiedText = "Copied",
  pendingText = "Getting it ready",
  errorText = "Try again",
  manualText = "Select and copy it from here",
  resetAfter = 2000,
  type = "button",
  className,
  children,
  onClick,
  "aria-label": ariaLabel,
  ...props
}: CopyButtonProps) {
  const [status, setStatus] = React.useState<Status>("idle")
  const [manual, setManual] = React.useState<string | null>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const popover = React.useRef<HTMLSpanElement>(null)
  const field = React.useRef<HTMLTextAreaElement>(null)
  const locked = React.useRef(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(() => () => clearTimeout(timer.current), [])

  React.useLayoutEffect(() => {
    const box = popover.current
    if (manual === null || !box) return
    // In the top layer nothing can cut it off, so it is placed by hand.
    const place = () => {
      const at = button.current!.getBoundingClientRect()
      const left = at.left + at.width / 2 - box.offsetWidth / 2
      const below = at.bottom + GAP
      const top = below + box.offsetHeight > innerHeight - GAP ? at.top - GAP - box.offsetHeight : below
      box.style.left = `${Math.max(GAP, Math.min(left, document.documentElement.clientWidth - box.offsetWidth - GAP))}px`
      box.style.top = `${Math.max(GAP, top)}px`
    }
    if (!box.matches(":popover-open")) box.showPopover()
    place()
    field.current?.focus({ preventScroll: true })
    field.current?.select()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)
    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [manual])

  function copied() {
    clearTimeout(timer.current)
    setStatus("copied")
    timer.current = setTimeout(() => setStatus("idle"), resetAfter)
  }

  async function copy() {
    locked.current = true
    clearTimeout(timer.current)
    const text = typeof value === "string" ? value : quietRetry(value)
    if (typeof text !== "string") timer.current = setTimeout(() => setStatus("pending"), SPINNER_DELAY)
    // Starts before anything is awaited, while the press still counts.
    const written = write(text).then(
      () => true,
      () => false,
    )
    try {
      const ready = await text
      if (await written) copied()
      else {
        clearTimeout(timer.current)
        setStatus("idle")
        setManual(ready)
      }
    } catch {
      clearTimeout(timer.current)
      setStatus("error")
    }
    locked.current = false
  }

  const labels: Record<Status, React.ReactNode> = { idle: children, pending: null, copied: copiedText, error: errorText }
  // While it waits the label stays, and only the icon turns.
  const label = status === "pending" ? "idle" : status
  const hasLabel = children !== undefined && children !== null

  return (
    <>
      <button
        {...props}
        type={type}
        data-status={status}
        aria-label={ariaLabel ?? (hasLabel ? undefined : "Copy")}
        aria-busy={status === "pending" || undefined}
        aria-disabled={status === "pending" || props["aria-disabled"]}
        onClick={(event) => {
          if (locked.current) return event.preventDefault()
          onClick?.(event)
          if (event.defaultPrevented) return
          button.current = event.currentTarget
          void copy()
        }}
        className={cn(
          "inline-flex min-h-10 min-w-10 max-w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg border border-input bg-card text-sm font-medium text-foreground shadow-xs outline-none select-none pointer-coarse:min-h-11 pointer-coarse:min-w-11",
          "transition-[scale,box-shadow,background-color] duration-150 ease-out motion-reduce:transition-none hover:bg-accent active:scale-[0.97] active:shadow-none motion-reduce:active:scale-100",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-default",
          hasLabel && "px-3.5 py-2",
          className,
        )}
      >
        <span aria-hidden="true" className="grid size-4 shrink-0">
          {(Object.keys(icons) as Status[]).map((key) => (
            <span
              key={key}
              className={cn(
                "col-start-1 row-start-1 transition-[opacity,scale] duration-400 ease-[var(--ease-out),var(--ease-spring)] motion-reduce:transition-none",
                key !== status && "scale-50 opacity-0",
              )}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={key === "idle" ? 2 : 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={cn("size-4", key === "pending" && status === key && "animate-spin motion-reduce:animate-none")}
              >
                <path
                  d={icons[key]}
                  pathLength={key === "copied" ? 1 : undefined}
                  // The tick draws itself.
                  className={key === "copied" ? "transition-[stroke-dashoffset] duration-400 ease-out [stroke-dasharray:1] motion-reduce:transition-none" : undefined}
                  style={key === "copied" ? { strokeDashoffset: status === key ? 0 : 1 } : undefined}
                />
              </svg>
            </span>
          ))}
        </span>
        {hasLabel && (
          // Every label takes its room from the start, so the width never changes.
          <span className="grid min-w-0 justify-items-start">
            {(["idle", "copied", "error"] as const).map((key) => (
              <span
                key={key}
                aria-hidden={key !== label || undefined}
                className={cn(
                  "col-start-1 row-start-1 max-w-full truncate transition-[opacity,filter] duration-300 ease-out motion-reduce:transition-none",
                  key !== label && "opacity-0 blur-[3px]",
                )}
              >
                {labels[key]}
              </span>
            ))}
          </span>
        )}
      </button>
      <span role="status" className="sr-only">
        {status === "copied" ? copiedText : status === "pending" ? pendingText : ""}
      </span>
      <span role="alert" className="sr-only">
        {status === "error" ? errorText : ""}
      </span>
      <span
        ref={popover}
        popover="auto"
        onToggle={(event) => {
          if (event.newState === "closed") setManual(null)
        }}
        className="fixed inset-auto m-0 w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-popover p-3 text-sm text-foreground shadow-xl shadow-black/5 transition-opacity duration-200 ease-out starting:opacity-0 motion-reduce:transition-none"
      >
        {manual !== null && (
          <label className="block">
            <span className="block font-medium">{manualText}</span>
            <textarea
              ref={field}
              readOnly
              value={manual}
              rows={manual.includes("\n") ? 4 : 2}
              onFocus={(event) => event.currentTarget.select()}
              // Once it is copied by hand there is nothing left to do here. After the event, so the copy goes through.
              onCopy={() =>
                setTimeout(() => {
                  popover.current?.hidePopover()
                  copied()
                })
              }
              className="mt-2 block w-full resize-none rounded-lg border border-input bg-card px-2.5 py-2 text-base break-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 md:text-sm"
            />
          </label>
        )}
      </span>
    </>
  )
}
