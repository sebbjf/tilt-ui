"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type TunnelPhoto = { src: string; alt: string }

export type PhotoTunnelProps = Omit<React.ComponentProps<"div">, "children" | "onChange"> & {
  /** Names it for screen readers. */
  label: string
  /** At least one. A few are repeated to go all the way round. */
  photos: TunnelPhoto[]
  /** Called with the photo that comes to rest in the middle. */
  onChange?: (index: number) => void
  previousText?: string
  nextText?: string
}

/** Degrees from one photo to the next. */
const ANGLE = 18
/** Enough to fill what can be seen, half a turn. */
const FILL = 180 / ANGLE
/** How far a flick goes on, in ms at the speed it had. */
const GLIDE = 220

const mod = (n: number, by: number) => ((n % by) + by) % by

function Photo({ photo }: { photo: TunnelPhoto }) {
  const [state, setState] = React.useState<"waiting" | "ready" | "broken">("waiting")
  // One that is gone keeps its place and its words.
  if (state === "broken") return <span className="grid size-full place-items-center p-2 text-center text-xs text-muted-foreground">{photo.alt}</span>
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

/** Photos on a curved wall, seen from the inside. Drag it, flick it, or press a photo to bring it to the middle. */
export function PhotoTunnel({ label, photos, onChange, previousText = "Previous photo", nextText = "Next photo", className, ...props }: PhotoTunnelProps) {
  const slots = photos.length * Math.max(1, Math.ceil(FILL / photos.length))
  const wall = React.useRef<HTMLDivElement>(null)
  const [target, setTarget] = React.useState(0)
  // Where the wall is, counted in photos. It moves on every frame, so it stays out of React.
  const place = React.useRef(-3)
  const frame = React.useRef(0)
  const drag = React.useRef<{ x: number; from: number; at: number; time: number; speed: number; moved: boolean }>(undefined)
  const current = mod(target, photos.length)

  const draw = React.useCallback(() => {
    Array.from(wall.current!.children).forEach((child, i) => {
      const angle = (mod(i - place.current + slots / 2, slots) - slots / 2) * ANGLE
      const panel = child as HTMLElement
      panel.style.transform = `translate(-50%, -50%) translateZ(22cqw) rotateY(${-angle}deg) translateZ(-44cqw)`
      panel.style.visibility = Math.abs(angle) > 80 ? "hidden" : "visible"
    })
  }, [slots])

  const settle = React.useCallback(
    (to: number) => {
      cancelAnimationFrame(frame.current)
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        place.current = to
        return draw()
      }
      let last = performance.now()
      const step = (now: number) => {
        place.current += (to - place.current) * (1 - Math.exp((last - now) / 160))
        last = now
        if (Math.abs(to - place.current) < 0.001) place.current = to
        draw()
        if (place.current !== to) frame.current = requestAnimationFrame(step)
      }
      frame.current = requestAnimationFrame(step)
    },
    [draw],
  )

  // It rolls in once, and then only moves when somebody moves it.
  const start = React.useEffectEvent(() => {
    draw()
    settle(target)
  })
  React.useLayoutEffect(() => {
    start()
    return () => cancelAnimationFrame(frame.current)
  }, [slots])

  function go(to: number) {
    settle(to)
    if (to === target) return
    setTarget(to)
    onChange?.(mod(to, photos.length))
  }

  function onPointerDown(event: React.PointerEvent) {
    if (event.button !== 0) return
    cancelAnimationFrame(frame.current)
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
    const perPhoto = event.currentTarget.clientWidth * 0.1
    const elapsed = Math.max(1, event.timeStamp - now.time)
    now.speed = now.speed * 0.4 + ((now.at - event.clientX) / perPhoto / elapsed) * 0.6
    now.at = event.clientX
    now.time = event.timeStamp
    place.current = now.from + (now.x - event.clientX) / perPhoto
    draw()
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
    const panel = event.type === "pointerup" && (event.target as Element).closest<HTMLElement>("[data-slot-index]")
    if (!panel) return go(Math.round(place.current))
    // The nearest way round to the one that was pressed.
    const away = mod(Number(panel.dataset.slotIndex) - place.current + slots / 2, slots) - slots / 2
    go(Math.round(place.current + away))
  }

  const arrow = "grid size-10 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full border border-border bg-card shadow-xs outline-none transition-[scale,background-color] duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:active:scale-100 pointer-coarse:size-11"

  return (
    <div
      {...props}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (!by) return
        event.preventDefault()
        go(target + by)
      }}
      className={cn("@container w-full text-foreground", className)}
    >
      <div
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative h-[40cqw] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing"
      >
        {/* The eye is in the middle of the ring, so the far photos are small and the near ones run off the sides. */}
        <div ref={wall} className="absolute inset-0 perspective-[22cqw]">
          {Array.from({ length: slots }, (_, i) => (
            <div key={i} data-slot-index={i} className="absolute top-1/2 left-1/2 h-[27cqw] w-[13.1cqw] overflow-hidden rounded-[0.8cqw] bg-secondary">
              <Photo photo={photos[i % photos.length]!} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2">
        <button type="button" aria-label={previousText} onClick={() => go(target - 1)} className={arrow}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d="m15 6-6 6 6 6" /></svg>
        </button>
        {/* The middle is the farthest, too small to name for those who see it. */}
        <p aria-live="polite" className="sr-only">{photos[current]?.alt}, {current + 1} / {photos.length}</p>
        <button type="button" aria-label={nextText} onClick={() => go(target + 1)} className={arrow}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>
    </div>
  )
}
