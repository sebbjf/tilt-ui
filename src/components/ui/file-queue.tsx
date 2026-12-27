"use client"

import * as React from "react"
import { useSmoothList } from "@/hooks/use-smooth-list"
import { cn } from "@/lib/utils"

export type FileQueueUploadContext = {
  /** Report a fraction between 0 and 1. Never calling it shows an indeterminate bar. */
  onProgress: (fraction: number) => void
  /** Aborted on Cancel and on unmount. */
  signal: AbortSignal
}

export type FileQueueUpload = (file: File, context: FileQueueUploadContext) => Promise<unknown>

export type FileQueueResult = {
  file: File
  status: "done" | "failed"
  result?: unknown
  error?: unknown
}

export type FileQueueHandle = {
  /** Same path as a drop: files are validated, then queued. */
  add: (files: Iterable<File> | ArrayLike<File>) => void
}

export type FileQueueLabels = {
  list: string
  drop: string
  queued: string
  uploading: string
  done: string
  cancelled: string
  failed: string
  cancel: (name: string) => string
  retry: (name: string) => string
  remove: (name: string) => string
  progress: (name: string) => string
  wrongType: (name: string, accept: string) => string
  tooBig: (name: string, size: string, max: string) => string
  tooMany: (name: string, max: number) => string
  started: (count: number) => string
  finished: (done: number, failed: number) => string
}

const defaultLabels: FileQueueLabels = {
  list: "Files",
  drop: "Drop to add",
  queued: "Queued",
  uploading: "Uploading",
  done: "Done",
  cancelled: "Cancelled",
  failed: "Upload failed",
  cancel: (name) => `Cancel ${name}`,
  retry: (name) => `Retry ${name}`,
  remove: (name) => `Remove ${name}`,
  progress: (name) => `Uploading ${name}`,
  wrongType: (name, accept) => `${name} is not an accepted type. Allowed: ${accept}.`,
  tooBig: (name, size, max) => `${name} is ${size}. The limit is ${max}.`,
  tooMany: (name, max) => `${name} was not added. The limit is ${max} ${max === 1 ? "file" : "files"}.`,
  started: (count) => `Uploading ${count} ${count === 1 ? "file" : "files"}`,
  finished: (done, failed) => `Upload finished: ${done} done${failed ? `, ${failed} failed` : ""}`,
}

export type FileQueueProps = Omit<React.ComponentPropsWithoutRef<"div">, "onDrop"> & {
  upload: FileQueueUpload
  /** Comma separated: ".pdf", "image/*", "text/csv". */
  accept?: string
  /** Bytes. */
  maxSize?: number
  maxFiles?: number
  concurrency?: number
  /** Called each time the queue goes idle, with the files settled in that batch. */
  onComplete?: (results: FileQueueResult[]) => void
  label?: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  labels?: Partial<FileQueueLabels>
  ref?: React.Ref<FileQueueHandle>
}

type Item = {
  id: number
  file: File
  status: "queued" | "uploading" | "done" | "failed"
  progress: number | null
  message?: string
  result?: unknown
  error?: unknown
  rejected?: boolean
  cancelled?: boolean
}

function matchesAccept(file: File, accept: string) {
  const tokens = accept.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith(".")) return name.endsWith(token)
    if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1))
    return type === token
  })
}

