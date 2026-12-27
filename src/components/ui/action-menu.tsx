"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type ActionMenuItem = {
  id: string
  label: string
  /** Return a promise and the menu stays open until it is done. Anything else closes it at once. */
  onSelect: () => unknown
  icon?: React.ReactNode
  /** Written at the end of the row. It is only text: listening for the keys is up to you. */
  shortcut?: string
  /** Red, and it has to be pressed twice. */
  destructive?: boolean
  /** Can still be reached with the arrows, so it is known to exist. */
  disabled?: boolean
}

export type ActionMenuProps = Omit<React.ComponentProps<"button">, "children" | "popoverTarget"> & {
  /** What the actions are for, such as "Actions for Checkout". Names the button and its menu. */
  label: string
  items: (ActionMenuItem | "separator")[]
  /** Under a destructive item after the first press. */
  confirmText?: string
  pendingText?: string
  doneText?: string
  /** Under the item that failed. Pressing it again is the retry. */
  errorText?: string
}

/** Long enough to see the tick, short enough not to wait for it. */
const DONE_FOR = 600
/** A double click is not a second thought. */
const MIN_PAUSE = 350
const TYPING_FOR = 600

const icons = {
  pending: "M21 12a9 9 0 1 1-6.2-8.56",
  done: "M20 6 9 17l-5-5",
  failed: "M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5",
}

function Glyph({ status, className }: { status: keyof typeof icons; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4", status === "pending" && "motion-safe:animate-spin", className)}>
      <path d={icons[status]} pathLength={status === "done" ? 1 : undefined} className={cn(status === "done" && "[stroke-dasharray:1] transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none starting:[stroke-dashoffset:1]")} />
    </svg>
  )
}

