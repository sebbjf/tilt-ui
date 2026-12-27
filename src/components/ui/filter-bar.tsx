"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

export type FilterOption = { value: string; label: string }

export type FilterField = {
  id: string
  label: string
  icon?: React.ReactNode
  /** The values to pick from, or a function that gets them. It runs once, when they are first needed. */
  options: FilterOption[] | ((signal: AbortSignal) => Promise<FilterOption[]>)
  /** Lets more than one value be picked. */
  multiple?: boolean
}

/** Plain, so it can go in a URL or to a server as it is. Each field is there once, and never without values. */
export type Filter = { field: string; values: string[] }

export type FilterBarProps = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children"> & {
  /** Names the group for screen readers. */
  label: string
  fields: FilterField[]
  /** The filters, if you keep them yourself. */
  value?: Filter[]
  /** The ones at the start, if you do not. */
  defaultValue?: Filter[]
  /** Called once the values are picked, not on every tick. */
  onChange?: (filters: Filter[]) => void
  addText?: string
  clearText?: string
  undoText?: string
  doneText?: string
  backText?: string
  removeText?: (field: string) => string
  /** Next to the undo, after clearing. */
  clearedText?: (count: number) => string
  /** The field that narrows a list of more than 7 values. */
  searchText?: string
  emptyText?: string
  errorText?: string
  retryText?: string
}

type Options = FilterOption[] | "failed" | undefined

const LONG = 7
const row = "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left outline-none transition-colors select-none hover:bg-accent focus-visible:bg-accent has-focus-visible:bg-accent pointer-coarse:min-h-11"

