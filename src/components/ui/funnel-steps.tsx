"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type FunnelStep = {
  id: string
  label: string
  /** How many got here. */
  value: number
}

export type FunnelStepsProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What the way is about. */
  label: string
  /** Gets the steps, from the first to the last. If it rejects it is tried once more, and then the funnel offers to try again. */
  load: (signal: AbortSignal) => Promise<FunnelStep[]>
  /** Change it to load again. The old shape stays, dimmed, and then turns into the new one. */
  loadKey?: string | number
  /** How many steps to keep room for while the first ones load. */
  placeholders?: number
  formatValue?: (value: number) => string
  /** After how many reach the next step. */
  goOnText?: string
  /** After how many do not. */
  lostText?: string
  /** The line at the top while no step is picked. */
  overallText?: (percent: string, first: FunnelStep, last: FunnelStep) => string
  emptyText?: string
  errorText?: string
  retryText?: string
}

/** From one height to the next, in a 100 by 100 box. `turned` runs it from top to bottom. */
function shape(from: number, to: number, turned: boolean) {
  const at = (x: number, y: number) => (turned ? `${y} ${x}` : `${x} ${y}`)
  const [a, b] = [50 - from / 2, 50 - to / 2]
  return `M${at(0, a)}L${at(35, a)}C${at(70, a)} ${at(70, b)} ${at(100, b)}L${at(100, 100 - b)}C${at(70, 100 - b)} ${at(70, 100 - a)} ${at(35, 100 - a)}L${at(0, 100 - a)}Z`
}

function percent(part: number, whole: number) {
  const share = whole > 0 ? (part / whole) * 100 : 0
  return share > 0 && share < 0.1 ? "<0.1%" : `${share < 10 ? Number(share.toFixed(1)) : Math.round(share)}%`
}

