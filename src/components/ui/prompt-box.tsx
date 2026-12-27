"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type PromptFile = {
  file: File
  /** What `upload` resolved with, such as the id your server gave it. */
  result: unknown
}

export type PromptBoxHandle = { addFiles: (files: Iterable<File>) => void }

export type PromptBoxProps = {
  ref?: React.Ref<PromptBoxHandle>
  label: string
  /** Uploads one file as soon as it is added. Reject to offer a retry. The signal aborts when it is removed. */
  upload: (file: File, options: { onProgress: (fraction: number) => void; signal: AbortSignal }) => Promise<unknown>
  /** Sends the lot once every file is up. If it rejects, the words and the files stay. */
  onSend: (prompt: { text: string; files: PromptFile[] }) => unknown
  /** Sits next to the attach button, such as a choice of model. */
  tools?: React.ReactNode
  /** Where the files go: as cards under the box, or as chips over it. */
  tray?: "below" | "above"
  /** The kinds of file the picker offers. */
  accept?: string
  placeholder?: string
  attachText?: string
  sendText?: string
  removeText?: string
  retryText?: string
  /** Under a file that did not make it. */
  failedText?: string
  /** After Send, while files are still on their way. */
  waitingText?: string
  /** When Send has to wait for the person to retry or remove a file. */
  blockedText?: string
  errorText?: string
  className?: string
}

type Item = { id: string; file: File; preview?: string; progress: number; status: "uploading" | "done" | "error"; result?: unknown }

