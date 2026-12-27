"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type HeatDay = {
  /** Such as "2027-03-10", in UTC. */
  date: string
  value: number
}

export type HeatGridProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What is counted. */
  label: string
  /** Gets the days, in any order. A day that is missing counts as 0. If it rejects it is tried once more, and then the grid offers to try again. */
  load: (signal: AbortSignal) => Promise<HeatDay[]>
  /** Change it to load again. The old days stay, dimmed, until the new ones come. */
  loadKey?: string | number
  /** How many weeks, up to the one of the newest day. */
  weeks?: number
  formatValue?: (value: number) => string
  /** For the names of the days and the months. */
  locale?: string
  lessText?: string
  moreText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

const DAY = 86_400_000
// One hue from less to more. Mixed with the card, so it works on light and dark.
const LEVELS = ["var(--color-secondary)", ...[28, 52, 76, 100].map((part) => `color-mix(in oklab, #257de0 ${part}%, var(--color-card))`)]

/** Every day as a little square, stronger the more there was. Walk over them with the arrow keys. */
export function HeatGrid({
  label,
  load,
  loadKey = "",
  weeks = 26,
  formatValue = (value) => value.toLocaleString("en"),
  locale = "en",
  lessText = "Less",
  moreText = "More",
  emptyText = "Nothing yet",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: HeatGridProps) {
  const [attempt, setAttempt] = React.useState(0)
  const [shown, setShown] = React.useState<{ run: string; items: HeatDay[] }>()
  const [failedRun, setFailedRun] = React.useState<string>()
  // The one day that Tab reaches, and the one being read.
  const [stop, setStop] = React.useState<number>()
  const [read, setRead] = React.useState<number>()
  const scroller = React.useRef<HTMLDivElement>(null)

  const run = `${attempt} ${loadKey}`
  const failed = failedRun === run
  const waiting = !failed && shown?.run !== run

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (items) => {
        if (controller.signal.aborted) return
        setShown({ run, items })
        setStop(undefined)
        setRead(undefined)
      },
      () => controller.signal.aborted || setFailedRun(run),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [run])

  const items = shown?.items
  React.useLayoutEffect(() => {
    scroller.current!.scrollLeft = scroller.current!.scrollWidth
  }, [items, weeks])

  const { days, range, months, weekdays, highest, total } = React.useMemo(() => {
    const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })
    const values = new Map<number, number>()
    for (const item of items ?? []) {
      const time = Date.parse(item.date.slice(0, 10))
      if (time) values.set(time, (values.get(time) ?? 0) + item.value)
    }
    let newest = -Infinity
    for (const time of values.keys()) newest = Math.max(newest, time)
    const dayName = format({ weekday: "short", day: "numeric", month: "short", year: "numeric" })
    const monthName = format({ month: "short" })
    // Weeks begin on Monday, and day 0 of UTC time was a Thursday.
    const start = newest - ((newest / DAY + 3) % 7) * DAY - (weeks - 1) * 7 * DAY
    const days = Number.isFinite(newest)
      ? Array.from({ length: (newest - start) / DAY + 1 }, (_, i) => ({ name: dayName.format(start + i * DAY), value: values.get(start + i * DAY) ?? 0 }))
      : []
    // A month is named over the weeks that begin in it.
    const months: { name: string; span: number }[] = []
    for (let week = 0; days.length && week < weeks; week++) {
      const name = monthName.format(start + week * 7 * DAY)
      if (months.at(-1)?.name === name) months.at(-1)!.span++
      else months.push({ name, span: 1 })
    }
    const weekday = format({ weekday: "short" })
    return {
      days,
      range: days.length ? format({ day: "numeric", month: "short", year: "numeric" }).formatRange(start, newest) : "",
      months,
      weekdays: Array.from({ length: 7 }, (_, i) => weekday.format((4 + i) * DAY)),
      highest: days.reduce((most, day) => Math.max(most, day.value), 0),
      total: days.reduce((sum, day) => sum + day.value, 0),
    }
  }, [items, weeks, locale])

  const level = (value: number) => (value > 0 ? Math.ceil((value / highest) * 4) : 0)
  const tabStop = stop ?? days.length - 1
  const active = read === undefined ? undefined : days[read]

  function onKeyDown(event: React.KeyboardEvent) {
    const from = Number((event.target as HTMLElement).dataset.day)
    const next = { ArrowLeft: from - 7, ArrowRight: from + 7, ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: days.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    if (days[next]) scroller.current!.querySelector<HTMLElement>(`[data-day="${next}"]`)!.focus()
  }

  const dayOf = (target: EventTarget) => {
    const own = (target as HTMLElement).dataset.day
    if (own !== undefined) setRead(Number(own))
  }

  return (
    <section {...props} tabIndex={-1} aria-label={label} aria-busy={waiting || undefined} className={cn("w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-1 flex min-h-8 items-baseline gap-x-2">
        {failed ? (
          <p role="alert" className="text-sm leading-8 text-muted-foreground">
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
        ) : !items ? (
          <span aria-hidden="true" className="h-7 w-28 rounded-lg bg-secondary motion-safe:animate-pulse" />
        ) : !days.length ? (
          <p className="text-sm leading-8 text-muted-foreground">{emptyText}</p>
        ) : (
          <>
            <span className="text-2xl font-medium tracking-tight whitespace-nowrap">{formatValue(active?.value ?? total)}</span>
            <span className="min-w-0 truncate text-sm text-muted-foreground">{active?.name ?? range}</span>
          </>
        )}
      </div>

      {/* The padding leaves room for the focus ring, which the scroll box would cut. */}
      <div ref={scroller} className="-mx-1 mt-3 overflow-x-auto overscroll-x-contain px-1 pb-2">
        <table
          role={days.length ? "grid" : "presentation"}
          aria-label={days.length ? label : undefined}
          aria-readonly={days.length ? true : undefined}
          onKeyDown={onKeyDown}
          onPointerOver={(event) => event.pointerType !== "touch" && dayOf(event.target)}
          onPointerLeave={() => setRead(undefined)}
          onFocus={(event) => {
            dayOf(event.target)
            if (event.target.dataset.day !== undefined) setStop(Number(event.target.dataset.day))
          }}
          onBlur={() => setRead(undefined)}
          className={cn("w-max table-fixed border-separate border-spacing-[3px] text-xs leading-none text-muted-foreground transition-opacity duration-300", items && (waiting || failed) && "opacity-40", !items && waiting && "motion-safe:animate-pulse")}
        >
          <thead aria-hidden="true">
            <tr className="h-4">
              <th className="sticky left-0 z-10 w-8 bg-card p-0 shadow-[0_0_0_3px_var(--color-card),-4px_0_0_3px_var(--color-card)]" />
              {months.map((month, i) => (
                <th key={i} colSpan={month.span} className="p-0 text-left font-normal">{month.span > 1 && month.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((weekday, row) => (
              <tr key={row}>
                {/* Stays in view while the weeks slide under it. The shadow fills the gaps between cells, where they would show. */}
                <th scope="row" className="sticky left-0 z-10 w-8 bg-card p-0 shadow-[0_0_0_3px_var(--color-card),-4px_0_0_3px_var(--color-card)] text-left font-normal"><span className={cn(row % 2 === 1 && "sr-only")}>{weekday}</span></th>
                {Array.from({ length: weeks }, (_, week) => {
                  const i = week * 7 + row
                  const day = days[i]
                  // Days still to come, and the ones that are loading.
                  if (!day) return <td key={week} className={cn("size-3.5 min-w-3.5 rounded-sm p-0", !days.length && "bg-secondary")} />
                  return (
                    <td
                      key={week}
                      role="gridcell"
                      data-day={i}
                      tabIndex={i === tabStop ? 0 : -1}
                      aria-label={`${day.name}: ${formatValue(day.value)}`}
                      style={{ backgroundColor: LEVELS[level(day.value)] }}
                      className="size-3.5 min-w-3.5 scroll-ml-12 rounded-sm p-0 transition-[scale,background-color] duration-200 ease-out outline-none hover:scale-130 focus-visible:scale-130 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                    />
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p aria-hidden="true" className="mt-2 flex items-center justify-end gap-[3px] text-xs text-muted-foreground">
        <span className="mr-1.5">{lessText}</span>
        {LEVELS.map((color) => <span key={color} style={{ backgroundColor: color }} className="size-3 rounded-sm" />)}
        <span className="ml-1.5">{moreText}</span>
      </p>
    </section>
  )
}
