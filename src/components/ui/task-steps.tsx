"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type TaskStep = {
  id: string
  label: string
  /** Stop when `signal` aborts. `report` shows a short line of progress under the label. */
  run: (signal: AbortSignal, report: (text: string) => void) => unknown
}

export type TaskStepsProps = Omit<React.ComponentProps<"div">, "children"> & {
  steps: TaskStep[]
  onComplete?: () => void
  startText?: string
  cancelText?: string
  retryText?: string
  resumeText?: string
  doneText?: string
  cancelledText?: string
  runningText?: string
  errorText?: (error: unknown) => string
}

type State = {
  /** Steps before this one are done. */
  at: number
  phase: "idle" | "running" | "failed" | "cancelled" | "done"
  note: string
}

/** Runs steps one after another. A failure stops there, and retrying starts from that step. */
export function TaskSteps({
  steps,
  onComplete,
  startText = "Start",
  cancelText = "Cancel",
  retryText = "Retry",
  resumeText = "Resume",
  doneText = "All done",
  cancelledText = "Cancelled",
  runningText = "Working",
  errorText = () => "This step didn’t work.",
  className,
  ...props
}: TaskStepsProps) {
  const [{ at, phase, note }, setState] = React.useState<State>({ at: 0, phase: "idle", note: "" })
  const controller = React.useRef<AbortController>(undefined)

  React.useEffect(() => () => controller.current?.abort(), [])

  async function run(from: number) {
    const current = new AbortController()
    controller.current = current
    for (let index = from; index < steps.length; index++) {
      setState({ at: index, phase: "running", note: "" })
      try {
        await steps[index]!.run(current.signal, (text) => {
          if (!current.signal.aborted) setState({ at: index, phase: "running", note: text })
        })
      } catch (error) {
        if (!current.signal.aborted) setState({ at: index, phase: "failed", note: errorText(error) })
        return
      }
      if (current.signal.aborted) return
    }
    setState({ at: steps.length, phase: "done", note: "" })
    onComplete?.()
  }

  function press() {
    if (phase === "done") return
    if (phase !== "running") return void run(at)
    controller.current?.abort()
    setState({ at, phase: "cancelled", note: "" })
  }

  const actions = { idle: startText, running: cancelText, failed: retryText, cancelled: resumeText, done: doneText }

  return (
    <div {...props} className={cn("w-full text-sm", className)}>
      <ol>
        {steps.map((step, index) => {
          const done = index < at
          const running = index === at && phase === "running"
          const failed = index === at && phase === "failed"
          const detail = running || failed ? note : ""
          return (
            <li key={step.id} aria-current={running ? "step" : undefined} className="relative flex gap-3 pb-3 last:pb-0">
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="absolute top-8 bottom-1 left-[0.8125rem] w-0.5 overflow-hidden rounded-full bg-border">
                  <span className={cn("absolute inset-0 origin-top bg-primary transition-[scale] duration-500 ease-out motion-reduce:transition-none", !done && "scale-y-0")} />
                </span>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative grid size-7 shrink-0 place-items-center rounded-full border border-input bg-card text-xs font-medium text-muted-foreground shadow-xs transition-[scale,background-color,border-color,color] duration-300 ease-out motion-reduce:transition-none",
                  running && "border-transparent",
                  done && "border-primary bg-primary text-primary-foreground",
                  failed && "border-transparent bg-destructive text-card",
                )}
              >
                <span className={cn("transition-opacity duration-200", (done || failed || running) && "opacity-0", running && "delay-150 motion-reduce:delay-0")}>{index + 1}</span>
                {/* The spinner waits a moment, so a fast step goes straight to its tick. */}
                <svg viewBox="0 0 28 28" fill="none" strokeWidth="2.5" strokeLinecap="round" className={cn("absolute -inset-px size-7 opacity-0 transition-opacity duration-200", running && "animate-spin opacity-100 delay-150 motion-reduce:animate-none")}>
                  <circle cx="14" cy="14" r="12.5" className="stroke-border" />
                  <path d="M14 1.5A12.5 12.5 0 0 1 26.5 14" className="stroke-primary" />
                </svg>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={cn("absolute size-4 transition-opacity", !done && "opacity-0")}>
                  <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" className="transition-[stroke-dashoffset] delay-100 duration-400 ease-out [stroke-dasharray:1] motion-reduce:transition-none" style={{ strokeDashoffset: done ? 0 : 1 }} />
                </svg>
                {failed && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="absolute size-4 transition-[scale,opacity] duration-400 ease-spring motion-reduce:transition-none starting:scale-50 starting:opacity-0">
                    <path d="M7 7l10 10M17 7 7 17" />
                  </svg>
                )}
              </span>
              <span className="min-w-0 flex-1 pt-1">
                <span className={cn("block font-medium transition-colors duration-300", !done && !running && !failed && "text-muted-foreground")}>{step.label}</span>
                {/* Always there, so the list does not move when a line appears. */}
                <span className={cn("block min-h-5 text-muted-foreground", failed && "text-destructive")}>
                  <span key={detail} className="block transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[3px]">{detail}</span>
                </span>
              </span>
            </li>
          )
        })}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          aria-disabled={phase === "done" || undefined}
          // The second click of a double click would cancel what the first one started.
          onClick={(event) => event.detail < 2 && press()}
          className={cn(
            "inline-grid h-10 min-w-28 cursor-pointer place-items-center rounded-lg px-4 font-medium shadow-xs outline-none transition-[scale,background-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11",
            phase === "running" || phase === "done" ? "border border-input bg-card text-foreground hover:bg-accent" : "bg-primary text-primary-foreground hover:bg-primary/90",
            "aria-disabled:cursor-default aria-disabled:shadow-none aria-disabled:hover:bg-card aria-disabled:active:scale-100",
          )}
        >
          <span key={phase} className="transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[3px]">{actions[phase]}</span>
        </button>
        {phase === "cancelled" && <span className="text-muted-foreground transition-opacity duration-300 starting:opacity-0">{cancelledText}</span>}
      </div>
      <span role="status" className="sr-only">
        {phase === "running" ? `${runningText}: ${steps[at]?.label}` : phase === "done" ? doneText : phase === "cancelled" ? cancelledText : ""}
      </span>
      <span role="alert" className="sr-only">{phase === "failed" ? `${steps[at]?.label}: ${note}` : ""}</span>
    </div>
  )
}
