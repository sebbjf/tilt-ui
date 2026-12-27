"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type Availability = { available: boolean; suggestions?: string[] }

export type AvailabilityInputProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "prefix" | "children" | "type"> & {
  label: string
  /** Asks the server. Rejecting means it could not check, which is not the same as taken. It is tried once more first. */
  check: (value: string, signal: AbortSignal) => Promise<Availability>
  defaultValue?: string
  /** Fixed text before the value. On its own, without a text, it is the address of the site it runs on. */
  prefix?: string | boolean
  suffix?: string
  /** Pause in typing before it checks, in ms. */
  delay?: number
  checkingText?: string
  availableText?: string
  takenText?: string
  errorText?: string
  retryText?: string
  suggestionsText?: string
}

const SPINNER_DELAY = 150

// The address never changes while the page is open. The server does not know it, so it comes in with hydration.
const never = () => () => {}
const siteAddress = () => `${window.location.host.replace(/^www\./, "")}/`

export function AvailabilityInput({
  label,
  check,
  defaultValue = "",
  prefix: givenPrefix,
  suffix,
  delay = 400,
  checkingText = "Checking…",
  availableText = "Available",
  takenText = "Already taken",
  errorText = "Couldn’t check.",
  retryText = "Retry",
  suggestionsText = "Suggestions",
  id: givenId,
  className,
  onChange,
  ref,
  ...props
}: AvailabilityInputProps) {
  const autoId = React.useId()
  const id = givenId ?? autoId
  const site = React.useSyncExternalStore(never, siteAddress, () => "")
  const prefix = givenPrefix === true ? site : givenPrefix
  const [value, setValue] = React.useState(defaultValue)
  const [attempt, setAttempt] = React.useState(0)
  const [result, setResult] = React.useState<{ value: string; answer?: Availability }>()
  const [slow, setSlow] = React.useState(false)
  const field = React.useRef<HTMLInputElement>(null)
  // A retry or a picked suggestion does not wait for a pause in typing.
  const now = React.useRef(false)
  const latest = React.useRef(check)

  const query = value.trim()
  const current = result?.value === query ? result : undefined
  const state = !query ? "idle" : current ? (!current.answer ? "failed" : current.answer.available ? "free" : "taken") : slow ? "checking" : "waiting"
  const suggestions = state === "taken" ? (current?.answer?.suggestions ?? []) : []

  React.useImperativeHandle(ref, () => field.current!, [])
  React.useEffect(() => {
    latest.current = check
  })

  React.useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    let spinner: ReturnType<typeof setTimeout>
    const timer = setTimeout(
      async () => {
        now.current = false
        spinner = setTimeout(() => setSlow(true), SPINNER_DELAY)
        let answer: Availability | undefined
        try {
          answer = await quietRetry(() => latest.current(query, controller.signal), controller.signal)
        } catch {}
        if (controller.signal.aborted) return
        clearTimeout(spinner)
        setSlow(false)
        setResult({ value: query, answer })
      },
      now.current ? 0 : delay,
    )
    return () => {
      controller.abort()
      clearTimeout(timer)
      clearTimeout(spinner)
      setSlow(false)
    }
  }, [query, attempt, delay])

  // A form cannot be sent with a name that is taken or still being checked.
  React.useEffect(() => {
    field.current?.setCustomValidity(state === "taken" ? takenText : state === "checking" || state === "waiting" ? checkingText : "")
  }, [state, takenText, checkingText])

  function askNow(next: string) {
    now.current = true
    setValue(next)
    setResult(undefined)
    setAttempt((n) => n + 1)
    field.current?.focus()
  }

  const icon = "col-start-1 row-start-1 size-5 transition-[scale,rotate,opacity] duration-400 ease-spring motion-reduce:transition-none"
  const hidden = "scale-50 -rotate-45 opacity-0"
  const draw = "transition-[stroke-dashoffset] duration-300 ease-out [stroke-dasharray:1] motion-reduce:transition-none"

  return (
    <div className="w-full text-sm">
      <label htmlFor={id} className="font-medium text-foreground">
        {label}
      </label>
      <div
        className={cn(
          "mt-2 flex h-10 items-center rounded-lg border border-input bg-card pr-2.5 pl-3 text-base shadow-xs transition-[border-color,box-shadow] duration-200 ease-out focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 has-disabled:opacity-50 motion-reduce:transition-none pointer-coarse:h-11 md:text-sm",
          state === "taken" && "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
          state === "failed" && "border-dashed border-muted-foreground",
          className,
        )}
        // The fixed text is part of the field, so pressing it starts typing.
        onPointerDown={(event) => {
          if (event.target === field.current) return
          event.preventDefault()
          field.current?.focus()
        }}
      >
        {prefix && (
          <span id={`${id}prefix`} className="shrink-0 text-muted-foreground select-none">
            {prefix}
          </span>
        )}
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          {...props}
          ref={field}
          id={id}
          type="text"
          value={value}
          aria-invalid={state === "taken" || undefined}
          aria-describedby={cn(prefix && `${id}prefix`, suffix && `${id}suffix`, `${id}note`)}
          onChange={(event) => {
            onChange?.(event)
            setValue(event.target.value)
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
        />
        {suffix && (
          <span id={`${id}suffix`} className="shrink-0 text-muted-foreground select-none">
            {suffix}
          </span>
        )}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="ml-2 grid size-5 shrink-0">
          <g className={cn(icon, "origin-center", state === "waiting" ? "text-muted-foreground" : hidden)}>
            <path d="M8 12h.01M12 12h.01M16 12h.01" />
          </g>
          <g className={cn(icon, "origin-center text-muted-foreground", state !== "checking" && hidden)}>
            <path d="M20 12a8 8 0 1 1-5.5-7.6" className={cn("origin-center", state === "checking" && "animate-spin motion-reduce:animate-none")} />
          </g>
          <g className={cn(icon, "origin-center text-primary", state !== "free" && hidden)}>
            <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className={draw} style={{ strokeDashoffset: state === "free" ? 0 : 1 }} />
          </g>
          <g className={cn(icon, "origin-center text-destructive", state !== "taken" && hidden)}>
            <path d="M7 7l10 10M17 7 7 17" />
          </g>
          <g className={cn(icon, "origin-center text-muted-foreground", state !== "failed" && hidden)}>
            <path d="M12 3.5 22 20H2zM12 10v4M12 17h.01" strokeWidth="2" />
          </g>
        </svg>
      </div>
      {/* Room for the message and one row of suggestions, so nothing below moves. */}
      <div className="min-h-20 pt-1.5 pointer-coarse:min-h-24">
        <div id={`${id}note`} className="flex min-h-6 items-center gap-2">
          <p role="status" className={cn("font-medium empty:-mr-2", state === "taken" ? "text-destructive" : state === "free" ? "text-foreground" : "text-muted-foreground")}>
            {state === "free" ? availableText : state === "taken" ? takenText : state === "checking" ? checkingText : ""}
          </p>
          <p role="alert" className="font-medium text-muted-foreground">
            {state === "failed" ? errorText : ""}
          </p>
          {state === "failed" && (
            <button
              type="button"
              onClick={() => askNow(value)}
              className="-my-1 h-8 cursor-pointer rounded-lg px-2 font-medium text-foreground underline underline-offset-4 outline-none transition-[scale,background-color] duration-150 hover:bg-secondary active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
            >
              {retryText}
            </button>
          )}
        </div>
        {suggestions.length > 0 && (
          <ul aria-label={suggestionsText} className="mt-1.5 flex flex-wrap gap-2">
            {suggestions.map((suggestion, i) => (
              <li key={suggestion} style={{ transitionDelay: `${i * 70}ms` }} className="transition-[scale,opacity] duration-400 ease-spring motion-reduce:transition-none starting:scale-50 starting:opacity-0">
                <button
                  type="button"
                  disabled={props.disabled}
                  onClick={() => askNow(suggestion)}
                  className="h-8 cursor-pointer rounded-lg border border-input bg-card px-3 font-medium text-foreground shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