const sizeOf = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`)
const kindOf = (name: string) => (name.includes(".") ? name.split(".").at(-1)!.slice(0, 4).toUpperCase() : "FILE")

const round =
  "grid size-9 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full outline-none transition-[scale,background-color,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 pointer-coarse:size-11"

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4.5", className)}>
      <path d={path} />
    </svg>
  )
}

function Progress({ name, value, className }: { name: string; value: number; className?: string }) {
  return (
    <svg role="progressbar" aria-label={name} aria-valuenow={Math.round(value * 100)} viewBox="0 0 16 16" fill="none" strokeWidth="2.5" className={cn("-rotate-90", className)}>
      <circle cx="8" cy="8" r="6" className="stroke-foreground/15" />
      <circle cx="8" cy="8" r="6" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - value} className="stroke-current transition-[stroke-dashoffset] duration-300 ease-out" />
    </svg>
  )
}

/** A box to write in, with a tray of what goes with it. */
export function PromptBox({
  ref,
  label,
  upload,
  onSend,
  tools,
  tray: place = "below",
  accept,
  placeholder = "Ask anything",
  attachText = "Attach files",
  sendText = "Send",
  removeText = "Remove",
  retryText = "Retry",
  failedText = "Didn’t upload",
  waitingText = "Sending once the files are up…",
  blockedText = "A file didn’t upload. Retry it or take it out.",
  errorText = "Couldn’t send it. Everything is still here.",
  className,
}: PromptBoxProps) {
  const [items, setItems] = React.useState<Item[]>([])
  const [text, setText] = React.useState("")
  // `waiting` is after Send, with files still on their way.
  const [phase, setPhase] = React.useState<"idle" | "waiting" | "sending" | "blocked" | "error">("idle")
  const [over, setOver] = React.useState(false)
  const picker = React.useRef<HTMLInputElement>(null)
  const area = React.useRef<HTMLTextAreaElement>(null)
  const tray = React.useRef<HTMLUListElement>(null)
  const nextId = React.useRef(0)
  const uploads = React.useRef(new Map<string, { controller: AbortController; preview?: string }>())

  React.useEffect(() => {
    const all = uploads.current
    return () => {
      all.forEach(({ controller, preview }) => {
        controller.abort()
        if (preview) URL.revokeObjectURL(preview)
      })
      all.clear()
    }
  }, [])

  const patch = (id: string, change: Partial<Item>) => setItems((now) => now.map((item) => (item.id === id ? { ...item, ...change } : item)))

  async function start(id: string, file: File, preview?: string) {
    const controller = new AbortController()
    const mine = { controller, preview }
    uploads.current.set(id, mine)
    patch(id, { status: "uploading", progress: 0 })
    const live = () => uploads.current.get(id) === mine
    try {
      const result = await upload(file, { signal: controller.signal, onProgress: (fraction) => live() && patch(id, { progress: Math.max(0, Math.min(1, fraction)) }) })
      if (live()) patch(id, { status: "done", progress: 1, result })
    } catch {
      if (live()) patch(id, { status: "error" })
    }
  }

  function addFiles(files: Iterable<File>) {
    // While it is being sent, what goes with it is settled.
    if (phase === "sending") return
    const added = Array.from(files, (file): Item => ({ id: String(nextId.current++), file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined, progress: 0, status: "uploading" }))
    if (!added.length) return
    setItems((now) => [...now, ...added])
    added.forEach(({ id, file, preview }) => void start(id, file, preview))
    // The new ones may be past the edge of the tray.
    requestAnimationFrame(() => tray.current?.scrollTo({ left: tray.current.scrollWidth, behavior: "smooth" }))
  }

  React.useImperativeHandle(ref, () => ({ addFiles }))

  function drop(id: string) {
    const gone = uploads.current.get(id)
    uploads.current.delete(id)
    gone?.controller.abort()
    if (gone?.preview) URL.revokeObjectURL(gone.preview)
    const at = items.findIndex((item) => item.id === id)
    const next = items[at + 1] ?? items[at - 1]
    // The focus goes to the next file, or back to the words.
    const target = next && tray.current?.querySelector<HTMLElement>(`[data-remove="${next.id}"]`)
    ;(target ?? area.current)?.focus({ preventScroll: true })
    setItems((now) => now.filter((item) => item.id !== id))
    if (phase === "blocked") setPhase("idle")
  }

  const uploading = items.some((item) => item.status === "uploading")
  const broken = items.some((item) => item.status === "error")
  const empty = !text.trim() && !items.length
  const busy = phase === "waiting" || phase === "sending"

  async function send() {
    setPhase("sending")
    try {
      await onSend({ text: text.trim(), files: items.map(({ file, result }) => ({ file, result })) })
      uploads.current.forEach(({ preview }) => preview && URL.revokeObjectURL(preview))
      uploads.current.clear()
      setItems([])
      setText("")
      setPhase("idle")
    } catch {
      setPhase("error")
    }
  }

  function submit() {
    if (empty || busy) return
    if (broken) setPhase("blocked")
    else if (uploading) setPhase("waiting")
    else void send()
  }

  // Send was pressed early: it goes the moment the last file is up.
  const settled = React.useEffectEvent(() => {
    if (phase !== "waiting") return
    if (broken) setPhase("blocked")
    // The last file was taken out and there are no words: nothing is left to send.
    else if (empty) setPhase("idle")
    else if (!uploading) void send()
  })
  React.useEffect(() => settled(), [items])

  const note = { idle: "", sending: "", waiting: waitingText, blocked: blockedText, error: errorText }[phase]
  const bad = phase === "blocked" || phase === "error"

  const removeButton = (id: string, name: string, className: string) =>
    phase !== "sending" && (
      <button type="button" data-remove={id} aria-label={`${removeText} ${name}`} onClick={() => drop(id)} className={cn("grid size-9 shrink-0 cursor-pointer place-items-center outline-none pointer-coarse:size-11 [&:focus-visible>span]:ring-2 [&:focus-visible>span]:ring-ring", className)}>
        <span className="grid size-5.5 place-items-center rounded-full bg-secondary text-foreground transition-colors duration-150 hover:bg-accent"><Icon path="M6 6l12 12M18 6L6 18" className="size-3" /></span>
      </button>
    )
  const retryButton = ({ id, file, preview }: Item) => (
    <button
      type="button"
      aria-label={`${failedText}: ${file.name}. ${retryText}`}
      title={failedText}
      onClick={() => {
        if (phase === "blocked") setPhase("idle")
        void start(id, file, preview)
      }}
      className="flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-medium text-destructive outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
    >
      <Icon path="M20 12a8 8 0 1 1-2.3-5.7L20 8.500M20 4v4.500h-4.500" className="size-3.5" />
      {retryText}
    </button>
  )

  const row = "flex min-h-0 gap-1.5 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none]"
  const enter = "shrink-0 overflow-hidden border border-border bg-card transition-[opacity,scale,translate] duration-400 ease-spring first:ml-0.5 last:mr-0.5 starting:scale-90 starting:opacity-0 motion-reduce:transition-none"

  const files = (
    // It opens next to the box, and folds away with the last file.
    <div className={cn("grid transition-[grid-template-rows] duration-400 ease-out motion-reduce:transition-none", items.length ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
      <ul ref={tray} aria-label={attachText} className={row}>
        {items.map((item) => {
          const { id, file, preview, progress, status } = item
          if (place === "above") {
            return (
              <li key={id} className={cn(enter, "mt-0.5 mb-1.5 flex h-10 max-w-60 items-center rounded-full pl-1.5 starting:translate-y-2 pointer-coarse:h-12")}>
                <span className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-mono text-[0.5625rem] font-semibold">
                  {preview ? <img src={preview} alt="" className={cn("size-full object-cover transition-opacity duration-500 motion-reduce:transition-none", status !== "done" && "opacity-40")} /> : status !== "uploading" && kindOf(file.name)}
                  {status === "uploading" && <Progress name={file.name} value={progress} className="absolute inset-0 m-auto size-5" />}
                </span>
                <span title={file.name} className="mr-1 ml-2 min-w-0 truncate font-medium">{file.name}</span>
                {status === "error" && retryButton(item)}
                {removeButton(id, file.name, "")}
              </li>
            )
          }
          return (
            <li key={id} className={cn(enter, "relative mt-1.5 mb-0.5 flex h-32 w-32 flex-col rounded-[1.125rem] p-2.5 starting:translate-y-3")}>
              {preview && <img src={preview} alt="" className={cn("absolute inset-0 size-full object-cover transition-[filter,opacity] duration-500 motion-reduce:transition-none", status !== "done" && "opacity-40 blur-[3px]")} />}
              <p title={file.name} className={cn("relative line-clamp-2 pr-6 leading-4.5 font-medium wrap-anywhere", preview && "sr-only")}>{file.name}</p>
              {!preview && <p className="mt-1 font-mono text-xs text-muted-foreground">{sizeOf(file.size)}</p>}
              <div className="relative mt-auto flex">
                {status === "error" ? (
                  retryButton(item)
                ) : (
                  <span className="flex h-6 items-center gap-1.5 rounded-full bg-secondary px-2 font-mono text-[0.6875rem] font-medium">
                    {kindOf(file.name)}
                    {status === "uploading" && <Progress name={file.name} value={progress} className="size-3.5" />}
                  </span>
                )}
              </div>
              {removeButton(id, file.name, "absolute top-0 right-0")}
            </li>
          )
        })}
      </ul>
    </div>
  )

  return (
    <form
      aria-label={label}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(false)}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        setOver(false)
        addFiles(event.dataTransfer.files)
      }}
      className={cn("w-full min-w-0 rounded-[1.5rem] border border-border bg-secondary p-1 text-sm text-foreground transition-shadow duration-200", over && "ring-2 ring-ring", className)}
    >
      {place === "above" && files}
      <div className="rounded-[1.25rem] border border-border bg-card shadow-sm transition-[border-color] duration-200 has-[textarea:focus-visible]:border-ring">
        <textarea
          ref={area}
          rows={2}
          aria-label={label}
          placeholder={placeholder}
          value={text}
          readOnly={busy}
          onChange={(event) => {
            setText(event.target.value)
            if (phase === "error") setPhase("idle")
          }}
          onPaste={(event) => {
            if (!event.clipboardData.files.length) return
            event.preventDefault()
            addFiles(event.clipboardData.files)
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            submit()
          }}
          className="block field-sizing-content max-h-48 min-h-19 w-full resize-none bg-transparent px-4.5 pt-4 pb-1 text-base leading-6 outline-none placeholder:text-muted-foreground"
        />
        <div className="flex flex-wrap items-center gap-2 p-2.5">
          <input ref={picker} type="file" multiple accept={accept} aria-label={attachText} tabIndex={-1} className="hidden" onChange={(event) => {
            addFiles(event.target.files ?? [])
            // So the same file can be picked again.
            event.target.value = ""
          }} />
          <button type="button" aria-label={attachText} title={attachText} onClick={() => picker.current!.click()} className={cn(round, "border border-border bg-card shadow-xs hover:bg-accent")}>
            <Icon path="M12 5v14M5 12h14" />
          </button>
          {tools}
          <button type="submit" aria-label={sendText} title={sendText} aria-disabled={empty || busy || undefined} aria-busy={busy || undefined} className={cn(round, "relative ml-auto bg-primary text-primary-foreground", empty ? "cursor-default opacity-30 active:scale-100" : "hover:opacity-90")}>
            <Icon path="M12 19V5M6 11l6-6 6 6" className={cn("transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none", busy && "-translate-y-2 opacity-0")} />
            <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className={cn("absolute inset-0 m-auto animate-spin transition-opacity duration-300 motion-reduce:animate-none", !busy && "opacity-0")} />
          </button>
        </div>
      </div>

      {place === "below" && files}

      {note && <p className={cn("px-3.5 pt-2 pb-1.5 transition-opacity duration-300 starting:opacity-0", bad ? "font-medium text-destructive" : "text-muted-foreground")}>{note}</p>}
      <span role={bad ? "alert" : "status"} className="sr-only">{note}</span>
    </form>
  )
}
