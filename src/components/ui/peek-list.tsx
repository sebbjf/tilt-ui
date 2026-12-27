"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type PeekItem = { id: string; name: string; href: string; count?: number }
export type PeekPhoto = { src: string; alt: string }
export type Peek = { photos: PeekPhoto[]; people?: string[] }

export type PeekListProps = Omit<React.ComponentProps<"div">, "children"> & {
  label: string
  items: PeekItem[]
  /** Gets what is on the card, once for each item. Rejecting is tried once more, and after that the next time it is pointed at. */
  loadPeek: (id: string, signal: AbortSignal) => Promise<Peek>
  peopleText?: (names: string[]) => string
  /** On the card when it did not come. The link works all the same. */
  errorText?: string
  peekText?: string
}

/** A pause before the first one, so that passing over the list does not set it off. */
const OPEN_DELAY = 120
const MOVE_DELAY = 50
const CLOSE_DELAY = 160
/** How far past the ends of the list the card may go, in px. */
const OVERHANG = 48

const prints = ["left-[3%] -rotate-7 starting:translate-x-1/2", "left-[27%] rotate-4 -translate-y-1", "left-[51%] rotate-9 translate-y-2 starting:-translate-x-1/2"]

const namesOf = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(" and "))

function Print({ photo, index }: { photo?: PeekPhoto; index: number }) {
  const [ready, setReady] = React.useState(false)
  return (
    <li
      style={{ transitionDelay: `${index * 40}ms` }}
      className={cn("absolute top-3 w-[46%] rounded-2xl bg-card p-1 shadow-lg ring-1 shadow-black/10 ring-border transition-[rotate,translate] duration-400 ease-spring starting:rotate-0 motion-reduce:transition-none", prints[index])}
    >
      <span className="block aspect-square overflow-hidden rounded-xl bg-secondary">
        {photo && <img src={photo.src} alt={photo.alt} draggable={false} onLoad={() => setReady(true)} className={cn("size-full object-cover text-xs transition-opacity duration-300 motion-reduce:transition-none", !ready && "opacity-0")} />}
      </span>
    </li>
  )
}

