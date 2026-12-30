"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type OrbitPhoto = { src: string; alt: string }

export type PhotoOrbitProps = Omit<React.ComponentProps<"div">, "onChange"> & {
  /** Names it for screen readers. */
  label: string
  /** At least one. A few are repeated to go all the way round. */
  photos: OrbitPhoto[]
  /** Seconds from one photo to the next while it turns by itself. */
  pace?: number
  /** Called with the photo somebody brings to the front. */
  onChange?: (index: number) => void
  pauseText?: string
  playText?: string
  hintText?: string
  previousText?: string
  nextText?: string
}

/** Fewer than this leaves holes in the ring. */
const FILL = 24
/** How far a flick goes on, in ms at the speed it had. */
const GLIDE = 220
/** How long a photo that was brought to the front stays there. */
const HOLD = 2000

const mod = (n: number, by: number) => ((n % by) + by) % by

function Photo({ photo }: { photo: OrbitPhoto }) {
  const [state, setState] = React.useState<"waiting" | "ready" | "broken">("waiting")
  // One that is gone keeps its place and its words.
  if (state === "broken") return <span className="grid size-full place-items-center overflow-hidden p-[0.5cqw] text-center text-[1.4cqw] text-muted-foreground">{photo.alt}</span>
  return (
    <img
      src={photo.src}
      alt=""
      draggable={false}
      onLoad={() => setState("ready")}
      onError={() => setState("broken")}
      className={cn("size-full object-cover transition-[opacity,filter] duration-700 ease-out motion-reduce:transition-none", state === "waiting" && "opacity-0 blur-md")}
    />
  )
}

const icon = (d: string) => <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d={d} /></svg>