function Glyph({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}

const without = (filters: Filter[], field: string) => filters.filter((filter) => filter.field !== field)

/** Filters as pills. Pick a field, then its values, and press a pill to change your mind. */
export function FilterBar({
  label,
  fields,
  value,
  defaultValue = [],
  onChange,
  addText = "Filter",
  clearText = "Clear all",
  undoText = "Undo",
  doneText = "Done",
  backText = "Back to the fields",
  removeText = (field) => `Remove ${field}`,
  clearedText = (count) => `${count} cleared`,
  searchText = "Search",
  emptyText = "Nothing found",
  errorText = "Couldn’t load them.",
  retryText = "Try again",
  className,
  ...props
}: FilterBarProps) {
  const id = React.useId()
  const [own, setOwn] = React.useState(defaultValue)
  const [cleared, setCleared] = React.useState<Filter[]>()
  const [loaded, setLoaded] = React.useState<Record<string, Options>>({})
  // On its way, or already here.
  const requests = React.useRef(new Map<string, AbortController>())
  const add = React.useRef<HTMLButtonElement>(null)
  const filters = value ?? own

  React.useEffect(() => {
    const all = requests.current
    return () => {
      all.forEach((controller) => controller.abort())
      all.clear()
    }
  }, [])

  function ensure(field: string) {
    const get = fields.find((one) => one.id === field)?.options
    if (typeof get !== "function" || requests.current.has(field)) return
    const controller = new AbortController()
    requests.current.set(field, controller)
    const put = (options: Options) => setLoaded((old) => ({ ...old, [field]: options }))
    put(undefined)
    quietRetry(() => get(controller.signal), controller.signal).then(
      (options) => controller.signal.aborted || put(options),
      () => {
        if (controller.signal.aborted) return
        requests.current.delete(field)
        put("failed")
      },
    )
  }

  // A pill needs the names of its values, also when it was there from the start.
  const named = filters.map((filter) => filter.field).join("\n")
  const ensureNamed = React.useEffectEvent(() => filters.forEach((filter) => ensure(filter.field)))
  React.useEffect(() => ensureNamed(), [named])

  const optionsOf = (field: FilterField): Options => (typeof field.options === "function" ? loaded[field.id] : field.options)

  function change(next: Filter[]) {
    if (value === undefined) setOwn(next)
    setCleared(undefined)
    onChange?.(next)
  }

  function commit(field: string, values: string[]) {
    const old = filters.find((filter) => filter.field === field)
    if (values.length === (old?.values.length ?? 0) && values.every((one) => old?.values.includes(one))) return
    if (!values.length) return remove(field)
    change(old ? filters.map((filter) => (filter === old ? { field, values } : filter)) : [...filters, { field, values }])
  }

  function remove(field: string) {
    // The pill that had the focus is about to go.
    add.current?.focus()
    change(without(filters, field))
  }

  const picker = { filters, optionsOf, ensure, onCommit: commit, doneText, backText, searchText, emptyText, errorText, retryText }

  return (
    <div {...props} role="group" aria-label={label} className={cn("@container flex w-full min-w-0 flex-wrap items-center gap-2 text-sm text-foreground", className)}>
      {filters.map((filter) => {
        const at = fields.findIndex((one) => one.id === filter.field)
        const field = fields[at]
        if (!field) return null
        const options = optionsOf(field)
        const names = filter.values.map((one) => (Array.isArray(options) && options.find((option) => option.value === one)?.label) || one)
        return (
          <span key={field.id} className="flex h-9 max-w-full min-w-0 items-center rounded-full bg-card shadow-sm ring-1 shadow-black/5 ring-border transition-[scale,opacity] duration-300 ease-out motion-reduce:transition-none starting:scale-90 starting:opacity-0 pointer-coarse:h-11">
            <button
              type="button"
              popoverTarget={`${id}${at}`}
              aria-haspopup="dialog"
              aria-label={`${field.label}: ${names.join(", ")}`}
              className="flex h-full min-w-0 cursor-pointer items-center gap-1.5 rounded-l-full pr-1 pl-3 outline-none transition-colors hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {field.icon && <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{field.icon}</span>}
              <span className="max-w-32 shrink-0 truncate text-muted-foreground @max-xs:max-w-20">{field.label}</span>
              {options ? (
                <>
                  <span className="max-w-48 min-w-0 truncate font-medium">{names.slice(0, 2).join(", ")}</span>
                  {names.length > 2 && <span className="shrink-0 rounded-full bg-secondary px-1.5 text-xs leading-5 font-medium tabular-nums">+{names.length - 2}</span>}
                </>
              ) : (
                <span className="h-3 w-14 rounded bg-secondary motion-safe:animate-pulse" />
              )}
            </button>
            <button type="button" aria-label={removeText(field.label)} onClick={() => remove(field.id)} className="grid h-full w-8 shrink-0 cursor-pointer place-items-center rounded-r-full pr-1 text-muted-foreground outline-none transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:w-11">
              <Glyph path="M17 7 7 17M7 7l10 10" className="size-3.5" />
            </button>
            <Picker {...picker} id={`${id}${at}`} label={field.label} fields={fields} only={field.id} />
          </span>
        )
      })}

      <button
        ref={add}
        type="button"
        popoverTarget={`${id}add`}
        aria-haspopup="dialog"
        className="group inline-flex h-9 shrink-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-full bg-secondary pr-3.5 pl-2.5 font-medium outline-none transition-[scale,background-color] duration-150 ease-out select-none hover:bg-accent active:scale-[0.97] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent pointer-coarse:h-11"
      >
        <Glyph path="M12 5v14M5 12h14" className="transition-[rotate] duration-400 ease-spring group-hover:rotate-90 motion-reduce:transition-none" />
        {addText}
      </button>
      <Picker {...picker} id={`${id}add`} label={addText} fields={fields} />

      {(filters.length > 0 || cleared) && (
        // The same button for both, so it can be pressed twice and the focus stays.
        <button
          type="button"
          onClick={() => {
            if (!filters.length && cleared) return change(cleared)
            change([])
            setCleared(filters)
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground outline-none transition-[color,opacity] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring starting:opacity-0 pointer-coarse:h-11"
        >
          {filters.length > 0 ? clearText : <><Glyph path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />{undoText}</>}
        </button>
      )}
      <span role="status" className={cn("text-muted-foreground tabular-nums", (filters.length > 0 || !cleared) && "sr-only")}>{!filters.length && cleared ? clearedText(cleared.length) : ""}</span>
    </div>
  )
}

type PickerProps = Required<Pick<FilterBarProps, "doneText" | "backText" | "searchText" | "emptyText" | "errorText" | "retryText">> & {
  id: string
  label: string
  fields: FilterField[]
  /** Goes straight to the values of this one. */
  only?: string
  filters: Filter[]
  optionsOf: (field: FilterField) => Options
  ensure: (field: string) => void
  onCommit: (field: string, values: string[]) => void
}

/** The popover: the fields, then the values of one. What is ticked counts when it closes, unless it was with Escape. */
function Picker({ id, label, fields, only, filters, optionsOf, ensure, onCommit, doneText, backText, searchText, emptyText, errorText, retryText }: PickerProps) {
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState(only)
  const [from, setFrom] = React.useState<string>()
  const [draft, setDraft] = React.useState<string[]>([])
  const [find, setFind] = React.useState("")
  const root = React.useRef<HTMLDivElement>(null)
  // Nothing left to pass on when it closes.
  const settled = React.useRef(true)

  const field = fields.find((one) => one.id === step)
  const options = field && optionsOf(field)
  const valuesOf = (wanted?: string) => filters.find((filter) => filter.field === wanted)?.values ?? []
  const found = Array.isArray(options) ? options.filter((option) => option.label.toLowerCase().includes(find.trim().toLowerCase())) : []

  // The step that had the focus is gone, or its values have just come.
  React.useLayoutEffect(() => {
    const node = root.current!
    if (!open || (node !== document.activeElement && node.contains(document.activeElement))) return
    const first = node.querySelector<HTMLElement>("[data-start]") ?? node.querySelector<HTMLElement>("[data-item]")
    // Focusing a text field on a phone would bring up the keyboard.
    ;(first && !(first.matches("[type=text]") && matchMedia("(pointer: coarse)").matches) ? first : node).focus({ preventScroll: true })
  }, [open, step, options])

  function go(next?: string) {
    setFrom(step)
    setStep(next)
    setFind("")
    setDraft(valuesOf(next))
    if (next) ensure(next)
  }

  function finish(values: string[]) {
    settled.current = true
    root.current?.hidePopover()
    onCommit(step!, values)
  }

  const toggle = (value: string) => setDraft((old) => (old.includes(value) ? old.filter((one) => one !== value) : [...old, value]))

  function onKeyDown(event: React.KeyboardEvent) {
    const target = event.target as HTMLInputElement
    if (event.key === "Escape") settled.current = true
    if (event.key === "Enter" && target.matches("input") && !event.nativeEvent.isComposing) {
      event.preventDefault()
      const first = target.type === "text" && find.trim() ? found[0] : undefined
      if (!first) return finish(draft)
      if (!field?.multiple) return finish([first.value])
      toggle(first.value)
      return setFind("")
    }
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    // Radios already move with the arrows.
    if (!by || target.type === "radio") return
    event.preventDefault()
    const items = Array.from(root.current!.querySelectorAll<HTMLElement>("[data-item]"))
    const at = items.indexOf(document.activeElement as HTMLElement)
    items.at(at < 0 ? (by < 0 ? -1 : 0) : (at + by) % items.length)?.focus()
  }

  return (
    <div
      ref={root}
      id={id}
      popover="auto"
      role="dialog"
      tabIndex={-1}
      aria-label={field?.label ?? label}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        // Tab went past the end. Its own button is left to close it by itself.
        const next = event.relatedTarget as HTMLButtonElement | null
        if (next && !root.current!.contains(next) && next.popoverTargetElement !== root.current) root.current!.hidePopover()
      }}
      onBeforeToggle={(event) => {
        if (event.newState === "open") {
          settled.current = false
          go(only)
          setFrom(undefined)
        } else if (!settled.current) {
          settled.current = true
          if (step && Array.isArray(options)) onCommit(step, draft)
        }
      }}
      onToggle={(event) => setOpen(event.newState === "open")}
      className={cn(
        // Hangs from the button. A browser that cannot do that puts it in the middle.
        "fixed inset-0 m-auto h-fit w-64 max-w-[calc(100vw-1rem)] supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mx-0 supports-[position-area:bottom]:my-1.5 supports-[position-area:bottom]:[position-area:bottom_span-right] supports-[position-area:bottom]:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]",
        "overflow-hidden rounded-2xl border border-border bg-popover p-1 text-left text-sm whitespace-normal text-foreground shadow-xl shadow-black/5 outline-none transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:transition-none",
      )}
    >
      {!field ? (
        <ul key="fields" className={cn("max-h-72 overflow-y-auto overscroll-contain transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none starting:opacity-0", from && "starting:-translate-x-6")}>
          {fields.map((one) => {
            const count = valuesOf(one.id).length
            return (
              <li key={one.id}>
                <button type="button" data-item="" data-start={one.id === from ? "" : undefined} onClick={() => go(one.id)} className={row}>
                  {one.icon && <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{one.icon}</span>}
                  <span className="min-w-0 flex-1 truncate font-medium">{one.label}</span>
                  {count > 0 && <span className="rounded-full bg-secondary px-1.5 text-xs leading-5 font-medium tabular-nums">{count}</span>}
                  <Glyph path="m9 6 6 6-6 6" className="size-3.5 text-muted-foreground" />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div key={field.id} className={cn("transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none", !only && "starting:translate-x-6 starting:opacity-0")}>
          <div className="flex min-h-9 items-center gap-1 px-1">
            {!only && (
              <button type="button" aria-label={backText} onClick={() => go()} className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11">
                <Glyph path="m15 6-6 6 6 6" />
              </button>
            )}
            <p className={cn("min-w-0 truncate text-muted-foreground", only && "px-1.5")}>{field.label}</p>
          </div>
          {Array.isArray(options) && options.length > LONG && (
            <input
              type="text"
              data-item=""
              data-start=""
              value={find}
              onChange={(event) => setFind(event.currentTarget.value)}
              aria-label={`${searchText}: ${field.label}`}
              placeholder={searchText}
              autoComplete="off"
              className="mb-1 h-9 w-full rounded-xl bg-secondary px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-11 md:text-sm"
            />
          )}
          <div role={field.multiple ? "group" : "radiogroup"} aria-label={field.label} aria-busy={options === undefined || undefined} className="max-h-64 overflow-y-auto overscroll-contain">
            {options === "failed" ? (
              <p role="alert" className="px-2.5 py-3 text-muted-foreground">
                {errorText}{" "}
                <button type="button" data-item="" onClick={() => ensure(field.id)} className="cursor-pointer rounded font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">{retryText}</button>
              </p>
            ) : options === undefined ? (
              ["w-24", "w-32", "w-20", "w-28"].map((width) => (
                <div key={width} aria-hidden="true" className="flex h-9 items-center gap-2.5 px-2.5 motion-safe:animate-pulse pointer-coarse:h-11">
                  <span className="size-[1.125rem] rounded-[5px] bg-secondary" />
                  <span className={cn("h-3.5 rounded bg-secondary", width)} />
                </div>
              ))
            ) : (
              found.map((option) => {
                const on = draft.includes(option.value)
                return (
                  <label
                    key={option.value}
                    // One value is enough here, so a press is also the end of it. Moving with the arrows is not a press.
                    onClick={(event) => {
                      if (!field.multiple && !(event.target as Element).matches("input")) finish([option.value])
                    }}
                    className={cn(row, "relative")}
                  >
                    <input
                      type={field.multiple ? "checkbox" : "radio"}
                      name={`${id}value`}
                      data-item=""
                      data-start={on && !field.multiple ? "" : undefined}
                      checked={on}
                      onChange={() => (field.multiple ? toggle(option.value) : setDraft([option.value]))}
                      className="sr-only"
                    />
                    <span aria-hidden="true" className={cn("grid size-[1.125rem] shrink-0 place-items-center border border-input transition-colors duration-150", field.multiple ? "rounded-[5px]" : "rounded-full", on ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>
                      <Glyph path="M5 12.5l4.5 4.5L19 7.5" className={cn("size-3 stroke-3 transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none", !on && "scale-50 opacity-0")} />
                    </span>
                    <span className="min-w-0 flex-1 wrap-anywhere">{option.label}</span>
                  </label>
                )
              })
            )}
            {Array.isArray(options) && !found.length && <p role="status" className="px-2.5 py-3 text-muted-foreground">{emptyText}</p>}
          </div>
          {field.multiple && (
            <button type="button" onClick={() => finish(draft)} disabled={!Array.isArray(options)} className="mt-1 h-9 w-full cursor-pointer rounded-xl bg-primary font-medium text-primary-foreground outline-none transition-[scale,background-color,opacity] duration-150 ease-out hover:bg-primary/90 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-popover disabled:opacity-40 pointer-coarse:h-11">
              {doneText}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