/** A list of links with one card between them. It glides to the one you point at and shows what is inside. */
export function PeekList({
  label,
  items,
  loadPeek,
  peopleText = namesOf,
  errorText = "No preview right now",
  peekText = "Preview",
  className,
  onPointerLeave,
  onBlur,
  onKeyDown,
  ...props
}: PeekListProps) {
  const cardId = React.useId()
  const root = React.useRef<HTMLDivElement>(null)
  const card = React.useRef<HTMLDivElement>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const request = React.useRef<AbortController>(undefined)
  const [peeks, setPeeks] = React.useState<Record<string, Peek>>({})
  const [failed, setFailed] = React.useState<string>()
  // Closed, it keeps its last item while it fades.
  const [at, setAt] = React.useState({ id: "", open: false, y: 0, glide: false, turn: 0 })

  const item = items.find(({ id }) => id === at.id)
  const open = at.open && !!item
  const peek = Object.hasOwn(peeks, at.id) ? peeks[at.id] : undefined

  React.useEffect(
    () => () => {
      clearTimeout(timer.current)
      request.current?.abort()
      request.current = undefined
    },
    [],
  )

  // A finger has nowhere to leave to, so a tap elsewhere shuts it.
  React.useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => !root.current?.contains(event.target as Node) && hide()
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [open])

  function hide(wait = 0) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      request.current?.abort()
      request.current = undefined
      setAt((last) => ({ ...last, open: false }))
    }, wait)
  }

  function show(id: string, row: HTMLElement, wait = 0) {
    clearTimeout(timer.current)
    if (open && at.id === id) return
    timer.current = setTimeout(() => {
      const height = card.current!.offsetHeight
      const { top, bottom } = row.getBoundingClientRect()
      const end = row.parentElement!.offsetHeight - height + OVERHANG
      const beside = card.current!.offsetLeft >= row.offsetWidth
      const y = beside
        ? Math.max(Math.min(-OVERHANG, end), Math.min(Math.max(-OVERHANG, end), row.offsetTop + (row.offsetHeight - height) / 2))
        : bottom + height > window.innerHeight && top > height
          ? row.offsetTop - height
          : row.offsetTop + row.offsetHeight
      const indexOf = (find: string) => items.findIndex((other) => other.id === find)
      setAt((last) => ({ id, open: true, y, glide: last.open, turn: last.open ? Math.sign(indexOf(id) - indexOf(last.id)) : 0 }))
      void load(id)
    }, wait)
  }

  async function load(id: string) {
    request.current?.abort()
    request.current = undefined
    setFailed(undefined)
    if (Object.hasOwn(peeks, id)) return
    const controller = new AbortController()
    request.current = controller
    try {
      const loaded = await quietRetry(() => loadPeek(id, controller.signal), controller.signal)
      if (request.current === controller) setPeeks((all) => ({ ...all, [id]: loaded }))
    } catch {
      if (request.current === controller) setFailed(id)
    }
  }

  return (
    <div
      {...props}
      ref={root}
      onPointerLeave={(event) => {
        onPointerLeave?.(event)
        if (event.pointerType !== "touch") hide(CLOSE_DELAY)
      }}
      onBlur={(event) => {
        onBlur?.(event)
        if (!event.currentTarget.contains(event.relatedTarget)) hide()
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.key === "Escape" && open) {
          event.stopPropagation()
          hide()
        }
      }}
      className={cn("@container relative isolate", className)}
    >
      <ul aria-label={label} className="@md:pr-66">
        {items.map(({ id, name, href, count }) => {
          const active = open && id === at.id
          return (
            <li
              key={id}
              onPointerEnter={(event) => event.pointerType !== "touch" && show(id, event.currentTarget, open ? MOVE_DELAY : OPEN_DELAY)}
              onFocus={(event) => event.target.matches(":focus-visible") && show(id, event.currentTarget)}
              className={cn("flex items-center rounded-2xl transition-[background-color,color] duration-200", active ? "bg-foreground/6" : open && "text-muted-foreground")}
            >
              <a href={href} aria-describedby={active ? cardId : undefined} className="flex min-h-13 min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={cn("truncate text-lg font-medium tracking-tight transition-[translate] duration-400 ease-spring motion-reduce:transition-none", active && "translate-x-1")}>{name}</span>
                {count !== undefined && <span className="text-sm text-muted-foreground tabular-nums">{count}</span>}
              </a>
              {/* Only where there is no pointer to hover with. */}
              <button
                type="button"
                aria-label={`${peekText}: ${name}`}
                aria-expanded={active}
                aria-controls={cardId}
                onClick={(event) => (active ? hide() : show(id, event.currentTarget.closest("li")!))}
                className="mr-1 hidden size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:grid"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4.5 transition-[rotate] duration-400 ease-spring motion-reduce:transition-none", active && "rotate-180")}>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </li>
          )
        })}
      </ul>

      <div
        ref={card}
        id={cardId}
        style={{ translate: `0 ${at.y}px` }}
        className={cn(
          "pointer-events-none absolute top-0 right-0 z-10 w-64 max-w-full rounded-[1.75rem] bg-popover p-3 text-popover-foreground shadow-xl ring-1 shadow-black/10 ring-border motion-reduce:transition-none",
          open ? "opacity-100 @md:pointer-events-auto pointer-coarse:pointer-events-auto" : "invisible scale-95 opacity-0",
          open && at.glide ? "transition-[translate,opacity,scale] duration-400 ease-spring" : "transition-[opacity,scale,visibility] duration-200 ease-out",
        )}
      >
        {/* It leans the way it came from, and settles. */}
        <div key={at.id} style={{ "--turn": `${at.turn * 4}deg` } as React.CSSProperties} className="transition-[rotate] duration-500 ease-spring motion-safe:starting:rotate-(--turn)">
          <ul className="relative aspect-[1.5]">
            {prints.map((_, index) => (!peek || peek.photos[index]) && <Print key={index} photo={peek?.photos[index]} index={index} />)}
          </ul>
          <div className="mt-2 flex h-9 items-center gap-2 px-1.5 text-sm text-muted-foreground">
            {peek?.people?.length ? (
              <>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-4.5 shrink-0">
                  <circle cx="9" cy="8" r="3.5" />
                  <path d="M2.500 19.500c.6-3.500 3.200-5.500 6.500-5.500s5.900 2 6.500 5.500M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c1.900.8 3.100 2.500 3.500 5" />
                </svg>
                <span className="truncate">{peopleText(peek.people)}</span>
              </>
            ) : failed === at.id ? (
              errorText
            ) : (
              !peek && <span aria-hidden="true" className="h-3 w-2/3 rounded-full bg-secondary motion-safe:animate-pulse" />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
