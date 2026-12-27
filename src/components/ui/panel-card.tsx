"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type PanelCardProps<Data = unknown> = Omit<React.ComponentProps<"section">, "title" | "children"> & {
  title: string
  description?: string
  /** Buttons or a menu, at the end of the title. */
  actions?: React.ReactNode
  footer?: React.ReactNode
  /** Gets what the panel shows. If it rejects it is tried once more, and then the panel offers to try again. Change the key to load something else. */
  load?: (signal: AbortSignal) => Promise<Data>
  /** With `load`, a function that gets what was loaded. */
  children?: React.ReactNode | ((data: Data) => React.ReactNode)
  /** Room kept for the content while there is none, in px. Only with `load`. */
  height?: number
  /** Whether there is nothing to show. An empty array or null if left out. */
  isEmpty?: (data: Data) => boolean
  /** Lets the title fold the panel shut. */
  foldable?: boolean
  defaultOpen?: boolean
  /** For the time of the last update. */
  locale?: string
  updatedText?: (ago: string) => string
  refreshText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

const MINUTE = 60_000
const press = "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"

function ago(ms: number, locale: string) {
  const say = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })
  const minutes = Math.round(ms / MINUTE)
  if (minutes < 1) return say.format(0, "second")
  if (minutes < 60) return say.format(-minutes, "minute")
  const hours = Math.round(minutes / 60)
  return hours < 24 ? say.format(-hours, "hour") : say.format(-Math.round(hours / 24), "day")
}

/** A card for anything. It can load what it shows, refresh it in place and fold away. */
export function PanelCard<Data = unknown>({
  title,
  description,
  actions,
  footer,
  load,
  children,
  height = 160,
  isEmpty = (data) => data == null || (Array.isArray(data) && data.length === 0),
  foldable = false,
  defaultOpen = true,
  locale = "en",
  updatedText = (time) => `Updated ${time}`,
  refreshText = "Refresh",
  emptyText = "Nothing here yet.",
  errorText = "Couldn’t load it.",
  retryText = "Try again",
  className,
  ...props
}: PanelCardProps<Data>) {
  const id = React.useId()
  const [shown, setShown] = React.useState<{ data: Data; at: number }>()
  const [status, setStatus] = React.useState<"loading" | "idle" | "failed">(load ? "loading" : "idle")
  const [now, setNow] = React.useState(0)
  const [open, setOpen] = React.useState(!foldable || defaultOpen)
  const [said, setSaid] = React.useState("")
  const request = React.useRef<AbortController>(undefined)
  const refresh = React.useRef<HTMLButtonElement>(null)

  async function read() {
    if (!load) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    try {
      const data = await quietRetry(() => load(controller.signal), controller.signal)
      if (controller.signal.aborted) return
      const at = Date.now()
      setShown({ data, at })
      setNow(at)
      setStatus("idle")
      // The first time, the content speaks for itself.
      if (shown) setSaid(updatedText(ago(0, locale)))
    } catch {
      if (controller.signal.aborted) return
      setStatus("failed")
      setSaid(errorText)
    }
  }

  const start = React.useEffectEvent(() => void read())
  React.useEffect(() => {
    start()
    return () => request.current?.abort()
  }, [])

  // Keeps "2 min ago" true.
  const loaded = shown !== undefined
  React.useEffect(() => {
    if (!loaded) return
    const timer = setInterval(() => setNow(Date.now()), MINUTE / 2)
    return () => clearInterval(timer)
  }, [loaded])

  function again() {
    setStatus("loading")
    setSaid("")
    void read()
  }

  function retry() {
    // The pressed button is going away.
    refresh.current?.focus({ preventScroll: true })
    again()
  }

  const waiting = status === "loading"
  const empty = shown !== undefined && isEmpty(shown.data)
  const name = <span className="min-w-0 wrap-anywhere">{title}</span>

  return (
    <section {...props} aria-labelledby={id} aria-busy={waiting || undefined} className={cn("flex w-full min-w-0 flex-col rounded-3xl bg-card text-sm text-foreground shadow-md ring-1 shadow-black/5 ring-border", className)}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 p-5">
        <div className="min-w-0 flex-[1_1_8rem]">
          <h3 id={id} className="text-base leading-6 font-medium">
            {foldable ? (
              <button type="button" aria-expanded={open} aria-controls={`${id}body`} onClick={() => setOpen(!open)} className={cn(press, "-mx-1.5 flex max-w-full items-center gap-1.5 rounded-lg px-1.5 text-left pointer-coarse:min-h-11")}>
                {name}
                <Icon path="M6 9l6 6 6-6" className={cn("text-muted-foreground transition-[rotate] duration-400 ease-spring motion-reduce:transition-none", !open && "-rotate-90")} />
              </button>
            ) : (
              name
            )}
          </h3>
          {description && <p className="mt-0.5 text-muted-foreground">{description}</p>}
        </div>
        {(actions || load) && (
          <div className="-my-1 flex max-w-full flex-wrap items-center gap-1">
            {actions}
            {load && (
              <button
                ref={refresh}
                type="button"
                aria-label={`${refreshText}: ${title}`}
                title={refreshText}
                aria-disabled={waiting || undefined}
                onClick={() => waiting || again()}
                className={cn(press, "grid size-8 place-items-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-out hover:bg-secondary hover:text-foreground active:scale-[0.94] aria-disabled:cursor-default motion-reduce:active:scale-100 pointer-coarse:size-11")}
              >
                <Icon path="M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5" className={cn(waiting && shown && "motion-safe:animate-spin")} />
              </button>
            )}
          </div>
        )}
      </div>

      <div id={`${id}body`} inert={!open} className={cn("grid min-h-0 flex-1", foldable && "transition-[grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
        {/* The padding is inside what is cut off, so focus rings are not. */}
        <div className={cn("flex min-w-0 flex-col", foldable && "overflow-hidden")}>
          <div style={{ minHeight: load && height + 20 }} className={cn("flex min-w-0 flex-1 flex-col px-5 pt-0.5 pb-5 transition-opacity duration-300", waiting && shown && "opacity-40")}>
            {!load ? (
              typeof children !== "function" && children
            ) : shown ? (
              empty ? (
                <p className="m-auto text-center text-muted-foreground">{emptyText}</p>
              ) : typeof children === "function" ? (
                children(shown.data)
              ) : (
                children
              )
            ) : waiting ? (
              <span aria-hidden="true" className="flex-1 rounded-2xl bg-secondary motion-safe:animate-pulse" />
            ) : (
              <div className="m-auto text-center">
                <p className="text-muted-foreground">{errorText}</p>
                <button type="button" onClick={retry} className={cn(press, "mt-1 rounded-md px-2 py-1 font-medium underline underline-offset-4 pointer-coarse:py-3")}>{retryText}</button>
              </div>
            )}
          </div>
          {(footer || load) && (
            <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 pb-5 text-xs leading-5 text-muted-foreground">
              <div className="min-w-0">{footer}</div>
              {shown && status === "failed" ? (
                <p>
                  {errorText}{" "}
                  <button type="button" onClick={retry} className={cn(press, "rounded font-medium text-foreground underline underline-offset-4 pointer-coarse:py-3")}>{retryText}</button>
                </p>
              ) : (
                shown && (
                  <time dateTime={new Date(shown.at).toISOString()} title={new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(shown.at)}>
                    {updatedText(ago(now - shown.at, locale))}
                  </time>
                )
              )}
            </div>
          )}
        </div>
      </div>
      <span role="status" className="sr-only">{said}</span>
    </section>
  )
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}
