"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type UptimeState = "ok" | "degraded" | "down" | "unknown"

export type UptimeDay = {
  /** Such as "2027-03-10", in UTC. */
  date: string
  state: UptimeState
  /** The part of the day it worked, from 0 to 1. */
  uptime?: number
  /** What happened, in a few words. */
  note?: string
}

export type UptimeBarProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** The name of the service. */
  label: string
  /** Gets how it is now and its days, in any order. A day that is missing is unknown. If it rejects it is tried once more. Change the key to load another service. */
  load: (signal: AbortSignal) => Promise<{ now: UptimeState; days: UptimeDay[] }>
  /** How many days, up to the newest. */
  days?: number
  /** Milliseconds until it looks again by itself. 0 turns that off, and a hidden tab waits. */
  refreshEvery?: number
  /** The words for each state. */
  stateText?: Partial<Record<UptimeState, string>>
  /** The line over the bars while no day is picked. */
  overallText?: (percent: string, days: number) => string
  /** For the names of the days and the time. */
  locale?: string
  checkedText?: (time: string) => string
  refreshText?: string
  errorText?: string
  retryText?: string
}

const DAY = 86_400_000
const WORDS: Record<UptimeState, string> = { ok: "Working", degraded: "Slow", down: "Down", unknown: "No data" }
// Each has its own height and its own sign, so the colour is never alone.
const STATES: Record<UptimeState, { bar: string; ink: string; path: string }> = {
  ok: { bar: "h-full bg-[#00b894]", ink: "text-[#00b894]", path: "m7.5 12.5 3 3 6-6.5" },
  degraded: { bar: "h-2/3 bg-[#d28e05]", ink: "text-[#d28e05]", path: "M12 7v6M12 16.5v.01" },
  down: { bar: "h-1/3 bg-destructive", ink: "text-destructive", path: "m8.5 8.5 7 7M15.5 8.5l-7 7" },
  unknown: { bar: "h-1 bg-input", ink: "text-muted-foreground", path: "M8 12h8" },
}

/** Rounded down, so a bad minute never reads as 100%. */
const percent = (part: number) => `${Math.floor(part * 10_000 + 1e-6) / 100}%`

function Sign({ state }: { state: UptimeState }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4.5 shrink-0", STATES[state].ink)}>
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <path d={STATES[state].path} className="stroke-card" />
    </svg>
  )
}

