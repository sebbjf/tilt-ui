"use client"

import * as React from "react"
import { useSavedPick } from "@/hooks/use-saved-pick"
import { cn } from "@/lib/utils"

/** Both days are in it. As "2027-03-10". */
export type DateRange = { from: string; to: string }

/** `previous` is the period just before, as long as this one. Only while comparing. */
export type PickedRange = DateRange & { previous?: DateRange }

export type RangePickerProps = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children"> & {
  /** Names the button and the calendar. */
  label: string
  /** The range at the start. Change the key to start from another. */
  defaultValue: DateRange
  /** Today, as "2027-03-10". The presets count back from it. */
  today: string
  /** May return a promise, such as loading that range. If it rejects it is tried once more, and then the picker goes back. The signal aborts when a newer pick replaces this one. */
  onChange?: (range: PickedRange, signal: AbortSignal) => unknown
  /** The rows on the side. Those that go past `min` or `max` cannot be picked. */
  presets?: (DateRange & { label: string })[]
  /** The first and the last day that can be picked. */
  min?: string
  max?: string
  /** Shows the switch to compare, on or off at the start. Without it there is none. */
  compare?: "on" | "off"
  /** For the names of the days and months. */
  locale?: string
  /** From 0, Sunday, to 6. */
  weekStart?: number
  presetsText?: string
  compareText?: string
  /** Before those dates, in the button. */
  versusText?: string
  previousText?: string
  nextText?: string
  /** Under the calendar once the first day is picked. */
  endText?: string
  daysText?: (count: number) => string
  errorText?: string
}

const DAY = 86_400_000
const iso = (time: number) => new Date(time).toISOString().slice(0, 10)
const add = (day: string, days: number) => iso(Date.parse(day) + days * DAY)
const between = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
const monthOf = (day: string) => `${day.slice(0, 7)}-01`

/** The same day of another month, or its last one if that is shorter. */
function addMonths(day: string, months: number) {
  const date = new Date(day)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + months
  return iso(Date.UTC(year, month, Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate())))
}

const lastDays = (today: string, count: number) => ({ label: `Last ${count} days`, from: add(today, 1 - count), to: today })
const defaultPresets = (today: string) => [{ label: "Today", from: today, to: today }, lastDays(today, 7), lastDays(today, 30), lastDays(today, 90), { label: "This month", from: monthOf(today), to: today }]

/** As long, and ending the day before. */
const before = ({ from, to }: DateRange): DateRange => ({ from: add(from, -between(from, to) - 1), to: add(from, -1) })

// The pick is kept as one string, "from/to", with "/compare" after it.
const write = (from: string, to: string, compare: boolean) => `${from}/${to}${compare ? "/compare" : ""}`
function read(value: string): PickedRange {
  const [from, to, compare] = value.split("/") as [string, string, string?]
  return { from, to, ...(compare && { previous: before({ from, to }) }) }
}

