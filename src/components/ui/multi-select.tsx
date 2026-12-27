"use client"

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react"

import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type MultiSelectOption = {
  value: string
  label: string
  hint?: string
  disabled?: boolean
}

export type MultiSelectMessages = {
  empty: string
  loading: string
  loadError: string
  retry: string
  create: (label: string) => string
  creating: (label: string) => string
  createError: (label: string) => string
  maxReached: (max: number) => string
  remove: (label: string) => string
  selection: (labels: string[]) => string
  added: (label: string, count: number) => string
  removed: (label: string, count: number) => string
  chipFocused: (label: string) => string
  results: (count: number) => string
  options: string
}

const defaultMessages: MultiSelectMessages = {
  empty: "No results",
  loading: "Loading…",
  loadError: "Couldn’t load options.",
  retry: "Retry",
  create: (label) => `Create “${label}”`,
  creating: (label) => `Creating “${label}”…`,
  createError: (label) => `Couldn’t create “${label}”.`,
  maxReached: (max) => `Maximum of ${max} selected`,
  remove: (label) => `Remove ${label}`,
  selection: (labels) => `Selected: ${labels.join(", ")}`,
  added: (label, count) => `${label} added. ${count} selected.`,
  removed: (label, count) => `${label} removed. ${count} selected.`,
  chipFocused: (label) => `${label}. Press Backspace or Delete to remove.`,
  results: (count) => `${count} ${count === 1 ? "result" : "results"} available`,
  options: "Options",
}

export type MultiSelectProps = Omit<
  ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "children" | "max" | "type"
> & {
  options?: MultiSelectOption[]
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
  label?: ReactNode
  /** Return the new option. Returning nothing uses the typed label as its value. */
  onCreate?: (
    label: string
  ) => MultiSelectOption | void | Promise<MultiSelectOption | void>
  /** When set, results come from here and are not filtered locally. */
  loadOptions?: (
    query: string,
    signal: AbortSignal
  ) => Promise<MultiSelectOption[]>
  max?: number
  messages?: Partial<MultiSelectMessages>
}

type Row =
  | { kind: "option"; key: string; option: MultiSelectOption; disabled: boolean }
  | { kind: "create"; key: string; disabled: boolean }
  | { kind: "retry"; key: string; disabled: boolean }

const DEBOUNCE = 200
const MAX_HEIGHT = 256

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase()

/** The label with the typed part in bold, matched the way the filter does. */
function Match({ label, needle }: { label: string; needle: string }) {
  // Folding can change the length, so each character keeps its own folded form.
  const chars = Array.from(label.normalize("NFC"))
  const start = needle ? fold(label).indexOf(needle) : -1
  if (start < 0) return label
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
      <span className="font-semibold">{chars.slice(first, last).join("")}</span>
      {chars.slice(last).join("")}
    </>
  )
}

