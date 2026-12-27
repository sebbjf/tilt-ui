"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type NumberStepperProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "min" | "max" | "step" | "children"> & {
  label: string
  /** The saved number at the start. Change the key to load another one. */
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  /** Saves the number once the presses stop. If it rejects it is tried once more, and then goes back to the last saved one. */
  onSave: (value: number, signal: AbortSignal) => unknown
  /** Quiet time before it saves, in ms. */
  delay?: number
  decreaseText?: string
  increaseText?: string
  savingText?: string
  savedText?: string
  errorText?: (saved: number, error: unknown) => string
  retryText?: string
}

const SPINNER_DELAY = 150
const BUTTON =
  "grid size-8 shrink-0 cursor-pointer touch-none select-none place-items-center rounded-lg bg-card text-foreground shadow-xs outline-none transition-[scale,opacity,background-color] duration-150 ease-out hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:shadow-none pointer-coarse:size-11"

export function NumberStepper({
  label,
  defaultValue = 0,
  min = -Infinity,
  max = Infinity,
  step = 1,
  onSave,
  delay = 600,
  decreaseText = "Decrease",
  increaseText = "Increase",
  savingText = "Saving…",
  savedText = "Saved",
  errorText = (saved) => `Couldn’t save, so it’s back to ${saved}.`,
  retryText = "Retry",
  id: givenId,
  className,
  disabled,
  onBlur,
  onKeyDown,
  ref,
  ...props
}: NumberStepperProps) {
  const autoId = React.useId()
  const id = givenId ?? autoId
  const [view, setView] = React.useState({ value: defaultValue, from: defaultValue })
  // What is being typed, until Enter or blur.
  const [draft, setDraft] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved">("idle")
  const [failed, setFailed] = React.useState<{ value: number; message: string }>()
  const field = React.useRef<HTMLInputElement>(null)
  const digits = React.useRef<HTMLDivElement>(null)
  const value = React.useRef(defaultValue)
  const stored = React.useRef(defaultValue)
  const request = React.useRef<AbortController>(undefined)
  // A save was replaced halfway, so nobody knows what the server has until the next one works.
  const unsure = React.useRef(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const spinnerTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const holdTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = React.useRef({ onSave, errorText })

  React.useImperativeHandle(ref, () => field.current!, [])
  React.useEffect(() => {
    latest.current = { onSave, errorText }
  })
  React.useEffect(
    () => () => {
      clearTimeout(holdTimer.current)
      clearTimeout(spinnerTimer.current)
      if (timer.current === undefined) return
      // Leaving before the quiet time ran out still sends the number.
      clearTimeout(timer.current)
      timer.current = undefined
      request.current?.abort()
      void (async () => latest.current.onSave(value.current, new AbortController().signal))().catch(() => {})
    },
    [],
  )

  function show(next: number) {
    const from = value.current
    value.current = next
    setView({ value: next, from })
  }

  async function save() {
    clearTimeout(timer.current)
    timer.current = undefined
    const sent = value.current
    // Back where it was, with nothing on its way: there is nothing to send.
    if (sent === stored.current && !request.current && !unsure.current) return
    if (request.current) {
      request.current.abort()
      unsure.current = true
    }
    const controller = new AbortController()
    request.current = controller
    clearTimeout(spinnerTimer.current)
    spinnerTimer.current = setTimeout(() => setStatus("saving"), SPINNER_DELAY)
    let failure: { error: unknown } | undefined
    try {
      await quietRetry(() => latest.current.onSave(sent, controller.signal), controller.signal)
    } catch (error) {
      failure = { error }
    }
    if (request.current !== controller) return
    request.current = undefined
    clearTimeout(spinnerTimer.current)
    if (!failure) {
      stored.current = sent
      unsure.current = false
    }
    // A newer number is waiting to be sent, and it will have its own answer.
    if (timer.current !== undefined) return setStatus("idle")
    if (!failure) return setStatus("saved")
    setStatus("idle")
    setFailed({ value: sent, message: latest.current.errorText(stored.current, failure.error) })
    show(stored.current)
  }

  function change(wanted: number) {
    const next = Math.min(max, Math.max(min, wanted))
    setDraft(null)
    if (next !== wanted && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // It leans into the limit and springs back.
      const way = wanted > next ? 1 : -1
      digits.current?.animate({ translate: ["0", `${way * 7}px`, `${way * -3}px`, `${way}px`, "0"] }, { duration: 320, easing: "ease-out" })
    }
    if (next === value.current) return
    show(next)
    setFailed(undefined)
    setStatus("idle")
    clearTimeout(timer.current)
    timer.current = setTimeout(save, delay)
  }

  /** The number to step from: what is typed, if anything. */
  const base = () => (draft !== null && Number.isFinite(parseFloat(draft)) ? parseFloat(draft) : value.current)
  const decimals = (n: number) => String(n).split(".")[1]?.length ?? 0
  // Rounded, so 0.1 + 0.2 reads as 0.3.
  const stepped = (from: number, by: number) => Number((from + by).toFixed(Math.max(decimals(from), decimals(step))))

  function commit() {
    if (draft === null) return
    const typed = parseFloat(draft)
    if (Number.isFinite(typed)) change(typed)
    else setDraft(null)
  }

  const release = () => clearTimeout(holdTimer.current)

  function stepper(way: 1 | -1, name: string, path: string) {
    return (
      <button
        type="button"
        aria-label={`${name} ${label}`}
        aria-controls={id}
        disabled={disabled}
        aria-disabled={(way > 0 ? view.value >= max : view.value <= min) || undefined}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          release()
          change(stepped(base(), way * step))
          // Held down, it repeats.
          const repeat = (wait: number) => {
            holdTimer.current = setTimeout(() => {
              const before = value.current
              change(stepped(before, way * step))
              // At the limit it bumps once and rests.
              if (value.current !== before) repeat(80)
            }, wait)
          }
          repeat(400)
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        // A click without a pointer comes from the keyboard or a screen reader.
        onClick={(event) => {
          if (event.detail === 0) change(stepped(base(), way * step))
        }}
        className={BUTTON}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="size-4">
          <path d={path} />
        </svg>
      </button>
    )
  }

  const now = String(view.value)
  const before = String(view.from)
  const up = view.value >= view.from

  return (
    <div className={cn("w-fit max-w-full text-sm", className)}>
      <label htmlFor={id} className="font-medium text-foreground">
        {label}
      </label>
      <div className={cn("mt-2 flex w-fit items-center gap-1 rounded-xl bg-secondary p-1", disabled && "opacity-50")}>
        {stepper(-1, decreaseText, "M5 12h14")}
        <div ref={digits} className="relative h-8 w-16 text-base font-semibold tabular-nums pointer-coarse:h-11">
          <input
            {...props}
            ref={field}
            id={id}
            type="number"
            inputMode={min < 0 ? "text" : "decimal"}
            min={Number.isFinite(min) ? min : undefined}
            max={Number.isFinite(max) ? max : undefined}
            step={step}
            disabled={disabled}
            value={draft ?? now}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={(event) => {
              onBlur?.(event)
              commit()
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event)
              if (event.defaultPrevented) return
              const keys: Record<string, () => number> = {
                ArrowUp: () => stepped(base(), step),
                ArrowDown: () => stepped(base(), -step),
                PageUp: () => stepped(base(), step * 10),
                PageDown: () => stepped(base(), -step * 10),
                ...(Number.isFinite(min) && { Home: () => min }),
                ...(Number.isFinite(max) && { End: () => max }),
              }
              const to = keys[event.key]?.()
              if (to !== undefined) {
                event.preventDefault()
                change(to)
              } else if (event.key === "Enter") commit()
              else if (event.key === "Escape") setDraft(null)
            }}
            className={cn(
              "size-full rounded-lg bg-transparent text-center outline-none [appearance:textfield] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
              // The rolling digits stand in for the input's own, until someone types.
              draft === null ? "text-transparent caret-foreground" : "text-foreground",
            )}
          />
          {draft === null && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center text-foreground">
              {[...now].map((char, i) => {
                // Matched from the right, so units stay units when a digit appears.
                const old = before[before.length - now.length + i]
                return (
                  <span key={now.length - i} className="relative inline-block overflow-hidden leading-8">
                    {old === char ? (
                      char
                    ) : (
                      <React.Fragment key={`${before}>${now}`}>
                        <span style={{ "--roll": up ? "100%" : "-100%" } as React.CSSProperties} className="inline-block transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none starting:translate-y-(--roll) starting:opacity-0">
                          {char}
                        </span>
                        <span style={{ "--roll": up ? "-100%" : "100%" } as React.CSSProperties} className="absolute inset-0 translate-y-(--roll) opacity-0 transition-[translate,opacity] duration-300 ease-out motion-reduce:hidden starting:translate-y-0 starting:opacity-100">
                          {old}
                        </span>
                      </React.Fragment>
                    )}
                  </span>
                )
              })}
            </span>
          )}
        </div>
        {stepper(1, increaseText, "M12 5v14M5 12h14")}
      </div>
      {/* Takes the width of the control, so a long message wraps instead of pushing things. */}
      <div className="mt-1.5 flex min-h-10 w-0 min-w-full items-start gap-1 text-muted-foreground">
        <p role="status" className={cn("transition-opacity duration-200 starting:opacity-0", failed && "sr-only")}>
          {status === "saving" ? savingText : status === "saved" ? savedText : ""}
        </p>
        <div>
          <p role="alert">
            {failed?.message}
          </p>
          {failed && (
            <button
              type="button"
              onClick={() => {
                field.current?.focus()
                setFailed(undefined)
                change(failed.value)
                void save()
              }}
              className="-ml-1 cursor-pointer rounded-md px-1 font-medium text-foreground underline underline-offset-4 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              {retryText}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
