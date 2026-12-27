"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type Reaction = {
  id: string
  /** Names the button, along with the count. */
  label: string
  /** An outline icon. It fills in when the person reacts. */
  icon: React.ReactNode
  /** Including the person's own, if `active`. */
  count: number
  /** Whether the person has reacted. */
  active?: boolean
  /** Its colour once pressed. The accent if left out. */
  color?: string
}

export type ReactionBarProps = Omit<React.ComponentProps<"div">, "onToggle" | "onError"> & {
  reactions: Reaction[]
  /** Saves one reaction. If it rejects it is tried once more, and then quietly taken back. The signal aborts when a newer press replaces this one. */
  onToggle: (id: string, active: boolean, signal: AbortSignal) => unknown
  /** Gets what onToggle threw. Nothing is shown to the person. */
  onError?: (error: unknown, id: string) => void
}

type Request = { turn: number; controller: AbortController; acked: number; saved: boolean }

const SPARKS = 7

/** A number whose digits roll between `low` and `low + 1`: up when it grows, down when it shrinks. */
function Count({ low, up }: { low: number; up: boolean }) {
  const to = String(low + 1)
  // Both get the room of the longer one, so nothing moves from 9 to 10.
  const pad = String(low).padStart(to.length, " ")
  return (
    <span aria-hidden="true" className="inline-flex tabular-nums">
      {[...to].map((digit, i) => (
        <span key={to.length - i} className="h-5 overflow-hidden leading-5 whitespace-pre">
          <span className={cn("flex flex-col transition-[translate] duration-400 ease-spring motion-reduce:transition-none", up && pad[i] !== digit && "-translate-y-5")}>
            <span>{pad[i]}</span>
            <span>{digit}</span>
          </span>
        </span>
      ))}
    </span>
  )
}

/** Reactions with counts, on one bar. Each changes at once and is saved behind. */
export function ReactionBar({ reactions, onToggle, onError, className, "aria-label": label = "Reactions", ...props }: ReactionBarProps) {
  // What the person pressed, over what `reactions` says.
  const [pressed, setPressed] = React.useState<Record<string, boolean>>({})
  const requests = React.useRef(new Map<string, Request>())

  function celebrate(button: HTMLElement) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    button.querySelector("[data-slot=icon]")?.animate({ scale: ["1", "0.6", "1.35", "1"], rotate: ["0deg", "-12deg", "8deg", "0deg"] }, { duration: 500, easing: "ease-out" })
    button.querySelectorAll("[data-slot=spark]").forEach((spark, i) => {
      const angle = (i / SPARKS) * 2 * Math.PI - Math.PI / 2
      const at = (radius: number) => `${Math.cos(angle) * radius}px ${Math.sin(angle) * radius}px`
      spark.animate({ translate: [at(6), at(20)], scale: ["1", "0"], opacity: [1, 1, 0] }, { duration: 550, delay: 120, easing: "cubic-bezier(0.22, 1, 0.36, 1)" })
    })
  }

  async function toggle(id: string, next: boolean, before: boolean) {
    let request = requests.current.get(id)
    if (!request) requests.current.set(id, (request = { turn: 0, controller: new AbortController(), acked: 0, saved: before }))
    request.controller.abort()
    const { signal } = (request.controller = new AbortController())
    const turn = ++request.turn
    setPressed((all) => ({ ...all, [id]: next }))
    try {
      await quietRetry(() => onToggle(id, next, signal), signal)
    } catch (error) {
      if (turn !== request.turn) return
      const { saved } = request
      setPressed((all) => ({ ...all, [id]: saved }))
      onError?.(error, id)
      return
    }
    if (turn > request.acked) {
      request.acked = turn
      request.saved = next
    }
  }

  return (
    <div
      {...props}
      role="group"
      aria-label={label}
      className={cn("inline-flex max-w-full flex-wrap gap-0.5 rounded-[1.5rem] border border-input bg-card p-1 text-sm shadow-xs", className)}
    >
      {reactions.map((reaction) => {
        const active = (Object.hasOwn(pressed, reaction.id) ? pressed[reaction.id] : reaction.active) ?? false
        const others = reaction.count - (reaction.active ? 1 : 0)
        return (
          <button
            key={reaction.id}
            type="button"
            aria-pressed={active}
            aria-label={`${reaction.label}, ${others + (active ? 1 : 0)}`}
            onClick={(event) => {
              if (!active) celebrate(event.currentTarget)
              void toggle(reaction.id, !active, reaction.active ?? false)
            }}
            style={active ? { color: reaction.color } : undefined}
            className={cn(
              "group inline-flex h-9 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground outline-none select-none pointer-coarse:h-11",
              "transition-[scale,background-color,color] duration-200 ease-out hover:bg-accent active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100",
              "focus-visible:ring-2 focus-visible:ring-ring",
              active ? "bg-current/12 text-primary hover:bg-current/18" : "hover:text-foreground",
            )}
          >
            <span aria-hidden="true" className="relative grid place-items-center transition-[translate,scale] duration-400 ease-spring group-hover:-translate-y-0.5 group-hover:scale-115 motion-reduce:transition-none">
              <span data-slot="icon" className={cn("grid [&>svg]:size-[1.125rem] [&>svg]:transition-[fill] [&>svg]:duration-200", active && "[&>svg]:fill-current")}>
                {reaction.icon}
              </span>
              {Array.from({ length: SPARKS }, (_, i) => (
                <span key={i} data-slot="spark" className="pointer-events-none absolute size-1 rounded-full bg-current opacity-0" />
              ))}
            </span>
            <Count low={others} up={active} />
          </button>
        )
      })}
    </div>
  )
}
