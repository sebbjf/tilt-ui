"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type TrendSeries = {
  id: string
  label: string
  /** One for each label. null leaves a gap. */
  values: (number | null)[]
  /** Any CSS colour. The next one of the set if left out. */
  color?: string
}

export type TrendData = {
  /** The moments, from the oldest to the newest. */
  labels: string[]
  /** One to four. */
  series: TrendSeries[]
  /** The same moments of the period before, as a dashed line. */
  previous?: (number | null)[]
}

export type TrendChartProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What is counted. */
  label: string
  /** Gets the lines. If it rejects it is tried once more, and then the chart offers to try again. */
  load: (signal: AbortSignal) => Promise<TrendData>
  /** Change it to load again. The old lines stay, dimmed, until the new ones come. */
  loadKey?: string | number
  formatValue?: (value: number) => string
  /** How the numbers at the side are written. The same as formatValue if left out. */
  formatTick?: (value: number) => string
  /** Names the dashed line. */
  previousText?: string
  /** Said instead of a value that is missing. */
  noValueText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

// In this order each can be told from the next with any kind of colour blindness. After these, grey.
const COLORS = ["#257de0", "#00b894", "#6a4ce2", "#d28e05", "#d6409f"]
const GREY = "#7c7c82"
const PREVIOUS = " previous"

const isNumber = (value: number | null | undefined): value is number => Number.isFinite(value)
const longest = (texts: string[]) => texts.reduce((long, text) => (text.length > long.length ? text : long), "")

/** Round numbers from below the lowest to above the highest. 0 is always one of them, so a small change never looks like a big one. */
function ticksFor(values: number[]) {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const rough = (high - low || 4) / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  // Nobody sells half a ticket, so whole values get whole steps.
  const whole = values.every(Number.isInteger)
  const step = [1, 2, 2.5, 5, 10].map((size) => size * power).find((size) => size >= rough * 0.999 && (!whole || Number.isInteger(size)))!
  const first = Math.floor(low / step)
  const last = Math.ceil((high || (low ? 0 : 4)) / step)
  // toPrecision drops the dust that 0.1 * 3 leaves.
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)))
}

