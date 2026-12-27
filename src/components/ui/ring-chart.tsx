"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type RingItem = {
  id: string
  label: string
  value: number
  /** Any CSS colour. The next one of the set if left out. */
  color?: string
}

export type RingChartProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** What is being split. In the middle while nothing is picked. */
  label: string
  /** Gets the parts. If it rejects it is tried once more, and then the middle offers to try again. */
  load: (signal: AbortSignal) => Promise<RingItem[]>
  /** Change it to load again. The old parts stay, dimmed, until the new ones come. */
  loadKey?: string | number
  formatValue?: (value: number) => string
  errorText?: string
  retryText?: string
}

// In this order each can be told from the next with any kind of colour blindness. After these, grey.
const COLORS = ["#257de0", "#00b894", "#6a4ce2", "#d28e05", "#d6409f"]
const GREY = "#7c7c82"

/** Degrees between two parts. */
const GAP = 6
const LINE = 92
const BAND = 20
const inDegrees = (length: number, radius: number) => (length / radius) * (180 / Math.PI)

const move = "transition-[r,stroke-width,stroke-dasharray,opacity] duration-500 ease-out motion-reduce:transition-none"

/** Parts of a whole. Point at one and its band folds into the line, while the middle says how much it is. */
export function RingChart({ label, load, loadKey = "", formatValue = (value) => value.toLocaleString("en"), errorText = "Couldn’t load it.", retryText = "Try again", className, ...props }: RingChartProps) {
  const [shown, setShown] = React.useState<{ run: string; items: RingItem[] }>()
  const [failedRun, setFailedRun] = React.useState<string>()
  const [attempt, setAttempt] = React.useState(0)
  const [pointed, setPointed] = React.useState<string>()
  const [pinned, setPinned] = React.useState<string>()

  const run = `${attempt} ${loadKey}`
  const failed = failedRun === run
  const waiting = !failed && shown?.run !== run
  const items = shown?.items

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (loaded) => controller.signal.aborted || setShown({ run, items: loaded }),
      () => controller.signal.aborted || setFailedRun(run),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [run])

  const total = items?.reduce((sum, item) => sum + Math.max(0, item.value), 0) ?? 0
  const drawn = items?.filter((item) => item.value > 0) ?? []
  const gap = drawn.length > 1 ? GAP : 0
  let from = 0
  const parts = (items ?? []).map((item, i) => {
    const span = item.value > 0 ? (item.value / total) * (360 - drawn.length * gap) : 0
    const part = { ...item, color: item.color ?? COLORS[i] ?? GREY, start: from + gap / 2, span }
    if (span) from += span + gap
    return part
  })
  const active = parts.find((part) => part.id === (pointed ?? pinned))
  const percent = (value: number) => (total && value > 0 ? (value / total < 0.01 ? "<1%" : `${Math.round((value / total) * 100)}%`) : "0%")

  /** By the angle, so the gaps and the thin line are easy to hit too. */
  function partAt(event: React.PointerEvent | React.MouseEvent) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.x - box.width / 2
    const y = event.clientY - box.y - box.height / 2
    if (Math.hypot(x, y) < box.width * 0.3 || Math.hypot(x, y) > box.width / 2) return undefined
    const angle = (Math.atan2(x, -y) * (180 / Math.PI) + 360) % 360
    return parts.find((part) => part.span && angle >= part.start - gap / 2 && angle < part.start + part.span + gap / 2)?.id
  }

  const toggle = (id?: string) => setPinned(id === pinned ? undefined : id)

  return (
    <div {...props} aria-busy={waiting || undefined} className={cn("@container w-72 max-w-full text-foreground", className)}>
      <div className="relative">
        <svg
          viewBox="0 0 200 200"
          fill="none"
          aria-hidden="true"
          onPointerMove={(event) => event.pointerType !== "touch" && setPointed(partAt(event))}
          onPointerLeave={() => setPointed(undefined)}
          onClick={(event) => toggle(partAt(event))}
          className={cn("block w-full transition-opacity duration-300", items && (waiting || failed) && "opacity-40", !items && waiting && "motion-safe:animate-pulse")}
        >
          {!items && <circle cx="100" cy="100" r={LINE} strokeWidth="4" className="stroke-secondary" />}
          {parts.map((part) => {
            if (!part.span) return null
            const on = part.id === active?.id
            // A narrow part gets a thinner band, so its round ends never reach the next one.
            const width = Math.min(BAND, (part.span * Math.PI * 78) / 180)
            const radius = LINE - 3 - width / 2
            const cap = inDegrees(width / 2, radius)
            const lineCap = inDegrees(2, LINE)
            const turn = (degrees: number) => `rotate(${part.start + degrees - 90} 100 100)`
            return (
              <g key={part.id} stroke={part.color} strokeLinecap="round" className={cn("transition-opacity duration-300", active && !on && "opacity-55")}>
                <circle cx="100" cy="100" pathLength="360" r={on ? LINE : radius} strokeWidth={on ? 0 : width} strokeDasharray={`${Math.max(0.01, part.span - 2 * cap)} 360`} transform={turn(cap)} className={cn(move, "opacity-20 starting:opacity-0")} />
                <circle cx="100" cy="100" pathLength="360" r={LINE} strokeWidth={on ? 6 : 4} strokeDasharray={`${Math.max(0.01, part.span - 2 * lineCap)} 360`} transform={turn(lineCap)} className={cn(move, "duration-700 starting:[stroke-dasharray:0.01_360]")} />
              </g>
            )
          })}
        </svg>
        <div className="pointer-events-none absolute inset-[24%] flex flex-col items-center justify-center text-center">
          {failed ? (
            <>
              <p role="alert" className="text-sm text-muted-foreground">{errorText}</p>
              <button type="button" onClick={() => setAttempt(attempt + 1)} className="pointer-events-auto mt-1 cursor-pointer rounded-md px-2 py-1 text-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">{retryText}</button>
            </>
          ) : (
            <>
              <p className="max-w-full truncate text-sm text-muted-foreground">{active?.label ?? label}</p>
              {items && (
                <p className="flex items-center gap-2 text-2xl font-medium tracking-tight whitespace-nowrap tabular-nums">
                  {active && <span aria-hidden="true" style={{ backgroundColor: active.color }} className="size-2 rounded-full" />}
                  {formatValue(active?.value ?? total)}
                  {active && <span className="font-normal text-muted-foreground">{percent(active.value)}</span>}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {/* The same numbers in words, and the way in for the keyboard and for touch. */}
      <ul aria-label={label} className="mt-4 text-sm">
        {parts.map((part) => (
          <li key={part.id}>
            <button
              type="button"
              aria-pressed={part.id === pinned}
              onClick={() => toggle(part.id)}
              onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(part.id)}
              onPointerLeave={() => setPointed(undefined)}
              onFocus={(event) => event.currentTarget.matches(":focus-visible") && setPointed(part.id)}
              onBlur={() => setPointed(undefined)}
              className={cn("flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11", part.id === active?.id && "bg-secondary")}
            >
              <span aria-hidden="true" style={{ backgroundColor: part.color }} className="size-2.5 shrink-0 rounded-[3px]" />
              <span className="min-w-0 flex-1 truncate">{part.label}</span>
              <span className="font-medium tabular-nums">{formatValue(part.value)}</span>
              {/* Where it is narrow the name needs the room, and the middle still says it. */}
              <span className="w-10 text-right @max-[14rem]:hidden text-muted-foreground tabular-nums">{percent(part.value)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