/** A ring of photos that turns around what you put inside. Drag it, flick it, or press a photo to bring it to the front. */
export function PhotoOrbit({ label, photos, pace = 3, onChange, pauseText = "Pause", playText = "Play", hintText = "Drag to rotate", previousText = "Previous photo", nextText = "Next photo", className, children, ...props }: PhotoOrbitProps) {
  const slots = photos.length * Math.max(1, Math.ceil(FILL / photos.length))
  const ring = React.useRef<HTMLDivElement>(null)
  // Where the ring is, counted in photos. It moves on every frame, so it stays out of React.
  const place = React.useRef(0)
  const goal = React.useRef<number>(undefined)
  const held = React.useRef(0)
  const drag = React.useRef<{ x: number; from: number; at: number; time: number; speed: number; moved: boolean }>(undefined)
  const [playing, setPlaying] = React.useState(true)
  const [current, setCurrent] = React.useState<number>()

  const tick = React.useEffectEvent((now: number, elapsed: number) => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    if (goal.current !== undefined) {
      place.current += (goal.current - place.current) * (still ? 1 : 1 - Math.exp(-elapsed / 160))
      if (Math.abs(goal.current - place.current) < 0.001) {
        place.current = goal.current
        goal.current = undefined
        held.current = now + HOLD
      }
    } else if (playing && !drag.current && now > held.current) {
      place.current += elapsed / (pace * 1000)
    }
    Array.from(ring.current!.children).forEach((child, i) => {
      const angle = ((i - place.current) / slots) * 2 * Math.PI
      const near = (1 + Math.cos(angle)) / 2
      // Real perspective: the far side is under half the size of the near one.
      const size = 1 / (1 + 1.35 * (1 - near))
      const card = child as HTMLElement
      card.style.transform = `translate(-50%, -50%) translate(${54 * size ** 0.6 * Math.sin(angle)}cqw, ${15.2 * Math.cos(angle)}cqw) rotate(${-12 * Math.sin(angle)}deg) scale(${size})`
      card.style.zIndex = String(Math.round(near * 100))
    })
  })

  React.useLayoutEffect(() => {
    // Nothing moves by itself for somebody who asked for less motion.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false)
    let last = performance.now()
    let frame = 0
    const loop = (now: number) => {
      // A tab that comes back does not jump ahead.
      tick(now, Math.min(50, Math.max(0, now - last)))
      last = now
      frame = requestAnimationFrame(loop)
    }
    tick(last, 0)
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [slots])

  function go(to: number) {
    goal.current = to
    const index = mod(to, photos.length)
    setCurrent(index)
    if (index !== current) onChange?.(index)
  }

  const step = (by: number) => go(Math.round(goal.current ?? place.current) + by)

  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0) return
    goal.current = undefined
    drag.current = { x: event.clientX, from: place.current, at: event.clientX, time: event.timeStamp, speed: 0, moved: false }
  }

  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    const now = drag.current
    if (!now) return
    if (!now.moved) {
      if (Math.abs(event.clientX - now.x) < 5) return
      now.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    // The photos in front move to the right as their number goes down.
    const perPhoto = event.currentTarget.clientWidth * (3.4 / slots)
    const elapsed = Math.max(1, event.timeStamp - now.time)
    now.speed = now.speed * 0.4 + ((now.at - event.clientX) / perPhoto / elapsed) * 0.6
    now.at = event.clientX
    now.time = event.timeStamp
    place.current = now.from + (now.x - event.clientX) / perPhoto
  }

  function onPointerUp(event: React.PointerEvent) {
    const now = drag.current
    drag.current = undefined
    if (!now) return
    if (now.moved) {
      // Held still before letting go: it stays there.
      const speed = event.timeStamp - now.time > 80 ? 0 : now.speed
      return go(Math.round(place.current + speed * GLIDE))
    }
    const card = event.type === "pointerup" && (event.target as Element).closest<HTMLElement>("[data-slot-index]")
    if (!card) return
    // The nearest way round to the one that was pressed.
    const away = mod(Number(card.dataset.slotIndex) - place.current + slots / 2, slots) - slots / 2
    go(Math.round(place.current + away))
  }

  const button = "flex h-10 min-w-10 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-medium shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:active:scale-100 pointer-coarse:h-11 pointer-coarse:min-w-11"

  return (
    <div
      {...props}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        const by = { ArrowLeft: 1, ArrowRight: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        step(by)
      }}
      className={cn("@container w-full text-foreground", className)}
    >
      <div className="relative isolate h-[46cqw] overflow-hidden">
        <div
          ref={ring}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
        >
          {Array.from({ length: slots }, (_, i) => (
            <div key={i} data-slot-index={i} className="absolute top-[22cqw] left-1/2 h-[15cqw] w-[12cqw] overflow-hidden bg-secondary">
              <Photo photo={photos[i % photos.length]!} />
            </div>
          ))}
        </div>
        {/* In the middle of the ring. Only what is inside takes the pointer, so the rest still drags. */}
        <div className="pointer-events-none absolute inset-x-[20cqw] top-[22cqw] -translate-y-1/2 text-center *:pointer-events-auto">{children}</div>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button type="button" onClick={() => setPlaying(!playing)} className={cn(button, "justify-self-start px-4")}>
          {icon(playing ? "M9 5v14M15 5v14" : "M7 5l12 7-12 7z")}
          {playing ? pauseText : playText}
        </button>
        {/* Too narrow, it would run into the button next to it. */}
        <p className="text-center text-sm text-muted-foreground @max-xs:hidden">{hintText}</p>
        <div className="col-start-3 flex gap-2 justify-self-end">
          <button type="button" aria-label={previousText} onClick={() => step(1)} className={button}>{icon("m15 6-6 6 6 6")}</button>
          <button type="button" aria-label={nextText} onClick={() => step(-1)} className={button}>{icon("m9 6 6 6-6 6")}</button>
        </div>
      </div>
      {/* Only what somebody chose is read out, not every photo that goes by. */}
      <p aria-live="polite" className="sr-only">{current === undefined ? "" : `${photos[current]?.alt}, ${current + 1} / ${photos.length}`}</p>
    </div>
  )
}
