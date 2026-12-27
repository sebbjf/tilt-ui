"use client"

import * as React from "react"
import { useSavedPick } from "@/hooks/use-saved-pick"
import { cn } from "@/lib/utils"

export type DayStripProps = Omit<React.ComponentProps<"fieldset">, "onChange" | "defaultValue" | "children"> & {
  /** Names the group for screen readers. */
  label: string
  /** The day picked at the start, as "2027-03-10". */
  defaultValue: string
  /** How many days there are before and after that one. */
  range?: number
  /** Days with a dot under them, in the same form. */
  marked?: string[]
  /** May return a promise, such as loading that day. If it rejects it is tried once more, and then the strip goes back. */
  onChange?: (day: string, signal: AbortSignal) => unknown
  /** For the names of the days. That of the browser if left out. */
  locale?: string
  errorText?: string
}

const DAY = 86_400_000

/** The days around a date, in one row that scrolls. Dates are handled in UTC, so no time zone moves them. */
export function DayStrip({ label, defaultValue, range = 14, marked = [], onChange, locale, errorText = "Couldn’t open that day.", className, ...props }: DayStripProps) {
  const id = React.useId()
  const { value, status, pick } = useSavedPick(defaultValue, onChange)
  const scroller = React.useRef<HTMLDivElement>(null)
  const ready = React.useRef(false)
  const [first] = React.useState(() => Date.parse(defaultValue) - range * DAY)
  const days = Array.from({ length: range * 2 + 1 }, (_, i) => new Date(first + i * DAY))
  const at = Math.round((Date.parse(value) - first) / DAY)
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })
  const weekday = format({ weekday: "short" })
  const full = format({ weekday: "long", day: "numeric", month: "long" })

  // The picked day stays in the middle.
  React.useLayoutEffect(() => {
    const row = scroller.current!
    const day = row.querySelectorAll("label")[at]!
    const still = !ready.current || matchMedia("(prefers-reduced-motion: reduce)").matches
    ready.current = true
    row.scrollTo({ left: day.offsetLeft - (row.clientWidth - day.offsetWidth) / 2, behavior: still ? "instant" : "smooth" })
  }, [at])

  return (
    <fieldset {...props} aria-busy={status === "pending" || undefined} className={cn("relative min-w-0 rounded-3xl bg-card p-2 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <legend className="sr-only">{label}</legend>
      <div ref={scroller} className="relative flex overflow-x-auto overscroll-x-contain mask-x-from-88% [scrollbar-width:none]">
        <span aria-hidden="true" style={{ translate: `${at * 100}%` }} className="absolute inset-y-0 left-0 w-1/5 p-0.5 transition-[translate] duration-400 ease-spring motion-reduce:transition-none sm:w-1/7">
          <span className="block size-full rounded-2xl border border-border bg-secondary" />
        </span>
        {days.map((date) => {
          const day = date.toISOString().slice(0, 10)
          const on = day === value
          return (
            <label key={day} className={cn("relative flex w-1/5 shrink-0 cursor-pointer touch-manipulation flex-col items-center rounded-2xl pt-2.5 pb-4 select-none transition-colors duration-300 sm:w-1/7", on ? "text-foreground" : "text-muted-foreground hover:text-foreground", "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring")}>
              <input type="radio" name={id} checked={on} onChange={() => void pick(day)} aria-label={full.format(date)} className="sr-only" />
              <span aria-hidden="true" className="text-xs leading-5">{weekday.format(date)}</span>
              <span aria-hidden="true" className="text-lg leading-6 font-medium tabular-nums">{date.getUTCDate()}</span>
              {marked.includes(day) && <span aria-hidden="true" className="absolute bottom-2 size-1 rounded-full bg-current" />}
              {on && status === "pending" && <span aria-hidden="true" className="absolute bottom-1.5 h-1 w-4 rounded-full bg-current opacity-60 transition-opacity delay-300 duration-300 motion-safe:animate-pulse starting:opacity-0" />}
            </label>
          )
        })}
      </div>
      <span role="status" className="pointer-events-none absolute inset-x-0 top-full mt-1.5 text-center text-xs font-medium text-destructive">{status === "failed" && errorText}</span>
    </fieldset>
  )
}
