"use client"

import * as React from "react"
import { useSavedPick } from "@/hooks/use-saved-pick"
import { cn } from "@/lib/utils"

export type GoalMeterProps = Omit<React.ComponentProps<"section">, "children"> & {
  /** What the goal is about. */
  label: string
  /** How far it has come. Leave it out while it loads. */
  value?: number
  /** The saved one at the start. Change the key to load another. */
  defaultTarget: number
  /** How much of the time has gone by, from 0 to 1. Puts a mark where the value should be by now. */
  elapsed?: number
  /** Saves a new target. If it rejects it is tried once more, and then the old one comes back. Without it the target cannot be edited. */
  onTargetChange?: (target: number, signal: AbortSignal) => unknown
  formatValue?: (value: number) => string
  aheadText?: (difference: string) => string
  behindText?: (difference: string) => string
  onTrackText?: string
  reachedText?: string
  /** Said when there is no `elapsed` to compare with. */
  leftText?: (difference: string) => string
  /** Under that, next to the mark. */
  expectedText?: (value: string) => string
  /** Before the target. */
  ofText?: string
  editText?: string
  invalidText?: string
  errorText?: string
}

const clamp = (part: number) => Math.max(0, Math.min(1, part))
const ARC = "M14 100a86 86 0 0 1 172 0"
const edge = "rounded-lg border px-2 py-0.5 font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"

