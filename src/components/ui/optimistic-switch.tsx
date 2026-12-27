"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type OptimisticSwitchProps = Omit<React.ComponentProps<"input">, "type" | "checked" | "children"> & {
  label: React.ReactNode
  description?: React.ReactNode
  /** Saves the new value. If it rejects it is tried once more, and then the switch goes back. The signal aborts when a newer flip replaces this one. */
  onSave: (next: boolean, signal: AbortSignal) => unknown
  /** Why it flipped back. A function gets what onSave threw. */
  errorText?: string | ((error: unknown) => string)
  retryText?: string
  /** Announced when saving takes a while. */
  savingText?: string
  /** Announced when it saved. */
  savedText?: string
}

const SPINNER_DELAY = 150

/** Flips at once and saves behind. Only the last flip counts. */
export function OptimisticSwitch({
  label,
  description,
  onSave,
  errorText = "Couldn’t save, so it’s back as it was.",
  retryText = "Retry",
  savingText = "Saving",
  savedText = "Saved",
  defaultChecked = false,
  id,
  disabled,
  className,
  onChange,
  "aria-describedby": describedBy,
  ref,
  ...props
}: OptimisticSwitchProps) {
  const [checked, setChecked] = React.useState(defaultChecked)
  const [status, setStatus] = React.useState<"idle" | "saving" | "slow" | "saved" | "error">("idle")
  // The message outlives the error, so it can close without going blank.
  const [failure, setFailure] = React.useState({ message: "", next: false })
  const latest = React.useRef(0)
  // The newest value the server said yes to, and which flip it was.
  const saved = React.useRef({ id: 0, value: defaultChecked })
  const controller = React.useRef<AbortController>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const input = React.useRef<HTMLInputElement>(null)
  const thumb = React.useRef<HTMLSpanElement>(null)
  const auto = React.useId()
  const inputId = id ?? auto
  const failed = status === "error"

  React.useImperativeHandle(ref, () => input.current!, [])

  // A save in flight is left to finish: leaving the page does not take the flip back.
  React.useEffect(() => () => clearTimeout(timer.current), [])

  async function save(next: boolean) {
    controller.current?.abort()
    const { signal } = (controller.current = new AbortController())
    const turn = ++latest.current
    setChecked(next)
    setStatus("saving")
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus("slow"), SPINNER_DELAY)
    try {
      await quietRetry(() => onSave(next, signal), signal)
    } catch (error) {
      if (turn !== latest.current) return
      clearTimeout(timer.current)
      setChecked(saved.current.value)
      setFailure({ message: typeof errorText === "function" ? errorText(error) : errorText, next })
      setStatus("error")
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // It lands against the end it came from, and bounces.
        const d = next ? 1 : -1
        thumb.current?.animate({ transform: [0, 0, 6 * d, 0, 3 * d, 0].map((x) => `translateX(${x}px)`) }, { duration: 600, easing: "ease-out" })
      }
      return
    }
    if (turn > saved.current.id) saved.current = { id: turn, value: next }
    if (turn !== latest.current) return
    clearTimeout(timer.current)
    setStatus("saved")
  }

  return (
    <div className={cn("flex w-full items-start justify-between gap-4 text-sm", disabled && "opacity-50", className)}>
      <div className="min-w-0 flex-1">
        <label htmlFor={inputId} className={cn("block font-medium", !disabled && "cursor-pointer")}>{label}</label>
        {description && <p id={`${inputId}-d`} className="text-muted-foreground">{description}</p>}
        <div
          inert={!failed}
          className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", failed ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
        >
          <div className="overflow-hidden">
            <p className="flex flex-wrap items-center gap-x-2 pt-1 text-muted-foreground">
              {failure.message}
              <button
                type="button"
                onClick={() => {
                  // This button is about to go.
                  input.current?.focus()
                  void save(failure.next)
                }}
                className="cursor-pointer rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                {retryText}
              </button>
            </p>
          </div>
        </div>
      </div>

      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input
          {...props}
          ref={input}
          id={inputId}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-busy={status === "saving" || status === "slow" || undefined}
          aria-describedby={cn(description && `${inputId}-d`, describedBy) || undefined}
          onChange={(event) => {
            onChange?.(event)
            if (!event.defaultPrevented) void save(event.target.checked)
          }}
          className="peer absolute -inset-x-0.5 -inset-y-2.5 z-10 m-0 cursor-pointer appearance-none opacity-0 disabled:cursor-default"
        />
        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-input transition-colors duration-200 ease-out peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background motion-reduce:transition-none" />
        <span
          ref={thumb}
          aria-hidden="true"
          data-slot="thumb"
          className="pointer-events-none absolute top-0.5 left-0.5 grid h-5 w-5 place-items-center rounded-full bg-background text-muted-foreground shadow-xs transition-[translate,width] duration-400 ease-spring peer-checked:translate-x-5 peer-checked:text-primary peer-enabled:peer-active:w-6 peer-checked:peer-enabled:peer-active:translate-x-4 motion-reduce:transition-none dark:bg-foreground dark:peer-checked:bg-primary-foreground"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            className={cn("size-3 transition-opacity duration-200", status === "slow" ? "animate-spin motion-reduce:animate-none" : "opacity-0")}
          >
            <path d="M21 12a9 9 0 1 1-6.2-8.56" />
          </svg>
        </span>
      </span>

      <span role="status" className="sr-only">
        {status === "slow" ? savingText : status === "saved" ? savedText : ""}
      </span>
      <span role="alert" className="sr-only">
        {failed ? failure.message : ""}
      </span>
    </div>
  )
}
