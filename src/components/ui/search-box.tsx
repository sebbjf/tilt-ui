"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type SearchResult = {
  id: string
  label: string
  /** On the right, in grey. */
  hint?: string
  icon?: React.ReactNode
}

export type SearchBoxProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "onSelect" | "type" | "children"> & {
  label: string
  /** Finds the results. If it rejects it is tried once more before anything shows. The signal aborts when the text changes. */
  onSearch: (query: string, signal: AbortSignal) => SearchResult[] | Promise<SearchResult[]>
  /** Runs when a result is picked. */
  onSelect?: (result: SearchResult) => void
  /** Quiet time before it searches, in ms. */
  delay?: number
  loadingText?: string
  emptyText?: (query: string) => React.ReactNode
  errorText?: string
  retryText?: string
  clearText?: string
  /** Read out when the results change. */
  resultsText?: (count: number) => string
}

const MAX_HEIGHT = 288
const nothing = { key: "", query: "", items: [] as SearchResult[], failed: false }

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase()

/** The label with the typed part in bold. Accents do not matter. */
function Match({ label, query }: { label: string; query: string }) {
  const needle = fold(query)
  const start = needle ? fold(label).indexOf(needle) : -1
  if (start < 0) return label
  // Folding can change the length, so each character keeps its own folded form.
  const chars = Array.from(label.normalize("NFC"))
  let at = 0
  const inside = chars.map((char) => {
    const from = at
    at += fold(char).length
    return from >= start && from < start + needle.length
  })
  const first = inside.indexOf(true)
  const last = inside.lastIndexOf(true) + 1
  if (first < 0) return label
  return (
    <>
      {chars.slice(0, first).join("")}
      <mark className="bg-transparent font-semibold text-inherit">{chars.slice(first, last).join("")}</mark>
      {chars.slice(last).join("")}
    </>
  )
}

