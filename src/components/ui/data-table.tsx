"use client"

import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"
import { cn } from "@/lib/utils"

/** The width of the table, not of the screen, under which a column leaves. */
const below = {
  sm: "@max-sm:hidden",
  md: "@max-md:hidden",
  lg: "@max-lg:hidden",
  xl: "@max-xl:hidden",
  "2xl": "@max-2xl:hidden",
  "3xl": "@max-3xl:hidden",
}

export type DataTableColumn<Row> = {
  id: string
  header: string
  cell: (row: Row) => React.ReactNode
  /** "end" for numbers, so they line up. */
  align?: "start" | "end"
  sortable?: boolean
  /** Any CSS width. The columns without one share what is left. */
  width?: string
  /** Leaves when the table is narrower than this: sm 384px, md 448, lg 512, xl 576, 2xl 672, 3xl 768. */
  hideBelow?: keyof typeof below
}

export type DataTableSort = { column: string; descending: boolean }

export type DataTableRequest<Query> = {
  /** From 1. */
  page: number
  pageSize: number
  sort?: DataTableSort
  query: Query
}

export type DataTableAction = { id: string; label: string; icon?: React.ReactNode }

export type DataTableProps<Row, Query = undefined> = Omit<React.ComponentProps<"section">, "children"> & {
  /** What the rows are. Written above them and read as the caption. */
  label: string
  /** The first one names the row. */
  columns: DataTableColumn<Row>[]
  /** Something that is different for every row and does not change. */
  rowKey: (row: Row) => string
  /** Gets one page. If it rejects it is tried once more, and then the rows that were there stay. */
  load: (request: DataTableRequest<Query>, signal: AbortSignal) => Promise<{ rows: Row[]; total: number }>
  /** Filters or a search from outside, handed to `load`. A new one goes back to page 1 and lets go of the picked rows. */
  query?: Query
  /** Change it to load the same page again, for example after saving a row. */
  refresh?: string | number
  pageSize?: number
  defaultSort?: DataTableSort
  /** What can be done to several rows at once. With any of these the rows get a checkbox. */
  actions?: DataTableAction[]
  /** Does it to the picked rows, on any page. When it resolves they are let go and the page loads again. */
  onAction?: (keys: string[], action: string) => unknown
  /** Makes the first cell a button. Its content cannot have buttons of its own then. */
  onOpen?: (row: Row) => void
  /** Goes at the end of each row, such as a menu. */
  rowActions?: (row: Row) => React.ReactNode
  /** Shown when there are no rows. */
  empty?: React.ReactNode
  selectText?: string
  selectAllText?: string
  selectedText?: (count: number) => string
  unselectText?: string
  rowActionsText?: string
  rangeText?: (from: number, to: number, total: number) => string
  previousText?: string
  nextText?: string
  loadingText?: string
  errorText?: string
  actionErrorText?: string
  retryText?: string
}

type Ask = { page: number; sort?: DataTableSort }

const iconButton = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground outline-none transition-[scale,color,background-color,opacity] duration-150 ease-out select-none hover:bg-secondary hover:text-foreground active:scale-[0.94] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100 pointer-coarse:size-11"
// Every row, real or not, is this tall.
const cell = "h-13 border-t border-border px-2.5 py-0 text-left font-normal"