/** One to four lines over time. Point anywhere and it tells you all of them at that moment. */
export function TrendChart({
  label,
  load,
  loadKey = "",
  formatValue = (value) => value.toLocaleString("en"),
  formatTick = formatValue,
  previousText = "Period before",
  noValueText = "No data",
  emptyText = "Nothing to show yet.",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: TrendChartProps) {
  const [attempt, setAttempt] = React.useState(0)
  const [shown, setShown] = React.useState<{ run: string; data: TrendData }>()
  const [failedRun, setFailedRun] = React.useState<string>()
  const [hidden, setHidden] = React.useState<string[]>([])
  const [pointed, setPointed] = React.useState<number>()
  const [size, setSize] = React.useState({ plot: 0, label: 0 })
  const plot = React.useRef<HTMLDivElement>(null)
  const sizer = React.useRef<HTMLSpanElement>(null)

  const run = `${attempt} ${loadKey}`
  const failed = failedRun === run
  const waiting = !failed && shown?.run !== run

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (data) => controller.signal.aborted || setShown({ run, data }),
      () => controller.signal.aborted || setFailedRun(run),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [run])

  // How many dates fit depends on how wide the plot and the longest date are.
  React.useEffect(() => {
    const measure = () => setSize({ plot: plot.current!.clientWidth, label: sizer.current!.offsetWidth })
    const observer = new ResizeObserver(measure)
    observer.observe(plot.current!)
    observer.observe(sizer.current!)
    return () => observer.disconnect()
  }, [])

  const data = shown?.data
  const labels = data?.labels ?? []
  const count = labels.length
  // The colour goes with the place in the data, so hiding one never repaints the others.
  const lines = (data?.series ?? []).map((one, i) => ({ ...one, color: one.color ?? COLORS[i] ?? GREY, dashed: false }))
  const single = lines.length === 1
  if (data?.previous) lines.push({ id: PREVIOUS, label: previousText, values: data.previous, color: "var(--color-muted-foreground)", dashed: true })
  const isOn = (id: string) => !hidden.includes(id) || lines.every((line) => hidden.includes(line.id))
  const visible = lines.filter((line) => isOn(line.id))

  function toggle(id: string) {
    const next = lines.map((line) => line.id).filter((one) => (one === id ? isOn(one) : !isOn(one)))
    // Hiding the last one brings them all back.
    setHidden(next.length === lines.length ? [] : next)
  }

  const ticks = count ? ticksFor(visible.flatMap((line) => line.values.slice(0, count).filter(isNumber))) : []
  const low = ticks[0] ?? 0
  const high = ticks.at(-1) ?? 1
  const x = (i: number) => (count > 1 ? (i / (count - 1)) * 100 : 50)
  const y = (value: number) => ((high - value) / (high - low)) * 100

  /** The stretches between gaps, each as "x y" pairs. */
  function stretches(values: (number | null)[]) {
    const found: { from: number; to: number; points: string[] }[] = []
    for (let i = 0; i < count; i++) {
      const value = values[i]
      if (!isNumber(value)) continue
      if (found.at(-1)?.to !== i - 1) found.push({ from: i, to: i, points: [] })
      const last = found.at(-1)!
      last.to = i
      last.points.push(`${x(i)} ${y(value)}`)
    }
    return found
  }

  const at = pointed === undefined || !count ? undefined : Math.min(pointed, count - 1)
  const valueText = (value: number | null | undefined) => (isNumber(value) ? formatValue(value) : noValueText)
  const spoken = at ?? count - 1

  // A date at the edge is pushed inside, by up to half of itself.
  const every = Math.max(1, Math.ceil((size.label * 1.5 + 12) / (size.plot / Math.max(1, count - 1))))

  function point(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect()
    setPointed(Math.max(0, Math.min(count - 1, Math.round(((event.clientX - box.x) / box.width) * (count - 1)))))
  }

  return (
    // The height is fixed and the plot takes what the legend leaves, so nothing jumps when the names come.
    <section {...props} tabIndex={-1} aria-label={label} aria-busy={waiting || undefined} className={cn("flex h-80 w-full flex-col rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="min-w-0 text-sm text-muted-foreground">{label}</p>
        {lines.length > 1 && (
          <ul className="-mx-2 flex min-w-0 flex-wrap text-xs font-medium">
            {lines.map((line) => {
              const on = isOn(line.id)
              return (
                <li key={line.id} className="min-w-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(line.id)}
                    className={cn("flex h-7 max-w-full cursor-pointer touch-manipulation items-center gap-1.5 rounded-full px-2 outline-none transition-[color,background-color,scale] duration-200 ease-out select-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] motion-reduce:transition-none pointer-coarse:h-11", !on && "text-muted-foreground line-through")}
                  >
                    <svg aria-hidden="true" viewBox="0 0 14 4" className="h-1 w-3.5 shrink-0">
                      <path d="M1 2h12" stroke={on ? line.color : GREY} strokeOpacity={on ? 1 : 0.5} strokeWidth="2" strokeLinecap="round" strokeDasharray={line.dashed ? "3 4" : undefined} />
                    </svg>
                    <span className="truncate">{line.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="relative mt-2 flex min-h-0 flex-1 pt-2">
        {ticks.length > 0 && (
          <div aria-hidden="true" className={cn("relative mb-6 shrink-0 pr-2.5 text-right text-xs leading-4 text-muted-foreground tabular-nums transition-opacity duration-300", waiting && "opacity-40")}>
            {/* The longest one, unseen, makes the room for all. */}
            <span className="invisible">{longest(ticks.map(formatTick))}</span>
            {ticks.map((tick) => (
              <span key={tick} style={{ top: `${y(tick)}%` }} className="absolute right-2.5 -translate-y-1/2 whitespace-nowrap transition-opacity duration-300 starting:opacity-0">{formatTick(tick)}</span>
            ))}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={plot} className="relative min-h-0 flex-1 rounded-lg has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-4 has-[input:focus-visible]:outline-ring">
            {!data && <div aria-hidden="true" className={cn("absolute inset-0 rounded-xl bg-secondary/60", waiting && "motion-safe:animate-pulse")} />}
            {count > 0 && (
              <div aria-hidden="true" className={cn("absolute inset-0 transition-opacity duration-300", (waiting || failed) && "opacity-40")}>
                {ticks.map((tick) => (
                  <span key={tick} style={{ top: `${y(tick)}%` }} className={cn("absolute inset-x-0 h-px -translate-y-1/2", tick === 0 ? "bg-input" : "bg-border")} />
                ))}
                {at !== undefined && <span style={{ left: `${x(at)}%` }} className="absolute inset-y-0 w-px -translate-x-1/2 bg-ring/60" />}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full overflow-visible transition-[clip-path] duration-700 ease-out [clip-path:inset(-8px)] motion-reduce:transition-none starting:[clip-path:inset(-8px_100%_-8px_-8px)]">
                  {/* The dashed one goes first, under the others. */}
                  {[...lines].reverse().map((line) => {
                    const pieces = stretches(line.values)
                    const move = "transition-[d,opacity] duration-400 ease-out motion-reduce:transition-none"
                    return (
                      <g key={line.id} className={cn("transition-opacity duration-300", !isOn(line.id) && "opacity-0")}>
                        {single && !line.dashed && <path d={pieces.map((one) => `M${x(one.from)} ${y(0)}L${one.points.join("L")}L${x(one.to)} ${y(0)}Z`).join("")} fill={line.color} fillOpacity="0.1" className={move} />}
                        {/* h0 turns a lone point into a dot. */}
                        <path d={pieces.map((one) => `M${one.points.join("L")}h0`).join("")} stroke={line.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={line.dashed ? "4 6" : undefined} vectorEffect="non-scaling-stroke" className={move} />
                      </g>
                    )
                  })}
                </svg>
                {visible.map((line) => {
                  const dot = at ?? (count === 1 ? 0 : undefined)
                  const value = dot === undefined ? undefined : line.values[dot]
                  return isNumber(value) && <span key={line.id} style={{ left: `${x(dot!)}%`, top: `${y(value)}%`, backgroundColor: line.color }} className="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-card" />
                })}
              </div>
            )}
            {/* A native slider on top: the arrow keys and screen readers come with it. */}
            {count > 0 && (
              <input
                type="range"
                aria-label={label}
                aria-valuetext={`${labels[spoken]}: ${visible.map((line) => `${line.label} ${valueText(line.values[spoken])}`).join(", ")}`}
                min={0}
                max={count - 1}
                value={spoken}
                onChange={(event) => setPointed(event.currentTarget.valueAsNumber)}
                onFocus={(event) => event.currentTarget.matches(":focus-visible") && setPointed((old) => old ?? count - 1)}
                onBlur={() => setPointed(undefined)}
                onPointerDown={(event) => {
                  event.preventDefault()
                  event.currentTarget.focus({ preventScroll: true })
                  point(event)
                }}
                onPointerMove={point}
                // After a tap it stays until you tap somewhere else.
                onPointerLeave={(event) => event.pointerType !== "touch" && setPointed(undefined)}
                className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
              />
            )}
            {at !== undefined && !failed && (
              <div
                aria-hidden="true"
                // On the side with more room, and never wider than it.
                style={x(at) > 50 ? { right: `calc(${100 - x(at)}% + 0.75rem)`, maxWidth: `${x(at)}%` } : { left: `calc(${x(at)}% + 0.75rem)`, maxWidth: `${100 - x(at)}%` }}
                className="pointer-events-none absolute top-0 z-10 rounded-xl bg-popover px-3 py-2 text-xs shadow-lg ring-1 shadow-black/10 ring-border"
              >
                <p className="truncate text-muted-foreground">{labels[at]}</p>
                {visible.map((line) => (
                  <p key={line.id} className="mt-1 flex items-center gap-1.5">
                    <svg viewBox="0 0 10 4" className="h-1 w-2.5 shrink-0"><path d="M1 2h8" stroke={line.color} strokeWidth="2" strokeLinecap="round" strokeDasharray={line.dashed ? "2 4" : undefined} /></svg>
                    <span className="font-medium whitespace-nowrap tabular-nums">{valueText(line.values[at])}</span>
                    <span className="min-w-0 truncate text-muted-foreground">{line.label}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
          <div aria-hidden="true" className={cn("relative mt-2 h-4 overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground transition-opacity duration-300", waiting && "opacity-40")}>
            <span ref={sizer} className="invisible absolute">{longest(labels)}</span>
            {/* Counted from the newest, so that one always has its date. */}
            {size.plot > 0 && labels.map((text, i) => (count - 1 - i) % every === 0 && (
              <span key={i} style={{ left: Math.max(size.label / 2, Math.min(size.plot - size.label / 2, (x(i) / 100) * size.plot)) }} className="absolute -translate-x-1/2">{text}</span>
            ))}
          </div>
        </div>
        {(failed || (data && !count && !waiting)) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6 text-center text-sm text-muted-foreground">
            {failed ? (
              <p role="alert" className="pointer-events-auto rounded-xl bg-card px-3 py-2">
                {errorText}{" "}
                <button
                  type="button"
                  onClick={(event) => {
                    // This button goes away, so the focus waits on the card.
                    event.currentTarget.closest("section")?.focus({ preventScroll: true })
                    setAttempt(attempt + 1)
                  }}
                  className="cursor-pointer rounded font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3"
                >
                  {retryText}
                </button>
              </p>
            ) : (
              <p>{emptyText}</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
