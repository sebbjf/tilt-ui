"use client"

import * as React from "react"
import { useSavedPick } from "@/hooks/use-saved-pick"
import { cn } from "@/lib/utils"

export type Account = {
  id: string
  name: string
  /** In grey under the name, such as its plan. */
  plan?: string
  /** Any CSS colour for its tile. Each gets one of its own if left out. */
  color?: string
}

export type AccountSwitchProps = Omit<React.ComponentProps<"button">, "children" | "value" | "defaultValue" | "popoverTarget"> & {
  accounts: Account[]
  /** The id of the open one at the start. Change the key to load another. */
  defaultValue: string
  /** Switches. If it rejects it is tried once more, and then the last one is back. The signal aborts when a newer pick replaces this one. */
  onSwitch: (id: string, signal: AbortSignal) => unknown
  /** Shows the tile alone, for a nav folded into a rail. */
  compact?: boolean
  /** More to do, under the workspaces. A function gets one that closes the panel. */
  children?: React.ReactNode | ((close: () => void) => React.ReactNode)
  /** What is picked. Names the button and its panel. */
  label?: string
  pendingText?: string
  /** For 3 seconds in place of the plan, when it had to go back. */
  errorText?: string
}

const colors = ["#257de0", "#00b894", "#6a4ce2", "#d28e05", "#d6409f", "#7c7c82"]

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toLocaleUpperCase()

function Tile({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      // Mixed with the text colour, so any colour can be read on light and dark.
      style={{ color: `color-mix(in oklab, ${color} 62%, var(--color-foreground))`, backgroundColor: `color-mix(in oklab, ${color} 18%, var(--color-card))` }}
      className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-xs font-semibold tracking-wide", className)}
    >
      {initials(name)}
    </span>
  )
}

/** Says which workspace is open, and goes to another. */
export function AccountSwitch({
  accounts,
  defaultValue,
  onSwitch,
  compact = false,
  children,
  label = "Workspace",
  pendingText = "Switching…",
  errorText = "Couldn’t switch",
  className,
  style,
  ...props
}: AccountSwitchProps) {
  const id = React.useId()
  const anchor = `--${id.replace(/\W/g, "")}`
  const { value, status, pick } = useSavedPick(defaultValue, onSwitch)
  const note = React.useRef<HTMLSpanElement>(null)
  const colorOf = (account: Account) => account.color ?? colors[accounts.indexOf(account) % colors.length]!
  const current = accounts.find((account) => account.id === value) ?? accounts[0]
  const pending = status === "pending"
  const failed = status === "failed"

  // A tile has no room for words, so they come out beside it.
  const aside = compact && failed
  React.useEffect(() => {
    note.current?.togglePopover(aside)
  }, [aside])

  const close = () => document.getElementById(id)?.hidePopover()

  // Tab works too, and goes through what is under the workspaces.
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
    const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, a[href]"))
    const at = stops.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined || !stops.length) return
    event.preventDefault()
    stops.at(to % stops.length)!.focus()
  }

  if (!current) return null
  const under = pending ? pendingText : failed ? errorText : current.plan

  return (
    <>
      <button
        type="button"
        {...props}
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-busy={pending || undefined}
        aria-label={`${label}: ${current.name}`}
        style={{ anchorName: anchor, ...style }}
        className={cn(
          "group flex h-11 max-w-full cursor-pointer touch-manipulation items-center gap-2.5 overflow-hidden rounded-xl p-1 text-left text-sm text-foreground outline-none select-none",
          "transition-[background-color,scale] duration-150 ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
          // The tile keeps its place, so a nav can fold around it.
          compact ? "w-11" : "w-full",
          className,
        )}
      >
        <Tile
          key={current.id}
          name={current.name}
          color={colorOf(current)}
          className={cn("transition-[scale,rotate,opacity] duration-400 ease-spring motion-reduce:transition-none motion-safe:starting:scale-50 motion-safe:starting:-rotate-12 starting:opacity-0", pending && "motion-safe:animate-pulse")}
        />
        <span className={cn("min-w-0 flex-1 transition-opacity duration-200 motion-reduce:transition-none", compact && "opacity-0")}>
          <span className="block truncate leading-4.5 font-medium">{current.name}</span>
          {under && <span className={cn("block truncate text-xs leading-4 text-muted-foreground", failed && "font-medium text-destructive")}>{under}</span>}
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("mr-1.5 size-4 shrink-0 text-muted-foreground transition-[color,opacity] duration-200 group-hover:text-foreground", compact && "opacity-0")}>
          <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />
        </svg>
      </button>

      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        onKeyDown={onKeyDown}
        onToggle={(event) => {
          if (event.newState === "open") event.currentTarget.querySelector<HTMLElement>("[aria-current]")?.focus()
        }}
        className={cn(
          // Hangs from the button. A browser that cannot do that puts it in the middle.
          "fixed inset-0 m-auto h-fit w-64 max-w-[calc(100vw-1rem)] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]",
          "max-h-[min(26rem,calc(100dvh-1rem))] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-1.5 text-sm text-foreground shadow-xl shadow-black/5 transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        <ul aria-label={label} className="space-y-0.5">
          {accounts.map((account) => {
            const on = account.id === current.id
            return (
              <li key={account.id}>
                <button
                  type="button"
                  aria-current={on || undefined}
                  onClick={() => {
                    close()
                    void pick(account.id)
                  }}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl p-1 text-left outline-none transition-colors duration-150 hover:bg-accent focus-visible:bg-accent"
                >
                  <Tile name={account.name} color={colorOf(account)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate leading-4.5 font-medium">{account.name}</span>
                    {account.plan && <span className="block truncate text-xs leading-4 text-muted-foreground">{account.plan}</span>}
                  </span>
                  {on && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="mr-2 size-4 shrink-0"><path d="M20 6 9 17l-5-5" /></svg>}
                </button>
              </li>
            )
          })}
        </ul>
        {children && <div className="mt-1.5 border-t border-border pt-1.5">{typeof children === "function" ? children(close) : children}</div>}
      </div>

      <span
        ref={note}
        popover="manual"
        aria-hidden="true"
        style={{ positionAnchor: anchor }}
        className="pointer-events-none fixed inset-0 m-auto h-fit w-fit rounded-lg border-0 bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground shadow-lg shadow-black/10 transition-opacity duration-200 starting:opacity-0 supports-[position-area:right]:inset-auto supports-[position-area:right]:mx-2.5 supports-[position-area:right]:my-0 supports-[position-area:right]:[position-area:right] supports-[position-area:right]:[position-try-fallbacks:flip-inline,bottom]"
      >
        {errorText}
      </span>
      <span role="status" className="sr-only">{pending ? pendingText : failed ? `${errorText}. ${label}: ${current.name}` : ""}</span>
    </>
  )
}
