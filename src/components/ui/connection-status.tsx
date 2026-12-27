"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type ConnectionStatusProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Whether it is down, when your app knows better than the browser. Left out, the browser decides. */
  offline?: boolean
  /** Asks your server whether it is there. Rejecting means not yet. Without it there is no countdown. */
  onCheck?: (signal: AbortSignal) => unknown
  /** How long it has to be down before it shows, in ms. */
  delay?: number
  offlineText?: string
  waitText?: (seconds: number) => string
  checkingText?: string
  retryText?: string
  onlineText?: string
}

type Phase = "online" | "waiting" | "checking" | "back"

// Seconds until each new try. The last one repeats.
const WAITS = [5, 10, 20, 40, 60]
// A check that takes longer has failed, and one that is faster still shows for a moment.
const CHECK_LIMIT = 10000
const CHECK_SHOWN = 500
const BACK_FOR = 2500

function subscribe(listener: () => void) {
  window.addEventListener("online", listener)
  window.addEventListener("offline", listener)
  return () => {
    window.removeEventListener("online", listener)
    window.removeEventListener("offline", listener)
  }
}

const paths: Record<Phase, string> = {
  online: "M4 12.5l5 5L20 6.5",
  back: "M4 12.5l5 5L20 6.5",
  waiting: "M12 19.5v.01M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 5-2.7M19 12a10 10 0 0 0-3-2.1M2 8.5a15 15 0 0 1 4.2-2.7M22 8.5A15 15 0 0 0 11 4.6M3 3l18 18",
  checking: "M21 12a9 9 0 1 1-6.2-8.56",
}