/** How many make it from each step to the next. Point at one to see who stayed behind. */
export function FunnelSteps({
  label,
  load,
  loadKey = "",
  placeholders = 4,
  formatValue = (value) => value.toLocaleString("en"),
  goOnText = "go on",
  lostText = "lost",
  overallText = (percent, first, last) => `${percent} from ${first.label} to ${last.label}`,
  emptyText = "Nobody has started yet.",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: FunnelStepsProps) {
  const [attempt, setAttempt] = React.useState(0)
  const [shown, setShown] = React.useState<{ run: string; steps: FunnelStep[] }>()
  const [failedRun, setFailedRun] = React.useState<string>()
  const [pointed, setPointed] = React.useState<string>()
  const [pinned, setPinned] = React.useState<string>()

  const run = `${attempt} ${loadKey}`
  const failed = failedRun === run
  const waiting = !failed && shown?.run !== run

  const get = React.useEffectEvent((signal: AbortSignal) => load(signal))
  React.useEffect(() => {
    const controller = new AbortController()
    quietRetry(() => get(controller.signal), controller.signal).then(
      (steps) => controller.signal.aborted || setShown({ run, steps }),
      () => controller.signal.aborted || setFailedRun(run),
    )
    return () => {
      controller.abort()
      // A failure belongs to one try only, also when the same key comes back.
      setFailedRun(undefined)
    }
  }, [run])

  const loaded = shown?.steps ?? []
  const widest = Math.max(0, ...loaded.map((step) => step.value))
  // A step with a few people in it never looks empty.
  const size = (value: number) => (value > 0 ? Math.max(3, (value / widest) * 100) : 0.5)
  const steps = loaded.map((step, i) => {
    const next = loaded[i + 1]
    const on = next && Math.min(step.value, next.value)
    return { ...step, height: size(step.value), next: size(next?.value ?? step.value), on, lost: on === undefined ? undefined : step.value - on }
  })
  const active = steps.find((step) => step.id === (pointed ?? pinned))
  const first = loaded[0]
  const last = loaded.at(-1)

  return (
    <section {...props} tabIndex={-1} aria-label={label} aria-busy={waiting || undefined} className={cn("@container w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      {/* Two lines on a narrow card, kept from the start. */}
      <div className="mt-1 min-h-12 text-sm leading-6 @sm:min-h-6">
        {failed ? (
          <p role="alert" className="text-muted-foreground">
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
        ) : active ? (
          <p>
            <span className="font-medium">{active.label}</span>
            <span className="text-muted-foreground">
              {active.on === undefined
                ? ` · ${formatValue(active.value)} · ${percent(active.value, first!.value)}`
                : ` · ${formatValue(active.on)} ${goOnText} (${percent(active.on, active.value)}) · ${formatValue(active.lost!)} ${lostText}`}
            </span>
          </p>
        ) : first && last ? (
          <p className="font-medium">{overallText(percent(last.value, first.value), first, last)}</p>
        ) : shown ? (
          <p className="text-muted-foreground">{emptyText}</p>
        ) : (
          <span aria-hidden="true" className="block h-5 w-44 max-w-full rounded-lg bg-secondary motion-safe:animate-pulse" />
        )}
      </div>

      {/* ponytail: beside each other from 24rem on. Past five steps the names there get cut, so give it a wide card. */}
      <ol aria-label={label} className={cn("mt-4 flex flex-col transition-opacity duration-300 @sm:flex-row", shown && (waiting || failed) && "opacity-40")}>
        {!shown && Array.from({ length: placeholders }, (_, i) => (
          <li key={i} aria-hidden="true" className="flex h-20 items-center gap-4 @sm:block @sm:h-52 @sm:flex-1">
            <span className={cn("block h-full w-28 border-card bg-secondary/70 @sm:mt-14 @sm:h-28 @sm:w-auto @sm:border-r-2", waiting && "motion-safe:animate-pulse")} />
          </li>
        ))}
        {steps.map((step, i) => {
          const dimmed = active && active.id !== step.id
          return (
            <li key={step.id} className="min-w-0 @sm:flex-1">
              <button
                type="button"
                aria-pressed={step.id === pinned}
                onClick={() => setPinned(step.id === pinned ? undefined : step.id)}
                onPointerEnter={(event) => event.pointerType !== "touch" && setPointed(step.id)}
                onPointerLeave={() => setPointed(undefined)}
                onFocus={(event) => event.currentTarget.matches(":focus-visible") && setPointed(step.id)}
                onBlur={() => setPointed(undefined)}
                className="flex h-20 w-full cursor-pointer items-center gap-4 rounded-xl text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring @sm:h-52 @sm:flex-col @sm:items-stretch @sm:gap-0"
              >
                <span className="order-2 flex min-w-0 flex-1 flex-col @sm:contents">
                  <span className="flex min-w-0 flex-col px-1 @sm:order-1 @sm:h-14">
                    <span className="truncate text-muted-foreground">{step.label}</span>
                    <span className="truncate text-base font-medium tabular-nums">{formatValue(step.value)}</span>
                  </span>
                  <span className="flex min-w-0 flex-wrap gap-x-2 px-1 text-xs text-muted-foreground tabular-nums @sm:order-3 @sm:h-10 @sm:flex-col @sm:pt-2">
                    {step.on !== undefined && (
                      <>
                        <span className="truncate">{percent(step.on, step.value)} {goOnText}</span>
                        <span className="truncate">{step.lost ? "−" : ""}{formatValue(step.lost!)} {lostText}</span>
                      </>
                    )}
                  </span>
                </span>
                {[true, false].map((turned) => (
                  <svg
                    key={String(turned)}
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    // It gets lighter with each step, and a thin gap sets it apart from the next.
                    style={{ color: `color-mix(in oklab, #257de0 ${100 - (i / Math.max(1, steps.length - 1)) * 50}%, var(--color-card))` }}
                    className={cn("order-1 shrink-0 transition-opacity duration-300 @sm:order-2", dimmed && "opacity-40", turned ? "h-[calc(100%-2px)] w-28 self-start @sm:hidden" : "hidden h-28 w-[calc(100%-2px)] @sm:block")}
                  >
                    {/* The ones who stayed behind, only for the step in hand. */}
                    <path d={shape(step.height, step.height, turned)} fill="currentColor" className={cn("transition-[d,opacity] duration-400 ease-out motion-reduce:transition-none", step.id === active?.id ? "opacity-20" : "opacity-0")} />
                    <path d={shape(step.height, step.next, turned)} fill="currentColor" className="transition-[d] duration-500 ease-out motion-reduce:transition-none" />
                  </svg>
                ))}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