export function SearchBox({
  label,
  onSearch,
  onSelect,
  delay = 200,
  loadingText = "Searching…",
  emptyText = (query) => `Nothing for “${query}”. Try fewer letters or another word.`,
  errorText = "The search didn’t go through.",
  retryText = "Retry",
  clearText = "Clear",
  resultsText = (count) => `${count} ${count === 1 ? "result" : "results"}`,
  id: givenId,
  className,
  disabled,
  readOnly,
  onKeyDown,
  onClick,
  onCompositionEnd,
  ref,
  ...props
}: SearchBoxProps) {
  const uid = React.useId()
  const id = givenId ?? `${uid}input`
  const listId = `${uid}list`
  const [query, setQuery] = React.useState("")
  // What is searched. It waits while an input method is still putting a word together.
  const [search, setSearch] = React.useState("")
  const [open, setOpen] = React.useState(false)
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const [loaded, setLoaded] = React.useState(nothing)
  const [place, setPlace] = React.useState({ top: false, height: MAX_HEIGHT })
  const root = React.useRef<HTMLDivElement>(null)
  const box = React.useRef<HTMLDivElement>(null)
  const popup = React.useRef<HTMLDivElement>(null)
  const field = React.useRef<HTMLInputElement>(null)
  const latest = React.useRef(onSearch)

  React.useImperativeHandle(ref, () => field.current!, [])
  React.useLayoutEffect(() => {
    latest.current = onSearch
  })

  const requestKey = `${attempt}:${search}`
  const interactive = !disabled && !readOnly
  const expanded = open && interactive && search !== ""
  const pending = loaded.key !== requestKey

  React.useEffect(() => {
    if (!expanded || !pending) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const items = await quietRetry(() => latest.current(search, signal), signal)
        if (!signal.aborted) setLoaded({ key: requestKey, query: search, items, failed: false })
      } catch {
        if (!signal.aborted) setLoaded({ key: requestKey, query: search, items: [], failed: true })
      }
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [expanded, pending, search, requestKey, delay])

  const { items } = loaded
  const failed = !pending && loaded.failed
  // While the results are old nothing is highlighted, so Enter cannot pick one of them.
  const active = !expanded || pending || failed ? -1 : Math.max(items.findIndex((item) => item.id === activeId), items.length ? 0 : -1)
  const rowId = (index: number) => `${uid}row${index}`
  const activeRow = failed && expanded ? rowId(0) : active < 0 ? undefined : rowId(active)

  React.useEffect(() => {
    if (activeRow) document.getElementById(activeRow)?.scrollIntoView({ block: "nearest" })
  }, [activeRow, items])

  function measure() {
    if (!box.current || !popup.current) return
    const rect = box.current.getBoundingClientRect()
    const view = window.visualViewport
    const below = (view ? view.offsetTop + view.height : innerHeight) - rect.bottom - 8
    const above = rect.top - (view?.offsetTop ?? 0) - 8
    const top = below < Math.min(popup.current.scrollHeight, MAX_HEIGHT) && above > below
    const height = Math.max(96, Math.min(MAX_HEIGHT, top ? above : below))
    setPlace((prev) => (prev.top === top && prev.height === height ? prev : { top, height }))
  }

  React.useLayoutEffect(() => {
    if (expanded) measure()
  })

  React.useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    // The keyboard of a phone resizes only the visual viewport.
    const view = window.visualViewport
    document.addEventListener("pointerdown", outside, true)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    view?.addEventListener("resize", measure)
    return () => {
      document.removeEventListener("pointerdown", outside, true)
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
      view?.removeEventListener("resize", measure)
    }
  }, [expanded])

  function look(text: string) {
    const next = text.trim()
    // Old results only stay from one search to the next, not after an empty field.
    if (!search) setLoaded(nothing)
    setSearch(next)
    setActiveId(null)
    setOpen(true)
  }

  function pick(item: SearchResult) {
    setQuery(item.label)
    setSearch(item.label.trim())
    setOpen(false)
    onSelect?.(item)
  }

  function clear() {
    setQuery("")
    setSearch("")
    setOpen(false)
    field.current?.focus()
  }

  function retry() {
    setAttempt((n) => n + 1)
    field.current?.focus()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || !interactive) return
    // These keys belong to the input method. Safari sends the last one after it is done, as 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    const { key } = event
    if (key === "Escape") {
      if (!expanded && !query) return
      event.preventDefault()
      event.stopPropagation()
      if (expanded) setOpen(false)
      else clear()
    } else if (!expanded) {
      if ((key === "ArrowDown" || key === "ArrowUp") && search) {
        event.preventDefault()
        setOpen(true)
      }
    } else if (key === "Tab") {
      setOpen(false)
    } else if (key === "Enter") {
      event.preventDefault()
      if (failed) retry()
      else if (active >= 0) pick(items[active]!)
    } else {
      const to = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: items.length - 1 }[key]
      if (to === undefined) return
      // While it waits, Home and End still move through the text.
      if (active < 0 && (key === "Home" || key === "End")) return
      event.preventDefault()
      if (active >= 0) setActiveId(items[(to + items.length) % items.length]!.id)
    }
  }

  const row = "flex min-h-9 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-150 pointer-coarse:min-h-11"
  const empty = !pending && !failed && items.length === 0

  return (
    <div
      ref={root}
      data-slot="search-box"
      className={cn("flex w-full min-w-0 flex-col gap-1.5", className)}
      onBlur={(event) => {
        if (root.current?.contains(event.relatedTarget)) return
        // The whole window lost focus: leave everything as it is.
        if (event.target !== document.activeElement) setOpen(false)
      }}
    >
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <div
          ref={box}
          className={cn(
            "flex min-h-10 w-full items-center rounded-lg border border-input bg-card shadow-xs transition-[box-shadow,border-color] duration-200 ease-out motion-reduce:transition-none pointer-coarse:min-h-11",
            "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30",
            disabled && "opacity-50",
          )}
        >
          {/* The glass turns into a spinner, but only if the wait is long enough to notice. */}
          <span aria-hidden="true" className="pointer-events-none ml-3 grid size-4 shrink-0 text-muted-foreground">
            {[
              { path: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5", on: !(expanded && pending), spin: false },
              { path: "M21 12a9 9 0 1 1-6.2-8.56", on: expanded && pending, spin: true },
            ].map(({ path, on, spin }) => (
              <span
                key={path}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none",
                  expanded && pending && "delay-300",
                  !on && "scale-50 opacity-0",
                )}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className={cn("size-4", spin && on && "animate-spin motion-reduce:animate-none")}>
                  <path d={path} />
                </svg>
              </span>
            ))}
          </span>
          <input
            placeholder="Search…"
            enterKeyHint="search"
            {...props}
            ref={field}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={activeRow}
            disabled={disabled}
            readOnly={readOnly}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              if (!(event.nativeEvent as InputEvent).isComposing) look(event.target.value)
            }}
            onCompositionEnd={(event) => {
              onCompositionEnd?.(event)
              look(event.currentTarget.value)
            }}
            onClick={(event) => {
              onClick?.(event)
              setOpen(true)
            }}
            onKeyDown={handleKeyDown}
            className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm pointer-coarse:h-11"
          />
          {query && interactive && (
            <button
              type="button"
              aria-label={clearText}
              onClick={clear}
              className="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-[opacity,color,background-color] duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring starting:opacity-0 motion-reduce:transition-none pointer-coarse:mr-0 pointer-coarse:size-11"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" className="size-3.5">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>

        <div
          ref={popup}
          hidden={!expanded}
          tabIndex={-1}
          style={{ maxHeight: place.height }}
          // Keeps the focus in the field.
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            "absolute inset-x-0 z-50 overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-foreground shadow-xl shadow-black/5 outline-none transition-discrete transition-[opacity,translate,scale,display] duration-400 ease-[var(--ease-out),var(--ease-spring),var(--ease-spring),linear] starting:scale-[0.98] starting:opacity-0 motion-reduce:transition-none",
            !expanded && "pointer-events-none scale-[0.98] opacity-0",
            place.top ? "bottom-full mb-1.5 origin-bottom starting:translate-y-1" : "top-full mt-1.5 origin-top starting:-translate-y-1",
          )}
        >
          {pending && items.length === 0 && <p className="px-2.5 py-2 text-sm text-muted-foreground">{loadingText}</p>}
          {empty && <p className="px-2.5 py-2 text-sm text-pretty text-muted-foreground [overflow-wrap:anywhere]">{emptyText(loaded.query)}</p>}
          {failed && (
            <p role="alert" className="px-2.5 py-2 text-sm text-muted-foreground">
              {errorText}
            </p>
          )}
          {/* A new search dims the old results until its own are in, so the list does not jump. */}
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            aria-busy={pending || undefined}
            className={cn("transition-opacity duration-200 motion-reduce:transition-none", expanded && pending && "opacity-50 delay-150")}
          >
            {failed && (
              <li id={rowId(0)} role="option" aria-selected="true" onClick={retry} className={cn(row, "bg-accent font-medium")}>
                {retryText}
              </li>
            )}
            {items.map((item, index) => (
              <li
                key={item.id}
                id={rowId(index)}
                role="option"
                aria-selected={index === active}
                onPointerMove={() => {
                  if (!pending) setActiveId(item.id)
                }}
                onClick={() => pick(item)}
                className={cn(row, index === active && "bg-accent")}
              >
                {item.icon && (
                  <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center text-muted-foreground [&>svg]:size-4">
                    {item.icon}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">
                  <Match label={item.label} query={loaded.query} />
                </span>
                {item.hint && <span className="max-w-[50%] truncate text-xs text-muted-foreground">{item.hint}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <span role="status" className="sr-only">
        {!expanded || failed ? "" : pending ? (items.length ? "" : loadingText) : empty ? emptyText(loaded.query) : resultsText(items.length)}
      </span>
    </div>
  )
}
