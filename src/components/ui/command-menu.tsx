"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type Command = {
  id: string
  label: string
  /** On the right, in grey, such as where it is. */
  hint?: string
  icon?: React.ReactNode
  /** Other words that find it. */
  keywords?: string
} & (
  /** Goes to a page. */
  | { href: string; run?: undefined }
  /** Does something. If it returns a promise the row shows how it goes, and offers to try again if it rejects. */
  | { run: () => unknown; href?: undefined }
)

export type CommandGroup = { label: string; commands: Command[] }

export type CommandMenuProps = React.ComponentProps<"button"> & {
  groups: CommandGroup[]
  /** Runs when a link is followed here, not in a new tab. A router calls `event.preventDefault()` and goes there itself. */
  onNavigate?: (command: Command, event: React.MouseEvent<HTMLElement>) => void
  /** Names the button, the panel and the field. */
  label?: string
  placeholder?: string
  emptyText?: (query: string) => React.ReactNode
  pendingText?: string
  doneText?: string
  /** On the row that failed. Pressing it again is the way to try again. */
  retryText?: string
  /** On the button, when something failed after the panel was closed. */
  errorText?: (label: string) => string
  closeText?: string
}

/** Time to see that it is done, before the panel closes by itself. */
const CLOSE_AFTER = 800

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

const never = () => () => {}
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}

const glass = "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5"
const spinner = "M21 12a9 9 0 1 1-6.2-8.56"
const marks = { pending: spinner, done: "M20 6 9 17l-5-5", failed: "M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5" }