function formatSize(bytes: number) {
  const units = ["B", "KB", "MB", "GB"]
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${unit && value < 10 ? Number(value.toFixed(1)) : Math.round(value)} ${units[unit]}`
}

const isActive = (item: Item) => item.status === "queued" || item.status === "uploading"

export function FileQueue({
  upload,
  accept,
  maxSize,
  maxFiles,
  concurrency = 2,
  onComplete,
  label = "Choose files",
  description = "or drop or paste them here",
  disabled = false,
  labels,
  ref,
  className,
  onPaste,
  onDragEnter,
  onDragOver,
  onDragLeave,
  ...props
}: FileQueueProps) {
  const text = { ...defaultLabels, ...labels }
  const [items, setItems] = React.useState<Item[]>([])
  const [announcement, setAnnouncement] = React.useState("")
  const [dragging, setDragging] = React.useState(false)

  const itemsRef = React.useRef<Item[]>([])
  const controllers = React.useRef(new Map<number, AbortController>())
  const batch = React.useRef(new Set<number>())
  const nextId = React.useRef(0)
  const mounted = React.useRef(false)
  const focusRow = React.useRef<number | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const zoneRef = React.useRef<HTMLButtonElement>(null)
  const listRef = React.useRef<HTMLUListElement>(null)
  const latest = React.useRef({ upload, onComplete, concurrency, text })
  React.useLayoutEffect(() => {
    latest.current = { upload, onComplete, concurrency, text }
  })

  function commit(next: Item[]) {
    itemsRef.current = next
    setItems(next)
  }

  function patch(id: number, change: Partial<Item>) {
    commit(itemsRef.current.map((item) => (item.id === id ? { ...item, ...change } : item)))
  }

  // Starts queued files up to the limit, then closes the batch if nothing is left.
  function pump() {
    if (!mounted.current) return
    const limit = Math.max(1, latest.current.concurrency)
    while (controllers.current.size < limit) {
      const next = itemsRef.current.find((item) => item.status === "queued")
      if (!next) break
      start(next)
    }
    if (batch.current.size && !itemsRef.current.some(isActive)) {
      const settled = itemsRef.current.filter((item) => batch.current.has(item.id) && !item.cancelled)
      batch.current.clear()
      if (!settled.length) return
      const done = settled.filter((item) => item.status === "done").length
      setAnnouncement(latest.current.text.finished(done, settled.length - done))
      latest.current.onComplete?.(
        settled.map(({ file, status, result, error }) => ({
          file,
          status: status as "done" | "failed",
          result,
          error,
        })),
      )
    }
  }

  function start(item: Item) {
    const controller = new AbortController()
    const { id } = item
    controllers.current.set(id, controller)
    patch(id, { status: "uploading", progress: null })
    const current = () => controllers.current.get(id) === controller

    const settle = (change: Partial<Item>) => {
      if (!current()) return
      controllers.current.delete(id)
      patch(id, change)
      pump()
    }

    new Promise<unknown>((resolve) => {
      resolve(
        latest.current.upload(item.file, {
          signal: controller.signal,
          onProgress: (fraction) => {
            if (!current() || !Number.isFinite(fraction)) return
            patch(id, { progress: Math.min(1, Math.max(0, fraction)) })
          },
        }),
      )
    }).then(
      (result) => settle({ status: "done", progress: 1, result }),
      (error: unknown) =>
        settle({
          status: "failed",
          error,
          message: (error instanceof Error && error.message) || latest.current.text.failed,
        }),
    )
  }

  function enqueue(ids: number[]) {
    if (!ids.length) return
    const starting = batch.current.size === 0
    ids.forEach((id) => batch.current.add(id))
    if (starting) setAnnouncement(latest.current.text.started(ids.length))
    pump()
  }

  function add(files: Iterable<File> | ArrayLike<File>) {
    if (disabled) return
    let count = itemsRef.current.filter((item) => !item.rejected).length
    const added = Array.from(files).map((file): Item => {
      let message: string | undefined
      if (accept && !matchesAccept(file, accept)) message = text.wrongType(file.name, accept)
      else if (maxSize !== undefined && file.size > maxSize)
        message = text.tooBig(file.name, formatSize(file.size), formatSize(maxSize))
      else if (maxFiles !== undefined && count >= maxFiles) message = text.tooMany(file.name, maxFiles)
      else count++
      const id = nextId.current++
      return message
        ? { id, file, status: "failed", progress: null, rejected: true, message }
        : { id, file, status: "queued", progress: null }
    })
    if (!added.length) return
    commit([...itemsRef.current, ...added])
    enqueue(added.filter((item) => !item.rejected).map((item) => item.id))
  }

  React.useImperativeHandle(ref, () => ({ add }))

  React.useEffect(() => {
    mounted.current = true
    const active = controllers.current
    setItems(itemsRef.current)
    pump()
    return () => {
      mounted.current = false
      active.forEach((controller) => controller.abort())
      // If React runs the effect again (StrictMode, Activity), these start over.
      itemsRef.current = itemsRef.current.map((item) =>
        active.has(item.id) ? { ...item, status: "queued" } : item,
      )
      active.clear()
    }
  }, [])

  React.useEffect(() => {
    pump()
  }, [concurrency])

  React.useLayoutEffect(() => {
    const index = focusRow.current
    if (index === null) return
    focusRow.current = null
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("li:not([inert]) [data-main]")
    const target = buttons?.[Math.min(index, buttons.length - 1)] ?? zoneRef.current
    target?.focus()
  }, [items])

  function cancel(id: number) {
    const controller = controllers.current.get(id)
    controllers.current.delete(id)
    patch(id, { status: "failed", cancelled: true, message: undefined })
    controller?.abort()
    setAnnouncement("")
    pump()
  }

  function retry(id: number, index: number) {
    if (itemsRef.current.find((item) => item.id === id)?.status !== "failed") return
    // The Retry button disappears, so hand focus to the row's main button.
    focusRow.current = index
    patch(id, { status: "queued", progress: null, message: undefined, error: undefined, cancelled: false })
    enqueue([id])
  }

  function remove(id: number, index: number) {
    focusRow.current = index
    commit(itemsRef.current.filter((item) => item.id !== id))
    pump()
  }

  useSmoothList(listRef, items.length)

  const hasFiles = (event: React.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files")

  return (
    <div
      {...props}
      className={cn("flex w-full min-w-0 flex-col gap-2 text-foreground", className)}
      onPaste={(event) => {
        onPaste?.(event)
        const files = event.clipboardData?.files
        if (event.defaultPrevented || !files?.length) return
        if (!event.currentTarget.contains(document.activeElement)) return
        event.preventDefault()
        add(files)
      }}
      onDragEnter={(event) => {
        onDragEnter?.(event)
        if (!hasFiles(event)) return
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragOver={(event) => {
        onDragOver?.(event)
        if (!hasFiles(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = disabled ? "none" : "copy"
        if (!disabled) setDragging(true)
      }}
      onDragLeave={(event) => {
        onDragLeave?.(event)
        // Moving between children also fires dragleave; only a real exit counts.
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setDragging(false)
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setDragging(false)
        add(event.dataTransfer.files)
      }}
    >
      <button
        ref={zoneRef}
        type="button"
        disabled={disabled}
        data-dragging={dragging || undefined}
        onClick={() => inputRef.current?.click()}
        className="group flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ring/50 bg-background shadow-[inset_0_2px_3px_rgb(0_0_0/0.09)] px-4 py-5 text-center outline-none transition-[background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-dragging:border-solid data-dragging:border-primary data-dragging:bg-accent motion-reduce:transition-none"
      >
        {/* A sheet in a slot. It comes up to meet the pointer, and further for a file. */}
        <span aria-hidden="true" className="mb-2 block">
          <span className="block h-11 w-16 overflow-hidden">
            <span className="mx-auto mt-2.5 grid h-12 w-10 place-items-start justify-center rounded-t-md border border-input bg-card pt-2 text-muted-foreground shadow-sm transition-[translate,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:text-foreground group-data-dragging:-translate-y-2 group-data-dragging:text-foreground motion-reduce:transition-none">
              <Icon path="M12 19V5M6 11l6-6 6 6" />
            </span>
          </span>
          <span className="block h-1.5 w-16 rounded-sm bg-foreground/20 shadow-[inset_0_1px_1px_rgb(0_0_0/0.3)]" />
        </span>
        <span className="text-sm font-medium">{dragging ? text.drop : label}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        tabIndex={-1}
        accept={accept}
        multiple={maxFiles !== 1}
        disabled={disabled}
        onChange={(event) => {
          add(Array.from(event.target.files ?? []))
          event.target.value = ""
        }}
      />
      {items.length > 0 && (
        <ul ref={listRef} aria-label={text.list} className="relative flex flex-col divide-y overflow-hidden rounded-xl border border-input bg-card shadow-xs">
          {items.map((item, index) => {
            const { file, status } = item
            const active = isActive(item)
            const percent = item.progress === null ? null : Math.round(item.progress * 100)
            const failedUpload = status === "failed" && !item.rejected && !item.cancelled
            return (
              <li
                key={item.id}
                data-status={status}
                className="relative flex min-w-0 items-center gap-3 bg-card py-2 pr-2 pl-3 text-foreground"
              >
                <Page item={item} label={text.progress(file.name)} />
                <div className="min-w-0 flex-1">
                  <FileName name={file.name} />
                  {/* An error takes the place of this line, so the row keeps its height. */}
                  {!(status === "failed" && item.message) && (
                  <p className="w-0 min-w-full truncate text-xs text-muted-foreground tabular-nums">
                    {formatSize(file.size)}
                    {status !== "failed" &&
                      ` · ${status === "queued" ? text.queued : status === "done" ? text.done : text.uploading}`}
                    {status === "uploading" && percent !== null && ` ${percent}%`}
                    {item.cancelled && ` · ${text.cancelled}`}
                  </p>
                  )}
                  {status === "failed" && item.message && (
                    <p role="alert" className="text-xs break-words font-medium text-destructive">
                      {item.message}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center justify-end">
                  {failedUpload || item.cancelled ? (
                    <Action label={text.retry(file.name)} onPress={() => retry(item.id, index)}>
                      <Icon path="M4 12a8 8 0 108-8 8 8 0 00-6 2.7L4 9m0-5v5h5" />
                    </Action>
                  ) : (
                    <span className="grid size-8 place-items-center pointer-coarse:size-11">
                      {status === "done" && (
                        <Icon path="M4 12l5 5L20 6" className="transition-[opacity,scale] duration-400 ease-spring starting:scale-50 starting:opacity-0 motion-reduce:transition-none" />
                      )}
                    </span>
                  )}
                  <Action
                    main
                    label={active ? text.cancel(file.name) : text.remove(file.name)}
                    onPress={() => (active ? cancel(item.id) : remove(item.id, index))}
                  >
                    <Icon
                      path={active ? "M6 6l12 12M18 6L6 18" : "M4 7h16M9 7V4h6v3m-9 0l1 13h10l1-13"}
                    />
                  </Action>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  )
}

function Action({
  label,
  onPress,
  main,
  children,
}: {
  label: string
  onPress: () => void
  main?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-main={main || undefined}
      // The second click of a double click would hit the button's new meaning.
      onClick={(event) => event.detail < 2 && onPress()}
      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors duration-200 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
    >
      {children}
    </button>
  )
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-4 shrink-0", className)}
    >
      <path d={path} />
    </svg>
  )
}

/** Truncates in the middle so the end of the name and the extension stay visible. */
function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf(".")
  const extension = dot > 0 ? Math.min(name.length - dot, 10) : 0
  const tail = Math.min(extension + 4, name.length)
  return (
    <p title={name} className="w-0 min-w-full text-sm font-medium">
      <span className="sr-only">{name}</span>
      <span aria-hidden="true" className="flex min-w-0 whitespace-pre">
        <span className="truncate">{name.slice(0, name.length - tail)}</span>
        <span className="shrink-0">{name.slice(name.length - tail)}</span>
      </span>
    </p>
  )
}

/** A page that fills with ink from the bottom as it uploads. Images develop the same way. */
function Page({ item, label }: { item: Item; label: string }) {
  const { file, status, progress } = item
  const [url, setUrl] = React.useState<string>()
  React.useEffect(() => {
    if (!file.type.startsWith("image/") || typeof URL.createObjectURL !== "function") return
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])

  const dot = file.name.lastIndexOf(".")
  const extension = dot > 0 ? file.name.slice(dot + 1, dot + 5) : ""
  const uploading = status === "uploading"
  const face = url ? (
    <img src={url} alt="" className="size-full object-cover" onError={() => setUrl(undefined)} />
  ) : (
    <span className="flex size-full items-end justify-center pb-1.5 text-[0.625rem] leading-none font-bold uppercase">{extension}</span>
  )

  return (
    <div
      {...(uploading && {
        role: "progressbar",
        "aria-label": label,
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": progress === null ? undefined : Math.round(progress * 100),
      })}
      className="relative h-11 w-9 shrink-0 overflow-hidden rounded-md bg-secondary text-muted-foreground [clip-path:polygon(0_0,calc(100%-0.7rem)_0,100%_0.7rem,100%_100%,0_100%)]"
    >
      <div className={cn("absolute inset-0", url && "opacity-30 grayscale", uploading && progress === null && "animate-pulse motion-reduce:animate-none")}>{face}</div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-primary text-primary-foreground transition-[clip-path] duration-400 ease-out motion-reduce:transition-none"
        style={{ clipPath: `inset(${(1 - (progress ?? 0)) * 100}% 0 0 0)` }}
      >
        {face}
      </div>
      {/* The folded corner. */}
      <span aria-hidden="true" className="absolute top-0 right-0 size-[0.7rem] rounded-bl-[3px] bg-card [box-shadow:inset_0_0_0_10px_rgb(128_128_128/0.45)]" />
    </div>
  )
}