/** Half a ring that fills up to a goal, with a mark where it should be by now. Edit the goal and the ring follows as you type. */
export function GoalMeter({
  label,
  value,
  defaultTarget,
  elapsed,
  onTargetChange,
  formatValue = (value) => value.toLocaleString("en"),
  aheadText = (difference) => `${difference} ahead`,
  behindText = (difference) => `${difference} behind`,
  onTrackText = "Right on track",
  reachedText = "Goal reached",
  leftText = (difference) => `${difference} to go`,
  expectedText = (value) => `Should be at ${value} by now`,
  ofText = "of",
  editText = "Change the goal",
  invalidText = "Write a number above 0.",
  errorText = "Couldn’t save it. The old goal is back.",
  className,
  ...props
}: GoalMeterProps) {
  const id = React.useId()
  const { value: picked, status, pick } = useSavedPick(String(defaultTarget), (next, signal) => onTargetChange?.(Number(next), signal))
  const [draft, setDraft] = React.useState<string>()
  const [invalid, setInvalid] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  // Enter and Escape give the focus back. Leaving by Tab or a click does not.
  const giveBack = React.useRef(false)
  const editing = draft !== undefined

  React.useLayoutEffect(() => {
    if (editing || !giveBack.current) return
    giveBack.current = false
    button.current?.focus()
  }, [editing])

  const isGoal = (text = "") => Number(text) > 0 && Number.isFinite(Number(text))
  const target = Number(isGoal(draft) ? draft : picked)
  const loaded = value !== undefined
  const part = loaded && target > 0 ? clamp(value / target) : 0
  const reached = loaded && value >= target
  const due = elapsed === undefined ? undefined : clamp(elapsed)
  const difference = loaded && due !== undefined ? value - due * target : undefined

  function pace() {
    if (!loaded) return undefined
    if (reached) return reachedText
    if (difference === undefined) return leftText(formatValue(target - value))
    // Closer than this nobody would call it ahead or behind.
    if (Math.abs(difference) < target * 0.005) return onTrackText
    return difference > 0 ? aheadText(formatValue(difference)) : behindText(formatValue(-difference))
  }
  const words = pace()
  const icon = reached || words === onTrackText ? "m5 12.5 4.5 4.5L19 7.5" : difference === undefined ? undefined : difference > 0 ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6"

  function close() {
    setDraft(undefined)
    setInvalid(false)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      giveBack.current = true
      close()
    }
    if (event.key === "Enter") {
      event.preventDefault()
      if (!isGoal(draft)) return setInvalid(true)
      giveBack.current = true
      void pick(String(Number(draft)))
      close()
    }
  }

  const message = invalid ? invalidText : status === "failed" ? errorText : ""

  return (
    <section {...props} aria-label={label} aria-busy={!loaded || undefined} className={cn("w-full rounded-3xl bg-card p-5 text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="relative mx-auto mt-3 max-w-64">
        <svg
          viewBox="0 0 200 110"
          fill="none"
          strokeLinecap="round"
          role="meter"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={loaded ? Math.max(0, Math.min(target, value)) : 0}
          aria-valuetext={loaded ? `${formatValue(value)} ${ofText} ${formatValue(target)}${words ? `. ${words}` : ""}` : "…"}
          className="block w-full"
        >
          <path d={ARC} strokeWidth="14" className={cn("transition-[stroke] duration-500", loaded ? "stroke-[color-mix(in_oklab,#257de0_16%,var(--color-card))]" : "stroke-secondary motion-safe:animate-pulse")} />
          {loaded && (
            <path
              d={ARC}
              pathLength="100"
              strokeWidth="14"
              strokeDasharray={`${part * 100} 200`}
              // An empty dash would still draw its round end.
              className={cn("transition-[stroke-dasharray,stroke] duration-700 ease-out motion-reduce:transition-none starting:[stroke-dasharray:0_200]", reached ? "stroke-[#00b894]" : "stroke-[#257de0]", !part && "opacity-0")}
            />
          )}
          {loaded && due !== undefined && !reached && (
            <g style={{ rotate: `${due * 180}deg`, transformOrigin: "100px 100px" }}>
              <path d="M5 100h18" strokeWidth="7" className="stroke-card" />
              <path d="M5 100h18" strokeWidth="3" className="stroke-foreground" />
            </g>
          )}
        </svg>
        <p aria-hidden="true" className="absolute inset-x-[16%] bottom-0 text-center text-3xl font-medium tracking-tight">
          {loaded ? formatValue(value) : <span className="mx-auto block h-8 w-24 rounded-lg bg-secondary motion-safe:animate-pulse" />}
        </p>
      </div>

      <div className="mt-1.5 flex min-h-8 items-center justify-center gap-1 text-sm text-muted-foreground">
        <span>{ofText}</span>
        {editing ? (
          <input
            autoFocus
            type="number"
            inputMode="decimal"
            step="any"
            aria-label={editText}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? id : undefined}
            value={draft}
            onChange={(event) => {
              setDraft(event.currentTarget.value)
              setInvalid(false)
            }}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={onKeyDown}
            onBlur={() => {
              // Already closed by a key.
              if (giveBack.current) return
              if (isGoal(draft)) void pick(String(Number(draft)))
              close()
            }}
            className={cn(edge, "w-32 border-input bg-background text-center aria-invalid:border-destructive pointer-coarse:text-base")}
          />
        ) : onTargetChange ? (
          <button ref={button} type="button" aria-label={`${editText}: ${formatValue(target)}`} onClick={() => setDraft(picked)} className={cn(edge, "group flex cursor-pointer items-center gap-1.5 border-transparent transition-colors hover:bg-secondary")}>
            {formatValue(target)}
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>
          </button>
        ) : (
          <span className="px-1 font-medium text-foreground">{formatValue(target)}</span>
        )}
      </div>

      {/* Two lines that are always there, so nothing below ever moves. */}
      <div className="mt-2 min-h-11 text-center text-sm">
        {words && (
          <p className="flex items-center justify-center gap-1.5 font-medium">
            {icon && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0"><path d={icon} /></svg>}
            {words}
          </p>
        )}
        {!message && loaded && due !== undefined && !reached && (
          <p className="mt-1 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden="true" className="h-3 w-0.5 shrink-0 rounded-full bg-foreground" />
            {expectedText(formatValue(due * target))}
          </p>
        )}
        <p id={id} role="status" className={cn("text-xs text-destructive", message && "mt-1")}>{message}</p>
      </div>
    </section>
  )
}