/** How a service has done, day by day, and how it is right now. */
export function UptimeBar({
  label,
  load,
  days: length = 60,
  refreshEvery = 60_000,
  stateText,
  overallText = (percent, days) => `${percent} up over ${days} days`,
  locale = "en",
  checkedText = (time) => `Checked at ${time}`,
  refreshText = "Check again",
  errorText = "Couldn’t check.",
  retryText = "Try again",
  className,
  ...props
}: UptimeBarProps) {
  const [attempt, setAttempt] = React.useState(0)
  const [shown, setShown] = React.useState<{ run: number; time: number; now: UptimeState; days: UptimeDay[] }>()
  const [failedRun, setFailedRun] = React.useState<number>()
  const [at, setAt] = React.useState<number>()

  const failed = failedRun === attempt
  const waiting = !failed && shown?.run !== attempt

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (loaded) => controller.signal.aborted || setShown({ run: attempt, time: Date.now(), ...loaded }),
      () => controller.signal.aborted || setFailedRun(attempt),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [attempt])

  React.useEffect(() => {
    if (waiting || !refreshEvery) return
    const controller = new AbortController()
    const again = () => setAttempt((old) => old + 1)
    const timer = setTimeout(() => {
      if (document.hidden) document.addEventListener("visibilitychange", again, { once: true, signal: controller.signal })
      else again()
    }, refreshEvery)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [waiting, attempt, refreshEvery])

  const days = React.useMemo(() => {
    const known = new Map((shown?.days ?? []).map((day) => [Date.parse(day.date.slice(0, 10)), day]))
    let newest = -Infinity
    for (const time of known.keys()) if (time > newest) newest = time
    if (!Number.isFinite(newest)) return []
    const name = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    return Array.from({ length }, (_, i) => {
      const time = newest - (length - 1 - i) * DAY
      return { state: "unknown" as UptimeState, ...known.get(time), name: name.format(time) }
    })
  }, [shown?.days, length, locale])

  const measured = days.flatMap((day) => (day.state !== "unknown" && day.uptime !== undefined ? [day.uptime] : []))
  const overall = measured.length ? percent(measured.reduce((sum, part) => sum + part, 0) / measured.length) : undefined
  const words = (state: UptimeState) => stateText?.[state] ?? WORDS[state]
  const active = at === undefined ? undefined : days[at]
  const spoken = active ?? days.at(-1)
  const detail = (day: (typeof days)[number]) => [words(day.state), day.uptime !== undefined && day.state !== "unknown" && percent(day.uptime), day.note].filter(Boolean).join(" · ")

  function point(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(days.length - 1, Math.floor(((event.clientX - box.x) / box.width) * days.length))))
  }

  const refresh = () => {
    if (!waiting) setAttempt(attempt + 1)
  }

  return (
    <section {...props} aria-label={label} aria-busy={waiting || undefined} className={cn("w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
        <p className="min-w-0 truncate font-medium">{label}</p>
        <div className="flex shrink-0 items-center gap-1">
          {shown ? (
            <p className="flex items-center gap-1.5 font-medium">
              <Sign state={shown.now} />
              {words(shown.now)}
            </p>
          ) : (
            <span aria-hidden="true" className={cn("h-5 w-20 rounded-full bg-secondary", waiting && "motion-safe:animate-pulse")} />
          )}
          <button
            type="button"
            aria-label={failed ? retryText : refreshText}
            aria-disabled={waiting || undefined}
            onClick={refresh}
            className="-mr-2 flex size-8 cursor-pointer touch-manipulation items-center justify-center rounded-full text-muted-foreground outline-none transition-[color,background-color,scale] duration-200 ease-out hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.94] aria-disabled:cursor-default motion-reduce:transition-none pointer-coarse:size-11"
          >
            {/* One turn for each look, also for the ones it takes by itself. */}
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" style={{ rotate: `${attempt * 360}deg` }} className="size-4 transition-[rotate] duration-700 ease-out motion-reduce:transition-none"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 4.5V11h-6.5" /></svg>
          </button>
        </div>
      </div>

      <div className="mt-2 flex h-5 min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        {active ? (
          <p className="truncate"><span className="font-medium text-foreground">{active.name}</span> · {detail(active)}</p>
        ) : shown ? (
          <p className="truncate">{overall ? overallText(overall, measured.length) : words("unknown")}</p>
        ) : failed ? (
          <p>
            {errorText}{" "}
            <button type="button" onClick={(event) => {
              // This button goes away. The round one does the same and stays.
              event.currentTarget.closest("section")!.querySelector("button")!.focus()
              refresh()
            }} className="cursor-pointer rounded font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">{retryText}</button>
          </p>
        ) : (
          <span aria-hidden="true" className="h-4 w-40 rounded-md bg-secondary motion-safe:animate-pulse" />
        )}
      </div>

      <div className="relative mt-4 h-10 rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
        <div aria-hidden="true" className={cn("flex h-full items-end", !shown && waiting && "motion-safe:animate-pulse")}>
          {/* ponytail: past about 90 days the bars are too thin on a phone. Load fewer there, or group them by week. */}
          {Array.from({ length }, (_, i) => {
            const state = days[i]?.state ?? "unknown"
            return (
              <span key={i} className="flex h-full min-w-0 flex-1 items-end px-px">
                <span className={cn("w-full origin-bottom rounded-[2px] transition-[height,opacity,scale,background-color] duration-300 ease-out motion-reduce:transition-none", shown ? STATES[state].bar : "h-full bg-secondary", active && (i === at ? "scale-y-110" : "opacity-40"))} />
              </span>
            )
          })}
        </div>
        {/* A native slider on top: the arrow keys and screen readers come with it. */}
        {spoken && (
          <input
            type="range"
            aria-label={label}
            aria-valuetext={`${spoken.name}: ${detail(spoken)}`}
            min={0}
            max={days.length - 1}
            value={at ?? days.length - 1}
            onChange={(event) => setAt(event.currentTarget.valueAsNumber)}
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && setAt((old) => old ?? days.length - 1)}
            onBlur={() => setAt(undefined)}
            onPointerDown={(event) => {
              event.preventDefault()
              event.currentTarget.focus({ preventScroll: true })
              point(event)
            }}
            onPointerMove={point}
            // After a tap it stays until you tap somewhere else.
            onPointerLeave={(event) => event.pointerType !== "touch" && setAt(undefined)}
            className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
          />
        )}
      </div>
      <div className="mt-2 flex min-h-4 justify-between gap-3 text-xs leading-4 text-muted-foreground">
        <span className="shrink-0">{days[0]?.name}</span>
        {shown && <span className="text-right">{failed && `${errorText} `}{checkedText(new Date(shown.time).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }))}</span>}
      </div>
      <span role="status" className="sr-only">{failed ? errorText : shown ? `${label}: ${words(shown.now)}` : ""}</span>
    </section>
  )
}
