"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type FolderTab = {
  id: string
  label: string
  content: React.ReactNode
  /** Any CSS colour. It is mixed into the card, so the text can be read on light and dark. */
  color?: string
}

export type FolderTabsProps = Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  /** Names the tabs for screen readers. */
  label: string
  folders: FolderTab[]
  /** The one in front at the start. The first if left out. */
  defaultValue?: string
  onChange?: (id: string) => void
}

/** How far each folder stands out behind the next, and how tall its tab is, in rem. */
const STEP = 1.75
const TAB = 2.25
/** The room at both ends, where the corners of the folder are. */
const EDGE = "1.25rem"

const move = "transition-[translate] duration-500 ease-spring motion-reduce:transition-none"

/** Folders one behind another. Press a tab and that one comes to the front. */
export function FolderTabs({ label, folders, defaultValue, onChange, className, style, ...props }: FolderTabsProps) {
  const id = React.useId()
  // From front to back. The one you leave goes right behind the one you open.
  const [picked, setPicked] = React.useState<string[]>([defaultValue ?? folders[0]!.id])
  const ids = folders.map((folder) => folder.id)
  const order = [...picked.filter((one) => ids.includes(one)), ...ids.filter((one) => !picked.includes(one))]
  const front = order[0]!
  const top = (one: string) => `0 ${(folders.length - 1 - order.indexOf(one)) * STEP}rem`
  const slot = (i: number) => ({ left: `calc(${EDGE} + (100% - 2 * ${EDGE}) * ${i / folders.length})`, width: `calc((100% - 2 * ${EDGE}) / ${folders.length})`, height: `${TAB}rem` })

  function open(next: string) {
    if (next === front) return
    setPicked([next, ...order.filter((one) => one !== next)])
    onChange?.(next)
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const at = ids.indexOf(front)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = to % ids.length
    open(ids.at(next)!)
    ;(event.currentTarget.children[(next + ids.length) % ids.length] as HTMLElement).focus()
  }

  return (
    <div {...props} style={{ paddingBottom: `${(folders.length - 1) * STEP}rem`, ...style }} className={cn("relative text-foreground", className)}>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="pointer-events-none absolute inset-0 z-50">
        {folders.map((folder, i) => (
          <button
            key={folder.id}
            type="button"
            role="tab"
            id={`${id}${folder.id}-tab`}
            aria-controls={`${id}${folder.id}`}
            aria-selected={folder.id === front}
            tabIndex={folder.id === front ? 0 : -1}
            onClick={() => open(folder.id)}
            style={{ ...slot(i), translate: top(folder.id) }}
            className={cn(move, "pointer-events-auto absolute top-0 cursor-pointer touch-manipulation rounded-t-xl text-transparent outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset")}
          >
            {/* Its words are drawn on the folder, so they go behind the others with it. */}
            <span className="sr-only">{folder.label}</span>
          </button>
        ))}
      </div>
      {/* All in the same place, so they are all as tall as the tallest and nothing below jumps. */}
      <div className="grid">
        {folders.map((folder, i) => {
          const on = folder.id === front
          return (
            <div
              key={folder.id}
              style={{ zIndex: folders.length - order.indexOf(folder.id), translate: top(folder.id), paddingTop: `${TAB}rem`, color: `color-mix(in oklab, ${folder.color ?? "transparent"} ${folder.color ? 24 : 0}%, var(--color-card))` }}
              className={cn(move, "relative flex min-w-0 [grid-area:1/1] [filter:drop-shadow(0_0_0.5px_rgb(0_0_0/0.35))_drop-shadow(0_-3px_6px_rgb(0_0_0/0.07))]")}
            >
              {/* The tab, with a slope at each side. It overlaps the folder by a hair so no line shows between them. */}
              <span aria-hidden="true" style={{ ...slot(i), height: `${TAB + 0.0625}rem` }} className="absolute top-0 flex">
                <svg viewBox="0 0 20 36" preserveAspectRatio="none" className="-mr-px h-full w-5 shrink-0 fill-current"><path d="M0 36C9 36 7 0 20 0v36z" /></svg>
                <span className="grid min-w-0 flex-1 place-items-center bg-current"><span className={cn("max-w-full truncate text-sm font-medium text-foreground transition-opacity duration-300", !on && "opacity-70")}>{folder.label}</span></span>
                <svg viewBox="0 0 20 36" preserveAspectRatio="none" className="-ml-px h-full w-5 shrink-0 fill-current"><path d="M20 36C11 36 13 0 0 0v36z" /></svg>
              </span>
              <div className="min-w-0 flex-1 rounded-3xl bg-current">
                <div
                  role="tabpanel"
                  id={`${id}${folder.id}`}
                  aria-labelledby={`${id}${folder.id}-tab`}
                  inert={!on}
                  className={cn("p-5 text-foreground transition-opacity duration-300 motion-reduce:transition-none", !on && "opacity-0")}
                >
                  {folder.content}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
