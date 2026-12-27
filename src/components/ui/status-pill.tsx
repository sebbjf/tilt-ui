"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type StatusOption = {
  id: string
  label: string
  /** How far along it is, from 0 to 1. 0 is a dashed ring and 1 a full disc with a tick. */
  progress: number
  /** Any CSS colour. The text colour if left out. */
  color?: string
}

export type StatusPillProps = Omit<React.ComponentProps<"button">, "onChange" | "value" | "defaultValue" | "children" | "popoverTarget"> & {
  /** What the status is about. Names the button and its menu. */
  label: string
  options: StatusOption[]
  /** The saved one at the start. Change the key to load another. */
  defaultValue: string
  /** Saves the pick. If it rejects it is tried once more, and then the pill goes back. The signal aborts when a newer pick replaces this one. */
  onChange: (id: string, signal: AbortSignal) => unknown
  /** Shows the ring alone. */
  compact?: boolean
  /** Said in the pill for a moment when it had to go back. */
  errorText?: (label: string) => string
}

const ERROR_FOR = 3000

const tint = (color = "currentColor") => ({
  // Mixed with the text colour, so any colour can be read on light and dark.
  color: `color-mix(in oklab, ${color} 62%, var(--color-foreground))`,
  backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`,
})

/** A ring that fills up like a pie. On 1 it closes and the tick draws itself. */
function Ring({ progress }: { progress: number }) {
  const done = progress >= 1
  const move = "transition-[stroke-dashoffset,stroke-dasharray,opacity,r] duration-500 ease-out motion-reduce:transition-none"
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" className="size-4.5 shrink-0 -rotate-90">
      <circle cx="10" cy="10" r="8" strokeWidth="1.75" pathLength="80" strokeLinecap="round" strokeDasharray={progress <= 0 ? "5 5" : "10 0"} className={move} />
      {/* A stroke as wide as its radius makes a slice. */}
      <circle cx="10" cy="10" r={done ? 4.5 : 2.75} strokeWidth={done ? 9 : 5.5} pathLength="1" strokeDasharray="1" strokeDashoffset={1 - Math.max(0, Math.min(1, progress))} className={cn(move, progress <= 0 && "opacity-0")} />
      <path
        d="M6.3 10.3l2.6 2.5 4.8-5.3"
        pathLength="1"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1"
        strokeDashoffset={done ? 0 : 1}
        className={cn("origin-center rotate-90 stroke-card transition-[stroke-dashoffset,opacity] duration-300 ease-out motion-reduce:transition-none", done ? "delay-200" : "opacity-0")}
      />
    </svg>
  )
}

/** The status of a thing, as a pill you can press to move it along. */
export function StatusPill({ label, options, defaultValue, onChange, compact = false, errorText = (status) => `Still ${status}`, className, style, ...props }: StatusPillProps) {
  const id = React.useId()
  const [value, setValue] = React.useState(defaultValue)
  const [failed, setFailed] = React.useState(false)
  const saved = React.useRef(defaultValue)
  const request = React.useRef<AbortController>(undefined)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const menu = React.useRef<HTMLDivElement>(null)
  const current = options.find((option) => option.id === value) ?? options[0]!

  React.useEffect(() => () => clearTimeout(timer.current), [])

  async function pick(next: string) {
    menu.current?.hidePopover()
    if (next === value) return
    clearTimeout(timer.current)
    setFailed(false)
    setValue(next)
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    try {
      await quietRetry(() => onChange(next, controller.signal), controller.signal)
      if (request.current === controller) saved.current = next
    } catch {
      if (request.current !== controller) return
      setValue(saved.current)
      setFailed(true)
      timer.current = setTimeout(() => setFailed(false), ERROR_FOR)
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const items = Array.from(menu.current!.querySelectorAll<HTMLElement>("[role=menuitemradio]"))
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key]
    if (event.key === "Tab") menu.current!.hidePopover()
    if (to === undefined) return
    event.preventDefault()
    items.at(to % items.length)!.focus()
  }

  // Every label is in the pill, folded shut, so its width can glide from one to the next.
  const words = [...options.map((option) => ({ key: option.id, text: option.label, on: !failed && option.id === current.id })), { key: " failed", text: errorText(current.label), on: failed }]

  return (
    <>
      <button
        type="button"
        {...props}
        popoverTarget={id}
        aria-haspopup="menu"
        aria-label={`${label}: ${current.label}`}
        style={{ ...tint(current.color), ...style }}
        className={cn(
          "inline-flex h-8 max-w-full cursor-pointer touch-manipulation items-center rounded-[0.625rem] px-[0.4375rem] text-sm font-medium outline-none select-none pointer-coarse:h-11 pointer-coarse:rounded-xl pointer-coarse:px-3",
          "transition-[scale,color,background-color] duration-300 ease-out hover:brightness-95 active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:brightness-125",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
      >
        <Ring progress={current.progress} />
        <span aria-hidden="true" className="flex min-w-0">
          {words.map(({ key, text, on }) => (
            <span key={key} className={cn("grid transition-[grid-template-columns,opacity,filter] duration-400 ease-out motion-reduce:transition-none", on && (!compact || failed) ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0 blur-[3px]")}>
              <span className="overflow-hidden whitespace-nowrap">
                <span className="px-1.5">{text}</span>
              </span>
            </span>
          ))}
        </span>
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        onToggle={(event) => {
          if (event.newState === "open") event.currentTarget.querySelector<HTMLElement>("[aria-checked=true]")?.focus()
        }}
        className={cn(
          // Hangs from the button. A browser that cannot do that puts it in the middle.
          "fixed inset-0 m-auto h-fit w-fit min-w-44 supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]",
          "rounded-xl border border-border bg-popover p-1 text-sm text-foreground shadow-xl shadow-black/5 transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="menuitemradio"
            aria-checked={option.id === value}
            tabIndex={-1}
            onClick={() => void pick(option.id)}
            className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent aria-checked:font-medium pointer-coarse:h-11"
          >
            <span className="flex" style={{ color: tint(option.color).color }}><Ring progress={option.progress} /></span>
            {option.label}
          </button>
        ))}
      </div>
      <span role="status" className="sr-only">{failed ? errorText(current.label) : ""}</span>
    </>
  )
}