export function ConnectionStatus({
  offline,
  onCheck,
  delay = 1000,
  offlineText = "You’re offline",
  waitText = (seconds) => `Trying again in ${seconds} s`,
  checkingText = "Checking…",
  retryText = "Try now",
  onlineText = "Back online",
  className,
  onFocus,
  ...props
}: ConnectionStatusProps) {
  const browserOnline = React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  const down = offline ?? !browserOnline
  const [phase, setPhase] = React.useState<Phase>("online")
  // The pill keeps its last words while it fades out.
  const [shown, setShown] = React.useState<Phase>("back")
  if (phase !== "online" && phase !== shown) setShown(phase)
  const [left, setLeft] = React.useState(WAITS[0]!)
  // Only a check the person asked for is announced.
  const [asked, setAsked] = React.useState(false)

  const pill = React.useRef<HTMLDivElement>(null)
  const cameFrom = React.useRef<HTMLElement>(null)
  // The same as `phase`, for what runs later.
  const now = React.useRef<Phase>("online")
  const tries = React.useRef(0)
  const request = React.useRef<AbortController>(undefined)
  const latest = React.useRef({ offline, onCheck })
  React.useEffect(() => {
    latest.current = { offline, onCheck }
  })

  function go(next: Phase) {
    now.current = next
    setPhase(next)
  }

  function wait() {
    setLeft(WAITS[Math.min(tries.current++, WAITS.length - 1)]!)
    setAsked(false)
    go("waiting")
  }

  function back() {
    request.current?.abort()
    request.current = undefined
    tries.current = 0
    // The button is going away: the keyboard returns to where it was.
    const active = document.activeElement
    if (active && pill.current?.contains(active) && active.matches(":focus-visible")) cameFrom.current?.focus({ preventScroll: true })
    go("back")
  }

  async function check() {
    if (request.current || !latest.current.onCheck) return
    const controller = new AbortController()
    request.current = controller
    go("checking")
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(CHECK_LIMIT)])
    const [answer] = await Promise.allSettled([
      Promise.race([
        (async () => latest.current.onCheck!(signal))(),
        new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason as Error), { once: true })),
      ]),
      new Promise((resolve) => setTimeout(resolve, CHECK_SHOWN)),
    ])
    // It was settled some other way in the meantime.
    if (request.current !== controller) return
    request.current = undefined
    // With `offline` set, only a change of that prop ends it.
    if (answer.status === "fulfilled" && latest.current.offline === undefined) back()
    else wait()
  }

  // What the timers below call, always from the last render.
  const run = React.useRef({ wait, back, check })
  React.useEffect(() => {
    run.current = { wait, back, check }
  })

  React.useEffect(() => {
    const showing = now.current === "waiting" || now.current === "checking"
    if (down) {
      if (showing) return
      // A blip that is over before this says nothing.
      const timer = setTimeout(() => run.current.wait(), delay)
      return () => clearTimeout(timer)
    }
    if (!showing) return
    // The browser only knows about the network, so the server gets asked too.
    if (latest.current.offline === undefined && latest.current.onCheck) void run.current.check()
    else run.current.back()
  }, [down, delay])

  const counts = phase === "waiting" && !!onCheck
  React.useEffect(() => {
    if (!counts) return
    // By the clock, since a tab in the background ticks slowly.
    const end = Date.now() + left * 1000
    const timer = setInterval(() => {
      const seconds = Math.ceil((end - Date.now()) / 1000)
      if (seconds > 0) return setLeft(seconds)
      clearInterval(timer)
      void run.current.check()
    }, 250)
    return () => clearInterval(timer)
    // `left` is only where it starts from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts])

  React.useEffect(() => {
    if (phase !== "back") return
    const timer = setTimeout(() => go("online"), BACK_FOR)
    return () => clearTimeout(timer)
  }, [phase])

  React.useEffect(
    () => () => {
      request.current?.abort()
      request.current = undefined
    },
    [],
  )

  const details = !!onCheck && shown !== "back"
  const fold = "grid transition-[grid-template-columns,grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none"

  return (
    <>
      <div
        {...props}
        ref={pill}
        inert={phase === "online"}
        onFocus={(event) => {
          onFocus?.(event)
          if (!event.currentTarget.contains(event.relatedTarget)) cameFrom.current = event.relatedTarget as HTMLElement | null
        }}
        className={cn(
          "fixed inset-x-0 top-4 z-50 mx-auto flex min-h-11 w-fit max-w-[calc(100%-2rem)] items-center rounded-full border border-input bg-popover px-1.5 text-sm text-foreground shadow-lg",
          "transition-[opacity,translate] duration-400 ease-spring motion-reduce:transition-none",
          phase === "online" && "pointer-events-none -translate-y-3 opacity-0 duration-200 ease-out",
          className,
        )}
      >
        <svg
          key={shown}
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("mx-2 size-4.5 shrink-0 text-muted-foreground transition-opacity duration-300 starting:opacity-0", shown === "checking" && "animate-spin motion-reduce:animate-none", shown === "back" && "text-success")}
        >
          <path d={paths[shown]} />
        </svg>
        <div className="min-w-0 py-1.5 pr-3">
          <p className="leading-5 font-medium">{shown === "back" ? onlineText : offlineText}</p>
          <div className={cn(fold, details ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
            <p className="min-h-0 overflow-hidden text-xs leading-4 text-muted-foreground tabular-nums">{shown === "checking" ? checkingText : waitText(left)}</p>
          </div>
        </div>
        <div inert={!details} className={cn(fold, details ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0")}>
          <div className="min-w-0 overflow-hidden">
            <button
              type="button"
              aria-disabled={phase === "checking" || undefined}
              onClick={() => {
                if (request.current) return
                setAsked(true)
                void check()
              }}
              className="my-1.5 h-8 cursor-pointer touch-manipulation rounded-full bg-secondary px-3.5 font-medium whitespace-nowrap text-secondary-foreground outline-none select-none transition-[scale,background-color,opacity] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.97] aria-disabled:cursor-default aria-disabled:opacity-50 motion-reduce:active:scale-100 pointer-coarse:h-11"
            >
              {retryText}
            </button>
          </div>
        </div>
      </div>
      {/* The countdown stays out of here, or it would be read every second. */}
      <span role="status" className="sr-only">
        {phase === "online" ? "" : phase === "back" ? onlineText : phase === "checking" && asked ? checkingText : offlineText}
      </span>
    </>
  )
}