const press = "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The dates a dashboard is about. Dates are handled in UTC, so no time zone moves them. */
export function RangePicker({
  label,
  defaultValue,
  today,
  onChange,
  presets = defaultPresets(today),
  min = "0001-01-01",
  max = "9999-12-31",
  compare,
  locale = "en",
  weekStart = 1,
  presetsText = "Quick ranges",
  compareText = "Compare with the period before",
  versusText = "vs.",
  previousText = "Month before",
  nextText = "Month after",
  endText = "Pick the last day",
  daysText = (count) => (count === 1 ? "1 day" : `${count} days`),
  errorText = "Couldn’t load those dates.",
  className,
  ...props
}: RangePickerProps) {
  const id = React.useId()
  const { value, status, pick } = useSavedPick(write(defaultValue.from, defaultValue.to, compare === "on"), onChange && ((next, signal) => onChange(read(next), signal)))
  const picked = read(value)
  const comparing = picked.previous !== undefined
  /** The first day of a new range, until the second one is picked. */
  const [start, setStart] = React.useState<string>()
  /** The day that is pointed at, or has the focus. */
  const [pointed, setPointed] = React.useState<string>()
  /** The one day Tab goes to. */
  const [cursor, setCursor] = React.useState(defaultValue.to)
  const [month, setMonth] = React.useState(monthOf(defaultValue.to))
  const popover = React.useRef<HTMLDivElement>(null)
  const second = React.useRef<HTMLDivElement>(null)
  // Set when the day of the cursor has to get the focus after the next render.
  const goTo = React.useRef(false)
  // Opening always renders, even with nothing else new, so that focus happens.
  const [, setOpen] = React.useState(false)

  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })
  const full = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" })
  const heading = format({ month: "long", year: "numeric" })
  const weekday = format({ weekday: "short" })
  const longWeekday = format({ weekday: "long" })
  const dates = ({ from, to }: DateRange) => {
    // The year only when it is not this one.
    const year = from.slice(0, 4) !== today.slice(0, 4) || to.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined
    return format({ day: "numeric", month: "short", year }).formatRange(new Date(from), new Date(to))
  }

  const preset = presets.find((one) => one.from === picked.from && one.to === picked.to)
  const end = pointed ?? start
  const range = start && end ? (start <= end ? { from: start, to: end } : { from: end, to: start }) : picked
  const clamp = (day: string) => (day < min ? min : day > max ? max : day)
  // Two months fit when the second one is on screen.
  const two = () => (second.current?.offsetWidth ?? 0) > 0

  React.useLayoutEffect(() => {
    if (!goTo.current) return
    goTo.current = false
    popover.current!.querySelector<HTMLElement>(`[data-day="${cursor}"]`)?.focus()
  })

  /** Shows the month of a day as the last one on screen. */
  function reveal(day: string) {
    setCursor(day)
    setMonth(two() ? addMonths(monthOf(day), -1) : monthOf(day))
  }

  /** Moves the focus to a day, and the months only if it is not on screen. */
  function go(wanted: string) {
    const day = clamp(wanted)
    if (day === cursor) return
    goTo.current = true
    if (monthOf(day) < month) setMonth(monthOf(day))
    else if (monthOf(day) > (two() ? addMonths(month, 1) : month)) return reveal(day)
    setCursor(day)
  }

  function turn(by: 1 | -1) {
    setMonth(addMonths(month, by))
    setCursor(clamp(addMonths(cursor, by)))
  }

  function choose(from: string, to: string) {
    popover.current!.hidePopover()
    void pick(write(from, to, comparing))
  }

  function chooseDay(day: string) {
    setCursor(day)
    if (!start) {
      setStart(day)
      setPointed(day)
    } else if (day < start) choose(day, start)
    else choose(start, day)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const column = (new Date(cursor).getUTCDay() - weekStart + 7) % 7
    const to = {
      ArrowLeft: () => add(cursor, -1),
      ArrowRight: () => add(cursor, 1),
      ArrowUp: () => add(cursor, -7),
      ArrowDown: () => add(cursor, 7),
      Home: () => add(cursor, -column),
      End: () => add(cursor, 6 - column),
      PageUp: () => addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(cursor, event.shiftKey ? 12 : 1),
    }[event.key]
    if (!to) return
    event.preventDefault()
    go(to())
  }

  function calendar(first: string) {
    const blank = (new Date(first).getUTCDay() - weekStart + 7) % 7
    const length = between(first, addMonths(first, 1))
    // Always six weeks, so nothing below moves from month to month.
    const weeks = Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, i) => week * 7 + i - blank))
    return (
      <table role="grid" aria-label={heading.format(new Date(first))} onKeyDown={onKeyDown} className="w-full table-fixed border-collapse text-center">
        <caption aria-hidden="true" className="h-9 leading-9 font-medium">{heading.format(new Date(first))}</caption>
        <thead>
          <tr>
            {weeks[1]!.map((i) => {
              const date = new Date(add(first, i))
              return <th key={i} scope="col" abbr={longWeekday.format(date)} className="h-8 text-xs font-normal text-muted-foreground"><span className="block truncate">{weekday.format(date)}</span></th>
            })}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((i, column) => {
                if (i < 0 || i >= length) return <td key={i} className="h-10 p-0 pointer-coarse:h-11" />
                const day = add(first, i)
                const inside = day >= range.from && day <= range.to
                const edge = day === range.from || day === range.to
                const past = !start && comparing && day >= picked.previous!.from && day <= picked.previous!.to
                return (
                  <td key={i} aria-selected={inside} className="p-0 py-0.5">
                    <div className={cn("transition-colors duration-150", inside && "bg-secondary", (day === range.from || column === 0 || i === 0) && "rounded-l-xl", (day === range.to || column === 6 || i === length - 1) && "rounded-r-xl")}>
                      <button
                        type="button"
                        data-day={day}
                        tabIndex={day === cursor ? 0 : -1}
                        disabled={day < min || day > max}
                        aria-label={full.format(new Date(day))}
                        aria-current={day === today ? "date" : undefined}
                        onClick={() => chooseDay(day)}
                        onPointerEnter={() => setPointed(day)}
                        onFocus={() => setPointed(day)}
                        className={cn(
                          press,
                          "relative grid h-9 w-full place-items-center rounded-xl tabular-nums transition-[background-color,color,scale] duration-150 ease-out active:scale-[0.94] disabled:cursor-default disabled:text-muted-foreground/40 disabled:active:scale-100 motion-reduce:transition-none pointer-coarse:h-10",
                          edge ? "bg-primary font-medium text-primary-foreground" : "not-disabled:hover:bg-foreground/10",
                          day === today && "font-semibold",
                        )}
                      >
                        {dayNumber(day)}
                        {/* Today has a line, and the days it is compared with a dot. */}
                        {day === today ? <span aria-hidden="true" className="absolute bottom-1 h-0.5 w-3 rounded-full bg-current" /> : past && <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-muted-foreground" />}
                      </button>
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const arrow = cn(press, "absolute top-0 z-10 grid size-9 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent pointer-coarse:size-11")
  const atMin = month <= monthOf(min)
  const atMax = month >= monthOf(max)

  return (
    <div {...props} aria-busy={status === "pending" || undefined} className={cn("relative inline-block max-w-full text-sm text-foreground", className)}>
      <button
        type="button"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-label={[`${label}: ${preset ? `${preset.label}, ` : ""}${dates(picked)}`, picked.previous && `${compareText}, ${dates(picked.previous)}`].filter(Boolean).join(". ")}
        className={cn(press, "flex h-10 max-w-full touch-manipulation items-center gap-2 rounded-full bg-card pr-3.5 pl-3 font-medium shadow-sm ring-1 shadow-black/5 ring-border transition-[scale,background-color] duration-200 ease-out hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11")}
      >
        <Icon path="M4 6h16v14H4zM4 10.500h16M8 3v4M16 3v4" className={cn("text-muted-foreground transition-opacity", status === "pending" && "motion-safe:animate-pulse")} />
        <span className="shrink-0">{preset?.label ?? dates(picked)}</span>
        {(preset || picked.previous) && (
          <span className="truncate font-normal text-muted-foreground tabular-nums">
            {preset && dates(picked)}
            {preset && picked.previous && " "}
            {picked.previous && `${versusText} ${dates(picked.previous)}`}
          </span>
        )}
        <Icon path="M6 9l6 6 6-6" className="text-muted-foreground" />
      </button>

      <div
        ref={popover}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        onBeforeToggle={(event) => event.newState === "open" && event.currentTarget.removeAttribute("style")}
        onToggle={(event) => {
          const box = event.currentTarget
          setOpen(event.newState === "open")
          if (event.newState !== "open") {
            setStart(undefined)
            setPointed(undefined)
            return
          }
          // It fits on no side of the button, such as on a small phone: in the middle then.
          const { top, bottom, left, right } = box.getBoundingClientRect()
          // It is still growing to its full size.
          const grow = box.offsetHeight * 0.015
          if (top < grow || left < 0 || bottom + grow > innerHeight || right > document.documentElement.clientWidth) box.style.cssText = "position-area:none;inset:0;margin:auto"
          reveal(clamp(picked.to))
          const current = box.querySelector<HTMLElement>("[data-preset][aria-pressed=true]")
          if (current) current.focus({ preventScroll: true })
          else goTo.current = true
        }}
        className={cn(
          // Hangs from the button. A browser that cannot do that puts it in the middle.
          "fixed inset-0 m-auto h-fit max-h-[calc(100dvh-1rem)] w-[min(45rem,calc(100vw-1rem))] overflow-y-auto overscroll-contain supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,bottom_span-all,flip-block,flip-block_flip-inline,top_span-all]",
          "@container rounded-3xl border border-border bg-popover p-3 text-sm text-foreground shadow-xl shadow-black/5 transition-[opacity,scale] duration-200 ease-out starting:scale-[0.97] starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        <div className="flex flex-col gap-3 @[27rem]:flex-row @[27rem]:gap-4">
          <div role="group" aria-label={presetsText} className="grid shrink-0 grid-cols-2 content-start gap-0.5 @[27rem]:w-36 @[27rem]:grid-cols-1">
            {presets.map((one) => {
              const on = one === preset && !start
              return (
                <button
                  key={one.label}
                  type="button"
                  data-preset
                  aria-pressed={on}
                  disabled={one.from < min || one.to > max}
                  onClick={() => choose(one.from, one.to)}
                  className={cn(press, "flex h-9 items-center justify-between gap-2 rounded-xl px-3 text-left transition-colors duration-150 hover:bg-accent focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-11", on && "bg-secondary font-medium")}
                >
                  <span className="truncate">{one.label}</span>
                  {on && <Icon path="M5 12.500l4.500 4.500L19 7.500" />}
                </button>
              )
            })}
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative" onPointerLeave={() => setPointed(undefined)}>
              <button type="button" aria-label={previousText} aria-disabled={atMin || undefined} onClick={() => atMin || turn(-1)} className={cn(arrow, "left-0")}><Icon path="M15 6l-6 6 6 6" /></button>
              <button type="button" aria-label={nextText} aria-disabled={atMax || undefined} onClick={() => atMax || turn(1)} className={cn(arrow, "right-0")}><Icon path="M9 6l6 6-6 6" /></button>
              <div className="flex gap-6">
                <div className="min-w-0 flex-1">{calendar(month)}</div>
                <div ref={second} className="hidden min-w-0 flex-1 @[42rem]:block">{calendar(addMonths(month, 1))}</div>
              </div>
            </div>
            <p role="status" className="mt-2 flex min-h-5 flex-wrap justify-between gap-x-3 px-2 text-muted-foreground tabular-nums">
              <span>{start && end === start ? `${dates(range)}. ${endText}` : dates(range)}</span>
              <span>{daysText(between(range.from, range.to) + 1)}</span>
            </p>
            {compare && (
              <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-secondary px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-ring">
                <span className="min-w-0">
                  <span className="block font-medium">{compareText}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">{status === "failed" ? errorText : dates(before(range))}</span>
                </span>
                <input type="checkbox" role="switch" checked={comparing} onChange={(event) => void pick(write(picked.from, picked.to, event.currentTarget.checked))} className="peer sr-only" />
                <span aria-hidden="true" className="flex h-6 w-10 shrink-0 rounded-full bg-foreground/20 p-0.5 transition-colors duration-200 peer-checked:bg-primary *:transition-[translate] *:duration-400 *:ease-spring peer-checked:*:translate-x-4 motion-reduce:*:transition-none">
                  <span className="size-5 rounded-full bg-card shadow-sm" />
                </span>
              </label>
            )}
          </div>
        </div>
      </div>
      <span role="status" className="pointer-events-none absolute top-full left-0 mt-1.5 text-xs font-medium whitespace-nowrap text-destructive">{status === "failed" && errorText}</span>
    </div>
  )
}

const dayNumber = (day: string) => Number(day.slice(8))

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}
