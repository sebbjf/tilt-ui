"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type AutosaveFieldProps = Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "children"> & {
  label: string
  /** The text at the start. Change the key to load another one. */
  defaultValue?: string
  /** Saves the text. The signal aborts when a newer save replaces this one. */
  onSave: (value: string, signal: AbortSignal) => unknown
  /** Pause in typing before it saves, in ms. */
  delay?: number
  hintText?: string
  unsavedText?: string
  savingText?: string
  savedText?: string
  /** While it keeps trying by itself. */
  retryingText?: string
  errorText?: string
  retryText?: string
}

type Status = "idle" | "unsaved" | "saving" | "saved" | "retrying" | "error"

const SPINNER_DELAY = 150
// It tries again by itself after each of these, in ms. Only then is it the person's problem.
const RETRIES = [1500, 4000, 10000]

/** One ring that is a dot, a spinner, a tick or a warning. */
function StatusIcon({ status }: { status: Status }) {
  const draw = (on: boolean) => ({ strokeDashoffset: on ? 0 : 1, transitionDelay: on ? "150ms" : "0ms" })
  const line = "transition-[stroke-dashoffset,opacity] duration-300 ease-out [stroke-dasharray:1] motion-reduce:transition-none"
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 overflow-visible">
      <g className={cn("origin-center", status === "saving" && "animate-spin motion-reduce:animate-none")}>
        <circle
          cx="12"
          cy="12"
          r="9"
          pathLength={100}
          vectorEffect="non-scaling-stroke"
          className={cn(
            "origin-center fill-transparent transition-[scale,fill,stroke-dasharray,opacity] duration-400 ease-spring motion-reduce:transition-none",
            status === "idle" && "scale-0 opacity-0",
            (status === "unsaved" || status === "retrying") && "scale-[0.25] fill-current",
            status === "saved" && "scale-110",
          )}
          style={{ strokeDasharray: status === "saving" ? "68 32" : "100 0" }}
        />
      </g>
      <path d="M8 12.5l3 3 5-6" pathLength={1} className={cn(line, status !== "saved" && "opacity-0")} style={draw(status === "saved")} />
      <path d="M12 7.5v5.5" pathLength={1} className={cn(line, status !== "error" && "opacity-0")} style={draw(status === "error")} />
      <path d="M12 16.5h.01" className={cn("transition-opacity delay-200 duration-200", status !== "error" && "opacity-0 delay-0")} />
    </svg>
  )
}

export function AutosaveField({
  label,
  defaultValue = "",
  onSave,
  delay = 800,
  hintText = "Saves on its own",
  unsavedText = "Unsaved",
  savingText = "Saving…",
  savedText = "Saved",
  retryingText = "Not saved yet, trying again",
  errorText = "Couldn’t save",
  retryText = "Retry",
  id: givenId,
  className,
  onChange,
  onBlur,
  ref,
  ...props
}: AutosaveFieldProps) {
  const autoId = React.useId()
  const id = givenId ?? autoId
  const [status, setStatus] = React.useState<Status>("idle")
  const field = React.useRef<HTMLTextAreaElement>(null)
  const text = React.useRef(defaultValue)
  // What the server is known to have, or null once a save was sent and not yet confirmed.
  const stored = React.useRef<string | null>(defaultValue)
  const sending = React.useRef<string | null>(null)
  const request = React.useRef<AbortController>(undefined)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const spinnerTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const tries = React.useRef(0)
  const latest = React.useRef(onSave)

  React.useImperativeHandle(ref, () => field.current!, [])
  React.useEffect(() => {
    latest.current = onSave
  })

  function stopTimers() {
    clearTimeout(timer.current)
    clearTimeout(spinnerTimer.current)
    timer.current = undefined
  }

  // Leaving before the pause ran out still sends the words. A save in flight is left to finish.
  React.useEffect(
    () => () => {
      if (timer.current === undefined) return
      stopTimers()
      request.current?.abort()
      void (async () => latest.current(text.current, new AbortController().signal))().catch(() => {})
    },
    [],
  )

  const dirty = status !== "idle" && status !== "saved"
  React.useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  async function save() {
    stopTimers()
    const value = text.current
    if (sending.current === value) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    sending.current = value
    stored.current = null
    // Between tries the words stay the same, so the line does not flicker.
    if (!tries.current) spinnerTimer.current = setTimeout(() => setStatus("saving"), SPINNER_DELAY)
    let failed = false
    try {
      await latest.current(value, controller.signal)
    } catch {
      failed = true
    }
    if (request.current !== controller) return
    sending.current = null
    if (!failed) stored.current = value
    // Newer words are waiting for their own save, so this answer says nothing about them.
    if (text.current !== value) return
    clearTimeout(spinnerTimer.current)
    const wait = failed ? RETRIES[tries.current++] : undefined
    if (wait) {
      setStatus("retrying")
      timer.current = setTimeout(save, wait)
      return
    }
    tries.current = 0
    setStatus(failed ? "error" : "saved")
  }

  function change(value: string) {
    text.current = value
    tries.current = 0
    stopTimers()
    if (value === stored.current) return setStatus("saved")
    if (value === sending.current) return setStatus("saving")
    setStatus("unsaved")
    timer.current = setTimeout(save, delay)
  }

  const words: Record<Status, string> = { idle: hintText, unsaved: unsavedText, saving: savingText, saved: savedText, retrying: retryingText, error: errorText }

  return (
    <div className="w-full text-sm">
      <label htmlFor={id} className="font-medium text-foreground">
        {label}
      </label>
      <textarea
        {...props}
        ref={field}
        id={id}
        defaultValue={defaultValue}
        onChange={(event) => {
          onChange?.(event)
          change(event.target.value)
        }}
        onBlur={(event) => {
          onBlur?.(event)
          if (timer.current !== undefined) void save()
        }}
        className={cn(
          "mt-2 block min-h-28 w-full resize-y rounded-xl border border-input bg-card px-3 py-2.5 text-base leading-relaxed text-foreground shadow-xs outline-none md:text-sm",
          "transition-[border-color,box-shadow] duration-200 ease-out placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
          status === "error" && "border-destructive",
          className,
        )}
      />
      <div className="mt-1 flex min-h-9 items-center justify-between gap-3 pointer-coarse:min-h-11">
        <div aria-hidden="true" className={cn("flex min-w-0 items-center gap-2 text-muted-foreground transition-colors duration-200", status === "saved" && "text-foreground", status === "error" && "font-medium text-destructive")}>
          {status !== "idle" && <StatusIcon status={status} />}
          {/* The ring stays mounted from the first keystroke on, so each state morphs into the next. */}
          <span className="grid">
            {(Object.keys(words) as Status[]).map((key) => (
              <span key={key} className={cn("col-start-1 row-start-1 transition-[opacity,translate,filter] duration-300 ease-out motion-reduce:transition-none", key !== status && "translate-y-2 opacity-0 blur-[3px]")}>
                {words[key]}
              </span>
            ))}
          </span>
        </div>
        {status === "error" && (
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              field.current?.focus()
              void save()
            }}
            className="h-9 shrink-0 cursor-pointer rounded-lg border border-input bg-card px-3 font-medium text-foreground shadow-xs outline-none transition-[scale,background-color,opacity] duration-150 hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring starting:opacity-0 pointer-coarse:h-11"
          >
            {retryText}
          </button>
        )}
      </div>
      <span role="status" className="sr-only">
        {status === "saving" ? savingText : status === "saved" ? savedText : status === "retrying" ? retryingText : ""}
      </span>
      <span role="alert" className="sr-only">
        {status === "error" ? errorText : ""}
      </span>
    </div>
  )
}