/** Every page and action, a few letters away. Ctrl K or ⌘ K opens it from anywhere. */
export function CommandMenu({
  groups,
  onNavigate,
  label = "Search or jump to…",
  placeholder = "What do you need?",
  emptyText = (query) => `Nothing for “${query}”. Try another word.`,
  pendingText = "Working…",
  doneText = "Done",
  retryText = "Try again",
  errorText = (name) => `“${name}” didn’t work`,
  closeText = "Close",
  className,
  children,
  onClick,
  ref,
  ...props
}: CommandMenuProps) {
  const id = React.useId()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [activeId, setActiveId] = React.useState<string>()
  const [states, setStates] = React.useState<Record<string, keyof typeof marks | undefined>>({})
  const mac = React.useSyncExternalStore(never, isMac, () => false)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const dialog = React.useRef<HTMLDialogElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  // Counts what the person does, to know if they went on to something else.
  const moves = React.useRef(0)

  React.useImperativeHandle(ref, () => trigger.current!, [])

  const all = groups.flatMap((group) => group.commands)
  const words = fold(query).split(/\s+/).filter(Boolean)
  // Every word has to be somewhere, in any order.
  const found = groups
    .map((group) => ({
      ...group,
      commands: group.commands.filter((command) => {
        const text = fold(`${command.label} ${command.keywords ?? ""}`)
        return words.every((word) => text.includes(word))
      }),
    }))
    .filter((group) => group.commands.length)
  const rows = found.flatMap((group) => group.commands)
  const active = rows.find((command) => command.id === activeId) ?? rows[0]
  const rowId = (command: Command) => `${id}-${command.id}`

  const failed = all.find((command) => states[command.id] === "failed")
  const busy = all.some((command) => states[command.id] === "pending")

  const drop = (gone: keyof typeof marks) => setStates((old) => Object.fromEntries(Object.entries(old).filter(([, state]) => state !== gone)))

  function show() {
    const node = dialog.current!
    if (node.open) return
    setQuery("")
    // What went wrong while it was closed is what they came for.
    setActiveId(failed?.id)
    drop("done")
    node.showModal()
    setOpen(true)
  }

  const onShortcut = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return
    const mine = dialog.current!.open
    // Another dialog is asking something first.
    if (!mine && document.querySelector("dialog:modal")) return
    event.preventDefault()
    if (event.repeat) return
    if (mine) dialog.current!.close()
    else show()
  })
  React.useEffect(() => {
    const listen = (event: KeyboardEvent) => onShortcut(event)
    document.addEventListener("keydown", listen)
    return () => {
      document.removeEventListener("keydown", listen)
      clearTimeout(timer.current)
    }
  }, [])

  // One highlight that moves from row to row.
  React.useLayoutEffect(() => {
    const row = open && active ? document.getElementById(rowId(active)) : null
    bar.current!.style.opacity = row ? "1" : "0"
    if (!row) return
    bar.current!.style.translate = `0 ${row.offsetTop}px`
    bar.current!.style.height = `${row.offsetHeight}px`
  })

  function type(next: string) {
    setQuery(next)
    setActiveId(undefined)
    list.current!.scrollTop = 0
  }

  async function press(command: Command, event: React.MouseEvent<HTMLElement>) {
    if (command.href !== undefined) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      onNavigate?.(command, event)
      dialog.current!.close()
      return
    }
    if (states[command.id] === "pending") return
    setActiveId(command.id)
    const set = (state: keyof typeof marks) => setStates((old) => ({ ...old, [command.id]: state }))
    const then = moves.current
    try {
      const result = command.run()
      if (!(result instanceof Promise)) {
        dialog.current!.close()
        return
      }
      set("pending")
      await result
      set("done")
      if (moves.current === then) timer.current = setTimeout(() => dialog.current?.close(), CLOSE_AFTER)
    } catch {
      set("failed")
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // These keys belong to the input method. Safari sends the last one after it is done, as 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229 || !active) return
    if (event.key === "Enter") {
      event.preventDefault()
      // A real click, so a link is followed like any other.
      document.getElementById(rowId(active))!.click()
      return
    }
    const at = rows.indexOf(active)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = rows.at(to % rows.length)!
    setActiveId(next.id)
    document.getElementById(rowId(next))!.scrollIntoView({ block: "nearest" })
  }

  // Someone who goes on does not want it closed under their hands.
  function stay() {
    moves.current++
    clearTimeout(timer.current)
  }
  const state = active && states[active.id]
  const said = { pending: pendingText, done: doneText, failed: retryText }

  return (
    <>
      <button
        type="button"
        {...props}
        ref={trigger}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) show()
        }}
        className={cn(
          "flex h-10 w-full min-w-0 cursor-pointer touch-manipulation items-center gap-2.5 rounded-full bg-card pr-2 pl-3.5 text-left text-sm text-muted-foreground shadow-sm ring-1 ring-border outline-none select-none pointer-coarse:h-11",
          "transition-[color,scale] duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
          className,
        )}
      >
        {children ?? (
          <>
            {!open && busy ? <Icon path={spinner} className="animate-spin motion-reduce:animate-none" /> : <Icon path={!open && failed ? marks.failed : glass} />}
            <span className={cn("min-w-0 flex-1 truncate", !open && failed && "font-medium text-foreground")}>{!open && failed ? errorText(failed.label) : label}</span>
            <kbd aria-hidden="true" className="shrink-0 rounded-full bg-secondary px-2 py-1 font-sans text-xs leading-none font-medium pointer-coarse:hidden">{mac ? "⌘ K" : "Ctrl K"}</kbd>
          </>
        )}
      </button>

      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(event) => event.target === event.currentTarget && dialog.current!.close()}
        onPointerDownCapture={stay}
        onKeyDownCapture={stay}
        onClose={() => {
          stay()
          setOpen(false)
          // They have seen it. One that fails later is said on the button.
          drop("failed")
          // Safari does not focus a clicked button, so it cannot give the focus back.
          trigger.current?.focus({ preventScroll: true })
        }}
        className={cn(
          // Held by its top, so the field stays put while the list under it gets shorter.
          "mx-auto mt-[max(1rem,12dvh)] mb-auto w-[min(36rem,calc(100%-1.5rem))] max-w-none overflow-hidden overscroll-contain rounded-3xl border border-border bg-popover p-0 text-left text-sm text-foreground shadow-2xl shadow-black/10 outline-none",
          "scale-97 opacity-0 transition-[scale,opacity,overlay,display] transition-discrete duration-200 ease-out open:scale-100 open:opacity-100 starting:open:scale-97 starting:open:opacity-0 motion-reduce:transition-none",
          "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-200 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0",
        )}
      >
        <div className="flex h-14 items-center gap-3 border-b border-border pr-2.5 pl-5">
          <Icon path={glass} className="text-muted-foreground" />
          <input
            type="text"
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={rows.length > 0}
            aria-controls={`${id}list`}
            aria-activedescendant={active && rowId(active)}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder={placeholder}
            value={query}
            onChange={(event) => type(event.target.value)}
            onKeyDown={onKeyDown}
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <button type="button" aria-label={closeText} onClick={() => dialog.current!.close()} className="grid h-8 shrink-0 cursor-pointer place-items-center rounded-lg px-2 text-xs font-medium text-muted-foreground outline-none transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11">
            Esc
          </button>
        </div>

        <div ref={list} className="relative isolate max-h-[min(22rem,55dvh)] scroll-py-2 overflow-y-auto overscroll-contain p-2">
          <div ref={bar} aria-hidden="true" className="absolute inset-x-2 top-0 -z-10 rounded-xl bg-accent transition-[translate,height] duration-150 ease-out motion-reduce:transition-none" />
          <div id={`${id}list`} role="listbox" aria-label={label} onMouseDown={(event) => event.preventDefault()}>
            {found.map((group, at) => (
              <div key={group.label} role="group" aria-labelledby={`${id}${at}`} className={cn(at > 0 && "mt-2")}>
                <p id={`${id}${at}`} role="presentation" className="truncate px-3 pt-2 pb-1.5 text-xs font-medium text-muted-foreground">{group.label}</p>
                {group.commands.map((command, place) => {
                  const own = states[command.id]
                  const Row = command.href === undefined ? "div" : "a"
                  return (
                    <Row
                      key={command.id}
                      id={rowId(command)}
                      role="option"
                      aria-selected={command === active}
                      aria-busy={own === "pending" || undefined}
                      href={command.href}
                      tabIndex={-1}
                      // Moving, not entering: rows that scroll under a still pointer are not picked.
                      onPointerMove={() => command !== active && setActiveId(command.id)}
                      onClick={(event: React.MouseEvent<HTMLElement>) => void press(command, event)}
                      className={cn("flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-foreground outline-none select-none pointer-coarse:min-h-11", place === 0 && "scroll-mt-10")}
                    >
                      {command.icon && <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center transition-colors duration-150 [&>svg]:size-4", command !== active && "text-muted-foreground")}>{command.icon}</span>}
                      <span className="min-w-0 flex-1 truncate font-medium">{command.label}</span>
                      {own ? (
                        <span key={own} className={cn("flex shrink-0 items-center gap-1.5 text-xs font-medium transition-opacity duration-200 starting:opacity-0 motion-reduce:transition-none", own === "pending" && "text-muted-foreground", own === "failed" && "text-destructive")}>
                          {said[own]}
                          <Icon path={marks[own]} className={cn("size-3.5", own === "pending" && "animate-spin motion-reduce:animate-none")} />
                        </span>
                      ) : (
                        command.hint && <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{command.hint}</span>
                      )}
                    </Row>
                  )
                })}
              </div>
            ))}
          </div>
          {rows.length === 0 && <p className="px-3 py-8 text-center text-pretty wrap-anywhere text-muted-foreground">{emptyText(query.trim())}</p>}
        </div>
        <span role="status" className="sr-only">{state ? `${active.label}: ${said[state]}` : rows.length === 0 ? emptyText(query.trim()) : ""}</span>
      </dialog>
      <span role="status" className="sr-only">{!open && failed ? errorText(failed.label) : ""}</span>
    </>
  )
}
