"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type MetricData = {
  /** From the oldest to the newest. Values below 0 are drawn as 0. */
  points: { label: string; value: number }[]
  /** The total of the period before, to compare with. */
  previous?: number
}

export type MetricCardProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What is counted. */
  label: string
  /** The first one is loaded at the start. */
  periods: { id: string; label: string }[]
  /** Gets one period. If it rejects it is tried once more, and then the card stays on the one it had. */
  load: (period: string, signal: AbortSignal) => Promise<MetricData>
  /** Change it to load again, for a filter from outside. The old bars stay, dimmed, until the new ones come. */
  loadKey?: string | number
  formatValue?: (value: number) => string
  /** After the change, such as "vs. last week". */
  compareText?: string
  errorText?: (period: string) => string
  retryText?: string
}

/** A number with its history. Slide over the bars and the number becomes that of each one. */
export function MetricCard({
  label,
  periods,
  load,
  loadKey = "",
  formatValue = (value) => value.toLocaleString("en"),
  compareText = "vs. the period before",
  errorText = (period) => `Couldn’t load ${period}.`,
  retryText = "Try again",
  className,
  ...props
}: MetricCardProps) {
  const id = React.useId()
  const [period, setPeriod] = React.useState(periods[0]!.id)
  const [shown, setShown] = React.useState<{ period: string; loadKey: string | number; data: MetricData }>()
  const [failed, setFailed] = React.useState<string>()
  const [at, setAt] = React.useState<number>()
  const request = React.useRef<AbortController>(undefined)

  async function open(next: string) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setPeriod(next)
    setFailed(undefined)
    if (next === shown?.period && loadKey === shown.loadKey) return
    try {
      const data = await quietRetry(() => load(next, controller.signal), controller.signal)
      if (controller.signal.aborted) return
      setShown({ period: next, loadKey, data })
      setAt(undefined)
    } catch {
      if (controller.signal.aborted) return
      // What was there is still true, so it stays.
      setPeriod(shown?.period ?? next)
      setFailed(next)
    }
  }

  const start = React.useEffectEvent(() => void open(period))
  React.useEffect(() => {
    start()
    return () => request.current?.abort()
  }, [loadKey])

  const points = shown?.data.points ?? []
  const total = points.reduce((sum, point) => sum + point.value, 0)
  const highest = Math.max(...points.map((point) => point.value), 0)
  const previous = shown?.data.previous
  const change = previous ? (total - previous) / Math.abs(previous) : undefined
  const active = at === undefined ? undefined : points[at]
  const waiting = !failed && (period !== shown?.period || loadKey !== shown.loadKey)
  const name = (wanted?: string) => periods.find((one) => one.id === wanted)?.label ?? ""

  const number = shown ? formatValue(active?.value ?? total) : ""

  function point(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(points.length - 1, Math.floor(((event.clientX - box.x) / box.width) * points.length))))
  }

  return (
    <section {...props} aria-label={label} aria-busy={waiting || undefined} className={cn("w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        {periods.length > 1 && (
          <fieldset className="relative grid auto-cols-fr grid-flow-col rounded-full bg-secondary p-0.5 text-xs font-medium">
            <legend className="sr-only">Period</legend>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0.5">
              <span style={{ width: `${100 / periods.length}%`, translate: `${periods.findIndex((one) => one.id === period) * 100}%` }} className="block h-full rounded-full bg-card shadow-sm transition-[translate] duration-400 ease-spring motion-reduce:transition-none" />
            </span>
            {periods.map((one) => (
              <label key={one.id} className="relative cursor-pointer rounded-full px-3 py-1.5 text-center whitespace-nowrap text-muted-foreground transition-colors select-none hover:text-foreground has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:py-3">
                <input type="radio" name={id} checked={one.id === period} onChange={() => void open(one.id)} className="sr-only" />
                {one.label}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      <p className="mt-3 h-10 text-4xl leading-10 font-medium tracking-tight">
        {shown ? (
          <>
            {/* Read whole. Seen digit by digit, and only the ones that change come in again. */}
            <span className="sr-only">{number}</span>
            <span aria-hidden="true" className="flex tabular-nums">
              {[...number].map((char, i) => (
                <span
                  // Counted from the right, so the units stay the units when the number gets longer.
                  key={`${number.length - i}${char}`}
                  style={{ transitionDelay: at === undefined ? `${i * 40}ms` : undefined }}
                  className="whitespace-pre transition-[translate,opacity,filter] duration-300 ease-out motion-reduce:transition-none starting:translate-y-3 starting:opacity-0 starting:blur-xs"
                >
                  {char}
                </span>
              ))}
            </span>
          </>
        ) : (
          <span aria-hidden="true" className="block h-8 w-32 rounded-lg bg-secondary motion-safe:animate-pulse" />
        )}
      </p>
      <div className="mt-1.5 flex min-h-6 items-center gap-1.5 text-sm text-muted-foreground">
        {failed ? (
          <p role="alert">
            {errorText(name(failed))}{" "}
            <button type="button" onClick={() => void open(failed)} className="cursor-pointer rounded font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">{retryText}</button>
          </p>
        ) : active ? (
          active.label
        ) : (
          change !== undefined && (
            <>
              <span className={cn("inline-flex items-center gap-1 font-medium tabular-nums", change < 0 ? "text-destructive" : "text-foreground")}>
                {change !== 0 && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-3.5", change < 0 && "rotate-90")}><path d="M7 17 17 7M8 7h9v9" /></svg>}
                {change > 0 && "+"}{(change * 100).toFixed(1)}%
              </span>
              {compareText}
            </>
          )
        )}
      </div>

      <div className="relative mt-5 h-32 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
        {/* The bars that were there stay, dimmed, until the new ones come. */}
        <div aria-hidden="true" className={cn("flex h-full items-end border-b border-border transition-opacity duration-300", waiting && shown && "opacity-40")}>
          {points.map((point, i) => (
            <span key={i} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
              <span
                style={{ height: `${highest ? (Math.max(0, point.value) / highest) * 100 : 0}%`, transitionDelay: at === undefined ? `${i * 12}ms` : undefined }}
                className={cn("w-full max-w-6 rounded-t bg-primary transition-[height,opacity] duration-500 ease-out motion-reduce:transition-none starting:h-0!", active && i !== at && "opacity-25")}
              />
            </span>
          ))}
        </div>
        {/* A native slider on top: the arrow keys and screen readers come with it. */}
        {points.length > 0 && (
          <input
            type="range"
            aria-label={label}
            aria-valuetext={`${(active ?? points.at(-1)!).label}: ${formatValue((active ?? points.at(-1)!).value)}`}
            min={0}
            max={points.length - 1}
            value={at ?? points.length - 1}
            onChange={(event) => setAt(event.currentTarget.valueAsNumber)}
            onFocus={(event) => event.currentTarget.matches(":focus-visible") && setAt((old) => old ?? points.length - 1)}
            onBlur={() => setAt(undefined)}
            onPointerDown={(event) => {
              event.preventDefault()
              point(event)
            }}
            onPointerMove={point}
            onPointerLeave={() => setAt(undefined)}
            className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
          />
        )}
      </div>
      <p aria-hidden="true" className="mt-2 flex h-4 justify-between text-xs leading-4 text-muted-foreground">
        <span>{points[0]?.label}</span>
        <span>{points.length > 1 && points.at(-1)!.label}</span>
      </p>
    </section>
  )
}