/** Rows from a server, a page at a time. Sort them, pick some, and the ones you have stay until the next ones are here. */
export function DataTable<Row, Query = undefined>({
  label,
  columns,
  rowKey,
  load,
  query,
  refresh,
  pageSize = 10,
  defaultSort,
  actions = [],
  onAction,
  onOpen,
  rowActions,
  empty = "Nothing here yet",
  selectText = "Select",
  selectAllText = "Select this page",
  selectedText = (count) => `${count} selected`,
  unselectText = "Unselect all",
  rowActionsText = "Actions",
  rangeText = (from, to, total) => `${from.toLocaleString("en")}–${to.toLocaleString("en")} of ${total.toLocaleString("en")}`,
  previousText = "Previous page",
  nextText = "Next page",
  loadingText = "Loading",
  errorText = "Couldn’t load the rows.",
  actionErrorText = "That didn’t work",
  retryText = "Try again",
  className,
  ref,
  ...props
}: DataTableProps<Row, Query>) {
  const id = React.useId()
  // ponytail: compared as JSON, so a query has to be plain data. A Date or a Map needs turning into text first.
  const queryKey = JSON.stringify(query)
  const [seenQuery, setSeenQuery] = React.useState(queryKey)
  const [ask, setAsk] = React.useState<Ask>({ page: 1, sort: defaultSort })
  const [shown, setShown] = React.useState<{ rows: Row[]; total: number; ask: Ask; queryKey?: string }>()
  const [settled, setSettled] = React.useState<{ want: object; failed: boolean }>()
  const [picked, setPicked] = React.useState<string[]>([])
  const [action, setAction] = React.useState<{ id: string; status: "pending" | "failed" }>()
  const root = React.useRef<HTMLElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => root.current!, [])

  if (queryKey !== seenQuery) {
    setSeenQuery(queryKey)
    setAsk({ page: 1, sort: ask.sort })
    setPicked([])
  }

  // A new object each time there is something to load. It is waiting until this very one has an answer.
  const want = React.useMemo(() => ({ ask, queryKey, refresh, pageSize }), [ask, queryKey, refresh, pageSize])
  const waiting = settled?.want !== want
  const failed = !waiting && settled.failed

  const fetchPage = React.useEffectEvent((signal: AbortSignal) => {
    quietRetry(() => load({ page: ask.page, pageSize, sort: ask.sort, query: query as Query }, signal), signal).then(
      ({ rows, total }) => {
        // A newer request is on its way, whichever answers first.
        if (signal.aborted) return
        const last = Math.max(1, Math.ceil(total / pageSize))
        // The last page can be gone after deleting its rows.
        if (ask.page > last) return setAsk({ ...ask, page: last })
        // The same page without a row it had: that row is gone, so it cannot stay picked.
        if (shown && shown.queryKey === queryKey && shown.ask.page === ask.page && shown.ask.sort === ask.sort) {
          const left = new Set(rows.map(rowKey))
          const gone = shown.rows.map(rowKey).filter((key) => !left.has(key))
          if (gone.length) setPicked((old) => old.filter((key) => !gone.includes(key)))
        }
        setShown({ rows, total, ask, queryKey })
        setSettled({ want, failed: false })
      },
      () => signal.aborted || setSettled({ want, failed: true }),
    )
  })
  React.useEffect(() => {
    const controller = new AbortController()
    fetchPage(controller.signal)
    return () => controller.abort()
  }, [want])

  // A press shows at once. If it fails, what the table says goes back to what it has.
  const now = failed && shown && shown.queryKey === queryKey ? shown.ask : ask
  const rows = shown?.rows ?? []
  const total = shown?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(now.page, pages)
  const keys = rows.map(rowKey)
  const onPage = keys.filter((key) => picked.includes(key)).length
  const all = keys.length > 0 && onPage === keys.length
  const selectable = actions.length > 0
  const running = action?.status === "pending"
  const span = columns.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0)
  // A short last page keeps the height of the others, so the buttons under it stay still.
  const missing = pages > 1 ? Math.max(0, pageSize - rows.length) : 0

  const go = (next: Partial<Ask>) => setAsk({ ...now, ...next })

  /** Before a button goes away with the focus on it. */
  const holdFocus = (from: HTMLElement | null) => {
    if (from?.contains(document.activeElement)) root.current?.focus({ preventScroll: true })
  }

  function retry() {
    root.current?.focus({ preventScroll: true })
    setAsk({ ...ask })
  }

  function pick(some: string[], on: boolean) {
    if (running) return
    setAction(undefined)
    setPicked((old) => (on ? [...new Set([...old, ...some])] : old.filter((key) => !some.includes(key))))
  }

  async function run(which: string) {
    if (running) return
    const them = picked
    setAction({ id: which, status: "pending" })
    try {
      await onAction?.(them, which)
    } catch {
      return setAction({ id: which, status: "failed" })
    }
    holdFocus(bar.current)
    setAction(undefined)
    setPicked((old) => old.filter((key) => !them.includes(key)))
    setAsk((old) => ({ ...old }))
  }

  function sortBy(column: string) {
    go({ page: 1, sort: { column, descending: now.sort?.column === column && !now.sort.descending } })
  }

  const problem = (
    <p role="alert" className="text-muted-foreground">
      {errorText}{" "}
      <button type="button" onClick={retry} className="cursor-pointer rounded font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-3">{retryText}</button>
    </p>
  )

  return (
    <section {...props} ref={root} tabIndex={-1} aria-label={label} aria-busy={waiting || running || undefined} className={cn("@container w-full min-w-0 rounded-3xl bg-card text-sm text-foreground shadow-md ring-1 shadow-black/5 ring-border outline-none", className)}>
      {/* The bar takes the place of the title, so no row moves. */}
      <div className="flex h-14 items-center gap-1 pr-2.5 pl-5">
        {picked.length > 0 ? (
          <div ref={bar} role="group" aria-label={selectedText(picked.length)} className="flex min-w-0 flex-1 items-center gap-1 transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none starting:translate-y-2 starting:opacity-0">
            <p className={cn("min-w-0 flex-1 truncate font-medium tabular-nums", action?.status === "failed" && "text-destructive")}>{action?.status === "failed" ? actionErrorText : selectedText(picked.length)}</p>
            {actions.map((one) => {
              const mine = action?.id === one.id ? action.status : undefined
              return (
                <button
                  key={one.id}
                  type="button"
                  aria-label={mine === "failed" ? `${retryText}: ${one.label}` : one.label}
                  aria-disabled={running || undefined}
                  onClick={() => void run(one.id)}
                  className="relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-secondary px-3 font-medium outline-none transition-[scale,background-color] duration-150 ease-out select-none hover:bg-accent active:scale-[0.97] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default pointer-coarse:h-11 [&_svg]:size-4"
                >
                  <span className={cn("inline-flex items-center gap-1.5 transition-opacity duration-200", running && (mine ? "opacity-0" : "opacity-50"))}>
                    {one.icon && <span aria-hidden="true" className="flex">{one.icon}</span>}
                    {mine === "failed" ? retryText : <span className={cn(one.icon && "@max-sm:hidden")}>{one.label}</span>}
                  </span>
                  {/* Over the words, so the button keeps its width. */}
                  {mine === "pending" && <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="absolute inset-0 m-auto motion-safe:animate-spin"><path d="M21 12a9 9 0 1 1-6.2-8.56" /></svg>}
                </button>
              )
            })}
            <button
              type="button"
              aria-label={unselectText}
              aria-disabled={running || undefined}
              onClick={() => {
                if (running) return
                holdFocus(bar.current)
                setAction(undefined)
                setPicked([])
              }}
              className={iconButton}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className="size-4"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        ) : (
          // The caption says it to screen readers.
          <p aria-hidden="true" className="min-w-0 flex-1 truncate text-base font-medium tracking-tight transition-opacity duration-300 starting:opacity-0">{label}</p>
        )}
      </div>

      <div className="overflow-x-auto px-2.5">
        {/* Fixed, so the columns do not jump from page to page. */}
        <table className="w-full table-fixed border-separate border-spacing-0">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className="relative w-10 p-0">
                  <Check label={selectAllText} checked={all} mixed={onPage > 0 && !all} disabled={!keys.length} onChange={() => pick(keys, !all)} />
                </th>
              )}
              {columns.map((column) => {
                const sorted = now.sort?.column === column.id ? now.sort : undefined
                const end = column.align === "end"
                return (
                  <th
                    key={column.id}
                    scope="col"
                    style={{ width: column.width }}
                    aria-sort={column.sortable ? (sorted ? (sorted.descending ? "descending" : "ascending") : "none") : undefined}
                    className={cn("h-10 px-2.5 py-0 text-left font-medium text-muted-foreground pointer-coarse:h-11", end && "text-right", column.hideBelow && below[column.hideBelow])}
                  >
                    {column.sortable ? (
                      <button type="button" onClick={() => sortBy(column.id)} className={cn("group -mx-2 inline-flex h-8 max-w-[calc(100%+1rem)] cursor-pointer items-center gap-1 rounded-lg px-2 align-middle outline-none transition-colors select-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-11", end && "flex-row-reverse", sorted && "text-foreground")}>
                        <span className="truncate">{column.header}</span>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-3.5 shrink-0 transition-[rotate] duration-400 ease-spring motion-reduce:transition-none", sorted?.descending && "rotate-180", !sorted && "opacity-0 group-hover:opacity-50 group-focus-visible:opacity-50")}>
                          <path d="M12 19V5M6 11l6-6 6 6" />
                        </svg>
                      </button>
                    ) : (
                      <span className="block truncate">{column.header}</span>
                    )}
                  </th>
                )
              })}
              {rowActions && <th scope="col" className="w-13 p-0 pointer-coarse:w-15"><span className="sr-only">{rowActionsText}</span></th>}
            </tr>
          </thead>
          <tbody className={cn("transition-opacity duration-300", waiting && shown && "opacity-40 delay-150")}>
            {rows.map((row, i) => {
              const key = keys[i]!
              const on = picked.includes(key)
              return (
                <tr key={key} className={cn("group/row transition-[background-color,opacity] duration-200 hover:bg-secondary/50 starting:opacity-0", on && "bg-secondary/70 hover:bg-secondary/70", on && running && "opacity-50")}>
                  {selectable && (
                    <td className={cn(cell, "relative p-0")}>
                      <Check labelledBy={`${id}s ${id}r${i}`} checked={on} onChange={() => pick([key], !on)} />
                    </td>
                  )}
                  {columns.map((column, at) => {
                    const Cell = at ? "td" : "th"
                    return (
                      <Cell key={column.id} id={at ? undefined : `${id}r${i}`} scope={at ? undefined : "row"} className={cn(cell, column.align === "end" && "text-right tabular-nums", !at && "relative font-medium", column.hideBelow && below[column.hideBelow])}>
                        {!at && onOpen ? (
                          // Its ::before fills the cell, so all of it can be pressed.
                          <button type="button" onClick={() => onOpen(row)} className="flex w-full min-w-0 cursor-pointer items-center gap-1.5 text-left font-medium outline-none before:absolute before:inset-1 before:rounded-lg focus-visible:before:ring-2 focus-visible:before:ring-ring">
                            <span className="min-w-0 truncate">{column.cell(row)}</span>
                            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0 -translate-x-1.5 text-muted-foreground opacity-0 transition-[translate,opacity] duration-200 ease-out group-hover/row:translate-x-0 group-hover/row:opacity-100 motion-reduce:transition-none"><path d="m9 6 6 6-6 6" /></svg>
                          </button>
                        ) : (
                          <div className="truncate">{column.cell(row)}</div>
                        )}
                      </Cell>
                    )
                  })}
                  {rowActions && <td className={cn(cell, "px-1 text-right")}>{rowActions(row)}</td>}
                </tr>
              )
            })}
            {!shown && !failed && Array.from({ length: pageSize }, (_, i) => (
              <tr key={i} aria-hidden="true">
                {selectable && <td className={cn(cell, "p-0")}><span className="mx-auto block size-[1.125rem] rounded-[5px] bg-secondary motion-safe:animate-pulse" /></td>}
                {columns.map((column, at) => (
                  <td key={column.id} className={cn(cell, column.hideBelow && below[column.hideBelow])}>
                    <span style={{ width: `${[72, 54, 64, 46][(i + at) % 4]}%` }} className={cn("block h-3.5 rounded bg-secondary motion-safe:animate-pulse", column.align === "end" && "ml-auto")} />
                  </td>
                ))}
                {rowActions && <td className={cell} />}
              </tr>
            ))}
            {!shown && failed && (
              <tr><td colSpan={span} style={{ height: `calc(var(--spacing) * ${13 * pageSize})` }} className="border-t border-border p-5 text-center">{problem}</td></tr>
            )}
            {shown && !rows.length && (
              <tr><td colSpan={span} className="h-39 border-t border-border p-5 text-center text-muted-foreground">{empty}</td></tr>
            )}
            {rows.length > 0 && missing > 0 && (
              <tr aria-hidden="true"><td colSpan={span} style={{ height: `calc(var(--spacing) * ${13 * missing})` }} className="border-t border-border p-0" /></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex h-14 items-center justify-between gap-2 border-t border-border pr-2.5 pl-5">
        {shown && failed ? problem : <p role="status" className="truncate text-muted-foreground tabular-nums">{total > 0 && rangeText((page - 1) * pageSize + 1, Math.min(page * pageSize, total), total)}</p>}
        {pages > 1 && (
          <div className="flex shrink-0">
            {[{ to: page - 1, text: previousText, path: "m15 6-6 6 6 6" }, { to: page + 1, text: nextText, path: "m9 6 6 6-6 6" }].map(({ to, text, path }) => (
              // Never `disabled`: on the last page that would throw the focus away.
              <button key={text} type="button" aria-label={text} aria-disabled={to < 1 || to > pages || undefined} onClick={() => to >= 1 && to <= pages && go({ page: to })} className={iconButton}>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d={path} /></svg>
              </button>
            ))}
          </div>
        )}
      </div>
      <span id={`${id}s`} hidden>{selectText}</span>
      <span role="status" className="sr-only">{action?.status === "failed" ? actionErrorText : picked.length ? selectedText(picked.length) : waiting && !shown ? loadingText : ""}</span>
    </section>
  )
}

/** A checkbox that fills its cell, so it is easy to hit. */
function Check({ label, labelledBy, checked, mixed = false, disabled, onChange }: { label?: string; labelledBy?: string; checked: boolean; mixed?: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <label className="absolute inset-0 grid cursor-pointer place-items-center rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset has-disabled:cursor-default">
      <input
        type="checkbox"
        aria-label={label}
        aria-labelledby={labelledBy}
        checked={checked}
        disabled={disabled}
        ref={(input) => {
          if (input) input.indeterminate = mixed
        }}
        onChange={onChange}
        className="sr-only"
      />
      <span aria-hidden="true" className={cn("grid size-[1.125rem] place-items-center rounded-[5px] border border-input transition-colors duration-150", checked || mixed ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>
        <svg viewBox="0 0 16 16" fill="none" className={cn("size-3 transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none", !checked && !mixed && "scale-50 opacity-0")}>
          <path d={mixed ? "M3.5 8h9" : "M3 8.5l3.2 3L13 4.5"} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  )
}