export function MultiSelect({
  options = [],
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select…",
  label,
  onCreate,
  loadOptions,
  max,
  messages,
  name,
  form,
  required,
  disabled,
  readOnly,
  className,
  id,
  ref,
  onKeyDown,
  onClick,
  onBlur,
  "aria-describedby": describedBy,
  ...props
}: MultiSelectProps) {
  const text = { ...defaultMessages, ...messages }
  const uid = useId()
  const inputId = id ?? `${uid}input`
  const labelId = `${uid}label`
  const listId = `${uid}list`
  const selectionId = `${uid}selection`
  const errorId = `${uid}error`

  const [internal, setInternal] = useState(defaultValue ?? [])
  const selected = value ?? internal
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [chip, setChip] = useState<string | null>(null)
  const [known, setKnown] = useState(() => new Map<string, MultiSelectOption>())
  const [created, setCreated] = useState<MultiSelectOption[]>([])
  const [creating, setCreating] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{
    key: string
    items: MultiSelectOption[]
    failed: boolean
  }>({ key: "", items: [], failed: false })
  const [place, setPlace] = useState({ top: false, height: MAX_HEIGHT })

  const rootRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const countRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const selectedRef = useRef(selected)
  const loaderRef = useRef(loadOptions)
  const creatingRef = useRef(false)
  const mounted = useRef(true)

  useImperativeHandle(ref, () => inputRef.current!, [])

  useLayoutEffect(() => {
    selectedRef.current = selected
    loaderRef.current = loadOptions
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const isAsync = loadOptions !== undefined
  const search = query.trim()
  const requestKey = `${attempt}:${search}`
  const interactive = !disabled && !readOnly
  const expanded = open && interactive

  useEffect(() => {
    if (!expanded || !isAsync) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const items = await quietRetry(() => loaderRef.current!(search, signal), signal)
        if (signal.aborted) return
        setLoaded({ key: requestKey, items, failed: false })
        setKnown((prev) => {
          const next = new Map(prev)
          for (const item of items) next.set(item.value, item)
          return next
        })
      } catch {
        if (signal.aborted) return
        setLoaded({ key: requestKey, items: [], failed: true })
      }
    }, DEBOUNCE)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [expanded, isAsync, search, requestKey])

  const loading = isAsync && loaded.key !== requestKey
  const loadFailed = isAsync && !loading && loaded.failed

  const local = [
    ...options,
    ...created.filter((c) => !options.some((o) => o.value === c.value)),
  ]
  const find = (v: string): MultiSelectOption =>
    local.find((o) => o.value === v) ??
    known.get(v) ?? { value: v, label: v }

  const needle = fold(search)
  const items = isAsync
    ? loaded.items
    : local.filter(
        (o) => fold(o.label).includes(needle) || fold(o.hint ?? "").includes(needle)
      )
  const full = max !== undefined && selected.length >= max

  const rows: Row[] = items.map((option) => ({
    kind: "option",
    key: `o:${option.value}`,
    option,
    disabled: !!option.disabled || (full && !selected.includes(option.value)),
  }))
  const exists = [...items, ...local, ...selected.map(find)].some(
    (o) => fold(o.label) === needle
  )
  if (onCreate && search && !exists && !full && !loading && !loadFailed) {
    rows.push({ kind: "create", key: "create", disabled: creating !== null })
  }
  if (loadFailed) rows.push({ kind: "retry", key: "retry", disabled: false })

  const enabled = rows.filter((r) => !r.disabled || r.kind === "create")
  // While results are stale nothing is highlighted, so Enter cannot pick an old one.
  const active = !expanded || loading
    ? undefined
    : (enabled.find((r) => r.key === activeKey) ??
      (search ? enabled[0] : undefined))
  const domId = (key: string) => `${uid}${key}`
  const activeId = active ? domId(active.key) : undefined

  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" })
    }
  }, [activeId])

  const measure = () => {
    const box = boxRef.current
    const popup = popupRef.current
    if (!box || !popup) return
    const rect = box.getBoundingClientRect()
    const viewport = window.visualViewport
    const bottom = viewport
      ? viewport.offsetTop + viewport.height
      : window.innerHeight
    const below = bottom - rect.bottom - 8
    const above = rect.top - (viewport?.offsetTop ?? 0) - 8
    const wanted = Math.min(popup.scrollHeight, MAX_HEIGHT)
    const top = below < wanted && above > below
    const height = Math.max(96, Math.min(MAX_HEIGHT, top ? above : below))
    setPlace((prev) =>
      prev.top === top && prev.height === height ? prev : { top, height }
    )
  }

  useLayoutEffect(() => {
    if (expanded) measure()
  })

  const close = () => {
    setOpen(false)
    setActiveKey(null)
    setLoaded((prev) => (prev.key ? { ...prev, key: "" } : prev))
  }

  useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        close()
        setChip(null)
      }
    }
    document.addEventListener("pointerdown", outside, true)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    return () => {
      document.removeEventListener("pointerdown", outside, true)
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
    }
  }, [expanded])

  // An uncontrolled field goes back to its default when its form is reset.
  const resetRef = useRef(() => {})
  useLayoutEffect(() => {
    resetRef.current = () => {
      if (value === undefined) setInternal(defaultValue ?? [])
      setQuery("")
      setChip(null)
    }
  })
  useEffect(() => {
    const owner = inputRef.current?.form
    if (!owner) return
    const reset = () => resetRef.current()
    owner.addEventListener("reset", reset)
    return () => owner.removeEventListener("reset", reset)
  }, [form])

  const commit = (next: string[]) => {
    selectedRef.current = next
    if (value === undefined) setInternal(next)
    onValueChange?.(next)
  }

  const add = (option: MultiSelectOption) => {
    const current = selectedRef.current
    if (current.includes(option.value)) return
    if (max !== undefined && current.length >= max) return
    setKnown((prev) => new Map(prev).set(option.value, option))
    commit([...current, option.value])
    setAnnouncement(text.added(option.label, current.length + 1))
  }

  const remove = (v: string) => {
    const current = selectedRef.current
    if (!current.includes(v)) return
    commit(current.filter((item) => item !== v))
    setChip(null)
    setAnnouncement(text.removed(find(v).label, current.length - 1))
  }

  const create = async () => {
    if (!onCreate || creatingRef.current) return
    const typed = search
    creatingRef.current = true
    setCreating(typed)
    setCreateError(null)
    try {
      const option = (await onCreate(typed)) ?? { value: typed, label: typed }
      if (!mounted.current) return
      setCreated((prev) => [...prev, option])
      add(option)
      setQuery((q) => (q.trim() === typed ? "" : q))
      setActiveKey(`o:${option.value}`)
    } catch {
      if (!mounted.current) return
      setCreateError(typed)
      setQuery((q) => q || typed)
    } finally {
      creatingRef.current = false
      if (mounted.current) setCreating(null)
    }
  }

  const activate = (row: Row) => {
    if (row.kind === "retry") {
      setAttempt((n) => n + 1)
      return
    }
    if (row.disabled) {
      // Says why nothing happened, where the limit is shown.
      if (full && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        countRef.current?.animate({ translate: ["0", "-4px", "3px", "-2px", "0"] }, { duration: 280, easing: "ease-out" })
      }
      return
    }
    if (row.kind === "create") {
      void create()
      return
    }
    setActiveKey(row.key)
    if (selectedRef.current.includes(row.option.value)) {
      remove(row.option.value)
    } else {
      add(row.option)
      setQuery("")
    }
  }

  const removable = selected.filter((v) => !find(v).disabled)
  const highlight = (v: string | null) => {
    setChip(v)
    if (v !== null) setAnnouncement(text.chipFocused(find(v).label))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || !interactive) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return

    const { key } = event
    const atStart =
      event.currentTarget.selectionStart === 0 &&
      event.currentTarget.selectionEnd === 0
    const chipIndex = chip === null ? -1 : removable.indexOf(chip)

    if (key === "ArrowLeft" && atStart && removable.length) {
      event.preventDefault()
      const at = chipIndex < 0 ? removable.length : chipIndex
      highlight(removable[Math.max(0, at - 1)]!)
      return
    }
    if (key === "ArrowRight" && chipIndex >= 0) {
      event.preventDefault()
      highlight(removable[chipIndex + 1] ?? null)
      return
    }
    if (key === "Backspace" && query === "") {
      event.preventDefault()
      // A held key must not eat through the chips.
      if (event.repeat) return
      if (chipIndex >= 0) remove(chip!)
      else highlight(removable.at(-1) ?? null)
      return
    }
    if (key === "Delete" && chipIndex >= 0) {
      event.preventDefault()
      remove(chip!)
      return
    }
    if (key === "Shift") return
    setChip(null)

    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault()
      const down = key === "ArrowDown"
      if (!expanded) {
        setOpen(true)
        if (!event.altKey) {
          setActiveKey((down ? enabled[0] : enabled.at(-1))?.key ?? null)
        }
        return
      }
      if (!enabled.length) return
      const from = active ? enabled.indexOf(active) : down ? -1 : 0
      const to = (from + (down ? 1 : -1) + enabled.length) % enabled.length
      setActiveKey(enabled[to]!.key)
    } else if ((key === "Home" || key === "End") && expanded && enabled.length) {
      event.preventDefault()
      setActiveKey((key === "Home" ? enabled[0] : enabled.at(-1))!.key)
    } else if (key === "Enter" && expanded) {
      event.preventDefault()
      if (active) activate(active)
    } else if (key === "Escape") {
      if (expanded) {
        event.preventDefault()
        event.stopPropagation()
        close()
      } else if (query) {
        event.preventDefault()
        event.stopPropagation()
        setQuery("")
      }
    } else if (key === "Tab") {
      close()
    }
  }

  const status = !expanded
    ? ""
    : loading
      ? text.loading
      : loadFailed
        ? ""
        : rows.length === 0
          ? text.empty
          : text.results(items.length)

  return (
    <div
      ref={rootRef}
      data-slot="multi-select"
      className={cn("flex w-full min-w-0 flex-col gap-1.5", className)}
      onBlur={(event) => {
        if (rootRef.current?.contains(event.relatedTarget)) return
        // The whole window lost focus: leave everything as it is.
        if (event.target === document.activeElement) return
        close()
        setChip(null)
        setQuery("")
      }}
    >
      {label !== undefined && (
        <label
          id={labelId}
          htmlFor={inputId}
          className="text-sm font-medium text-foreground"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <div
          ref={boxRef}
          className={cn(
            "flex min-h-10 w-full cursor-text flex-wrap items-center gap-1 rounded-lg border border-input bg-card shadow-xs p-1.5 transition-[box-shadow,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 pointer-coarse:min-h-11",
            disabled && "cursor-not-allowed opacity-50"
          )}
          onPointerDown={(event) => {
            if (event.target === inputRef.current) return
            event.preventDefault()
            if ((event.target as Element).closest("button")) return
            inputRef.current?.focus()
          }}
          onClick={(event) => {
            if (!interactive || (event.target as Element).closest("button")) return
            inputRef.current?.focus()
            setOpen(true)
          }}
        >
          {selected.map((v) => {
            const option = find(v)
            return (
              <span
                key={v}
                data-highlighted={chip === v || undefined}
                className={cn(
                  "inline-flex h-7 max-w-full items-center gap-0.5 rounded-md bg-secondary pl-2 text-sm font-medium text-foreground transition-[opacity,scale] duration-400 ease-[var(--ease-out),var(--ease-spring)] starting:scale-75 starting:opacity-0 motion-reduce:transition-none pointer-coarse:h-11",
                  chip === v && "ring-2 ring-ring",
                  (option.disabled || !interactive) && "pr-2"
                )}
              >
                <span className="truncate">{option.label}</span>
                {!option.disabled && interactive && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={text.remove(option.label)}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground pointer-coarse:size-11"
                    onClick={() => {
                      remove(v)
                      inputRef.current?.focus()
                    }}
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3">
                      <path
                        d="M4 4l8 8M12 4l-8 8"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
              </span>
            )
          })}
          <input
            {...props}
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-describedby={
              [
                describedBy,
                selected.length ? selectionId : "",
                createError !== null ? errorId : "",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            aria-required={required || undefined}
            required={required && selected.length === 0}
            disabled={disabled}
            readOnly={readOnly}
            form={form}
            value={query}
            placeholder={selected.length ? "" : placeholder}
            className="h-6 min-w-16 flex-1 bg-transparent px-1 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm pointer-coarse:h-11"
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveKey(null)
              setChip(null)
              setCreateError(null)
              setOpen(true)
            }}
            onClick={(event) => {
              onClick?.(event)
              setChip(null)
            }}
            onBlur={onBlur}
            onKeyDown={handleKeyDown}
          />
          {max !== undefined && (
            <span ref={countRef} aria-hidden="true" className={cn("px-1.5 text-xs text-muted-foreground tabular-nums", full && "font-medium text-foreground")}>
              {selected.length}/{max}
            </span>
          )}
        </div>

        <div
          ref={popupRef}
          hidden={!expanded}
          tabIndex={-1}
          data-side={place.top ? "top" : "bottom"}
          style={{ maxHeight: place.height }}
          className={cn(
            "absolute inset-x-0 z-50 overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-foreground shadow-xl shadow-black/5 transition-discrete transition-[opacity,translate,scale,display] duration-400 ease-[var(--ease-out),var(--ease-spring),var(--ease-spring),linear] starting:scale-[0.98] starting:opacity-0 motion-reduce:transition-none",
            !expanded && "scale-[0.98] opacity-0",
            place.top
              ? "bottom-full mb-1.5 origin-bottom starting:translate-y-1"
              : "top-full mt-1.5 origin-top starting:-translate-y-1"
          )}
          onPointerDown={(event) => event.preventDefault()}
        >
          {/* Later searches dim the old results instead, so the list does not jump. */}
          {loading && rows.length === 0 && (
            <div className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground">
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                className="size-3.5 animate-spin motion-reduce:animate-none"
              >
                <path
                  d="M8 2a6 6 0 1 1-6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              {text.loading}
            </div>
          )}
          {loadFailed && (
            <div
              role="alert"
              className="rounded-lg bg-destructive/10 px-2 py-1.5 text-sm font-medium text-destructive"
            >
              {text.loadError}
            </div>
          )}
          {!loading && !loadFailed && rows.length === 0 && (
            <div className="px-2 py-1.5 text-sm text-muted-foreground">
              {text.empty}
            </div>
          )}
          {full && (
            <div className="px-2 py-1.5 text-xs text-muted-foreground">
              {text.maxReached(max)}
            </div>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-busy={loading || undefined}
            className={cn("transition-opacity duration-200 motion-reduce:transition-none", loading && "opacity-50 delay-150")}
            aria-labelledby={label !== undefined ? labelId : undefined}
            aria-label={
              label !== undefined
                ? undefined
                : (props["aria-label"] ?? text.options)
            }
          >
            {rows.map((row) => {
              const checked =
                row.kind === "option" && selected.includes(row.option.value)
              return (
                <li
                  key={row.key}
                  id={domId(row.key)}
                  role="option"
                  aria-selected={checked}
                  aria-disabled={row.disabled || undefined}
                  className={cn(
                    "flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors duration-150 pointer-coarse:min-h-11",
                    active?.key === row.key && "bg-accent",
                    row.disabled && "cursor-not-allowed opacity-50"
                  )}
                  onPointerMove={() => {
                    if (!row.disabled && !loading) setActiveKey(row.key)
                  }}
                  onClick={() => {
                    activate(row)
                    inputRef.current?.focus()
                  }}
                >
                  {row.kind === "option" && <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[1.125rem] shrink-0 place-items-center rounded-[5px] border border-input transition-colors duration-150",
                      checked ? "border-primary bg-primary text-primary-foreground" : "bg-background"
                    )}
                  >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    className={cn(
                      "size-3 transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      checked ? "opacity-100" : "scale-50 opacity-0"
                    )}
                  >
                    <path
                      d="M3 8.5l3.2 3L13 4.5"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  </span>}
                  {row.kind === "option" ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        <Match label={row.option.label} needle={needle} />
                      </span>
                      {row.option.hint && (
                        <span className="max-w-[50%] truncate text-xs text-muted-foreground">
                          {row.option.hint}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="min-w-0 flex-1 truncate">
                      {row.kind === "retry"
                        ? text.retry
                        : creating !== null
                          ? text.creating(creating)
                          : text.create(search)}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {createError !== null && (
        <p
          id={errorId}
          role="alert"
          className="text-sm font-medium text-destructive"
        >
          {text.createError(createError)}
        </p>
      )}

      {name &&
        selected.map((v) => (
          <input
            key={v}
            type="hidden"
            name={name}
            value={v}
            form={form}
            disabled={disabled}
          />
        ))}
      <span id={selectionId} className="sr-only">
        {selected.length ? text.selection(selected.map((v) => find(v).label)) : ""}
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </div>
  )
}