/** The three dots of a row or a panel. What takes time shows it in its own row, and the menu waits for it. */
export function ActionMenu({
  label,
  items,
  confirmText = "Press again to confirm",
  pendingText = "Working",
  doneText = "Done",
  errorText = "That didn’t work. Press to try again.",
  className,
  onKeyDown,
  ref,
  ...props
}: ActionMenuProps) {
  const id = React.useId()
  const [open, setOpen] = React.useState(false)
  const [armed, setArmed] = React.useState<{ id: string; at: number }>()
  const [run, setRun] = React.useState<{ id: string; status: keyof typeof icons }>()
  const trigger = React.useRef<HTMLButtonElement>(null)
  const menu = React.useRef<HTMLDivElement>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const typed = React.useRef({ text: "", at: 0 })
  React.useImperativeHandle(ref, () => trigger.current!, [])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const busy = run !== undefined && run.status !== "failed"

  function close() {
    const inside = menu.current?.contains(document.activeElement)
    menu.current?.hidePopover()
    // Safari does not focus a clicked button, so it cannot give the focus back.
    if (inside) trigger.current?.focus({ preventScroll: true })
  }

  async function press(item: ActionMenuItem, at: number) {
    if (busy || item.disabled) return
    const retry = run?.id === item.id
    if (item.destructive && !retry) {
      if (armed?.id !== item.id) return setArmed({ id: item.id, at })
      if (at - armed.at < MIN_PAUSE) return
    }
    setArmed(undefined)
    try {
      // Never repeated on its own: doing some things twice is worse than not doing them.
      const result = item.onSelect()
      if (typeof (result as PromiseLike<unknown> | undefined)?.then !== "function") {
        setRun(undefined)
        return close()
      }
      setRun({ id: item.id, status: "pending" })
      await result
    } catch {
      return setRun({ id: item.id, status: "failed" })
    }
    setRun({ id: item.id, status: "done" })
    timer.current = setTimeout(() => {
      setRun(undefined)
      close()
    }, DONE_FOR)
  }

  function onMenuKeyDown(event: React.KeyboardEvent) {
    const rows = Array.from(menu.current!.querySelectorAll<HTMLElement>("[role=menuitem]"))
    const at = rows.indexOf(document.activeElement as HTMLElement)
    // Holding the key down would confirm on its own.
    if (event.repeat && (event.key === "Enter" || event.key === " ")) return event.preventDefault()
    if (event.key === "Tab") return close()
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[event.key]
    if (to !== undefined) {
      event.preventDefault()
      rows.at(to % rows.length)?.focus()
      return
    }
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return
    const before = event.timeStamp - typed.current.at < TYPING_FOR ? typed.current.text : ""
    if (event.key === " " && !before) return
    event.preventDefault()
    const text = before + event.key.toLowerCase()
    typed.current = { text, at: event.timeStamp }
    // The same letter over and over goes through all that start with it.
    const same = [...text].every((letter) => letter === text[0])
    const wanted = same ? text[0]! : text
    const from = same ? at + 1 : Math.max(0, at)
    const names = items.filter((item) => item !== "separator").map((item) => item.label.toLowerCase())
    const found = rows.map((_, i) => (from + i) % rows.length).find((i) => names[i]!.startsWith(wanted))
    if (found !== undefined) rows[found]!.focus()
  }

  const running = items.find((item) => item !== "separator" && item.id === run?.id) as ActionMenuItem | undefined
  const said = run && { pending: pendingText, done: doneText, failed: errorText }[run.status]
  // Closed halfway, the button says how it is going.
  const outside = !open && run && run.status !== "done" ? run.status : undefined

  return (
    <>
      <button
        type="button"
        {...props}
        ref={trigger}
        popoverTarget={id}
        aria-haspopup="menu"
        aria-label={outside ? `${label}. ${running?.label}: ${said}` : label}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented || open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return
          event.preventDefault()
          // A click, and not showPopover(), so the menu knows what to hang from.
          event.currentTarget.click()
        }}
        className={cn(
          "inline-grid size-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-xl text-muted-foreground outline-none select-none pointer-coarse:size-11",
          "transition-[scale,color,background-color] duration-200 ease-out hover:bg-secondary hover:text-foreground active:scale-[0.94] motion-reduce:transition-none motion-reduce:active:scale-100",
          "focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          open && "bg-secondary text-foreground",
          outside === "failed" && "text-destructive hover:text-destructive",
          className,
        )}
      >
        {outside ? (
          <Glyph status={outside} />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={cn("size-5 transition-[rotate] duration-400 ease-spring motion-reduce:transition-none", open && "rotate-90")}>
            <path d="M5 10.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM12 10.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM19 10.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5z" />
          </svg>
        )}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-label={label}
        aria-busy={busy || undefined}
        onKeyDown={onMenuKeyDown}
        onToggle={(event) => {
          const opened = event.newState === "open"
          setOpen(opened)
          setArmed(undefined)
          if (!opened) return setRun((old) => (old?.status === "failed" ? undefined : old))
          typed.current.text = ""
          // By keyboard the first row is ready. By pointer none is lit until it is pointed at.
          const first = trigger.current!.matches(":focus-visible") && event.currentTarget.querySelector<HTMLElement>("[role=menuitem]")
          ;(first || event.currentTarget).focus()
        }}
        className={cn(
          // Hangs from the button. A browser that cannot do that puts it in the middle.
          "fixed inset-0 m-auto h-fit w-max max-w-[min(18rem,calc(100vw-1rem))] min-w-52 supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]",
          "max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-1 text-left text-sm font-normal whitespace-normal text-foreground shadow-xl shadow-black/5 outline-none transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none",
        )}
      >
        {items.map((item, i) => {
          if (item === "separator") return <div key={`separator ${i}`} role="separator" className="mx-2 my-1 h-px bg-border" />
          const status = run?.id === item.id ? run.status : undefined
          const asking = armed?.id === item.id
          const note = asking ? confirmText : status === "failed" ? errorText : undefined
          const off = item.disabled || (busy && !status)
          return (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-disabled={item.disabled || busy || undefined}
              onClick={(event) => void press(item, event.timeStamp)}
              onPointerEnter={(event) => event.pointerType === "mouse" && event.currentTarget.focus({ preventScroll: true })}
              // Going to another row takes the question back.
              onFocus={() => setArmed((old) => (old?.id === item.id ? old : undefined))}
              className={cn(
                "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left outline-none transition-[color,background-color,opacity] duration-150 focus:bg-accent pointer-coarse:min-h-11",
                item.destructive && "text-destructive focus:bg-destructive/10",
                asking && "bg-destructive/15 focus:bg-destructive/15",
                (item.disabled || busy) && "cursor-default",
                off && "opacity-45",
              )}
            >
              {item.icon && <span aria-hidden="true" className={cn("flex shrink-0 [&_svg]:size-4", !item.destructive && "text-muted-foreground")}>{item.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className="block font-medium wrap-anywhere">{item.label}</span>
                {/* It opens under the name and never makes the menu wider. */}
                <span className={cn("grid w-0 min-w-full transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", note ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
                  <span className={cn("overflow-hidden text-xs", !item.destructive && "text-muted-foreground")}>{note}</span>
                </span>
              </span>
              <span className="grid min-w-4 shrink-0 items-center justify-items-end">
                {item.shortcut && <kbd className={cn("col-start-1 row-start-1 font-sans text-xs text-muted-foreground transition-opacity duration-150", status && "opacity-0")}>{item.shortcut}</kbd>}
                {status && <span className={cn("col-start-1 row-start-1", status === "failed" && "text-destructive")}><Glyph key={status} status={status} /></span>}
              </span>
            </button>
          )
        })}
      </div>
      <span role="status" className="sr-only">{armed ? confirmText : said && `${running?.label}: ${said}`}</span>
    </>
  )
}
