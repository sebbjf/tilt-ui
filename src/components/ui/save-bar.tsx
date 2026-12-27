"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type SaveBarProps = Omit<React.ComponentProps<"form">, "action"> & {
  /** Saves the form. Rejecting keeps the changes and shows the error. The signal aborts when a newer save replaces this one. */
  onSave: (data: FormData, signal: AbortSignal) => unknown
  /** Time to undo a discard, in ms. */
  undoDuration?: number
  unsavedText?: string
  saveText?: string
  savingText?: string
  savedText?: string
  discardText?: string
  discardedText?: string
  undoText?: string
  /** Says why it was not saved. A function gets what onSave threw. */
  errorText?: string | ((error: unknown) => string)
  retryText?: string
}

type Status = "clean" | "dirty" | "saving" | "saved" | "error" | "discarded"
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
/** What a field held, in a form that can be compared and put back. */
type Kept = { key: string; restore: () => void }
type Snapshot = Map<Control, Kept>

const SPINNER_DELAY = 150
const SAVED_FOR = 1800

function read(field: Control): Kept {
  if (field instanceof HTMLSelectElement) {
    const picked = Array.from(field.options, (option) => option.selected)
    return { key: picked.join(), restore: () => picked.forEach((on, i) => field.options[i] && (field.options[i].selected = on)) }
  }
  if (field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")) {
    const { checked } = field
    return { key: String(checked), restore: () => void (field.checked = checked) }
  }
  if (field instanceof HTMLInputElement && field.type === "file") {
    const files = Array.from(field.files ?? [])
    return {
      key: files.map((file) => `${file.name}/${file.size}/${file.lastModified}`).join(),
      restore() {
        const transfer = new DataTransfer()
        files.forEach((file) => transfer.items.add(file))
        field.files = transfer.files
      },
    }
  }
  const { value } = field
  return { key: value, restore: () => void (field.value = value) }
}

const isField = (element: Element): element is Control =>
  element instanceof HTMLSelectElement ||
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && !["submit", "button", "reset", "image"].includes(element.type))

const snapshot = (form: HTMLFormElement): Snapshot =>
  new Map(
    Array.from(form.elements)
      .filter(isField)
      .map((field) => [field, read(field)]),
  )

const differs = (now: Snapshot, before: Snapshot) => [...now].some(([field, { key }]) => before.has(field) && before.get(field)!.key !== key)

const button =
  "h-9 shrink-0 cursor-pointer touch-manipulation rounded-lg px-3 font-medium outline-none select-none transition-[scale,background-color,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 aria-disabled:cursor-default aria-disabled:opacity-50 pointer-coarse:h-11"

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("size-4 shrink-0", className)}>
      <path d={path} />
    </svg>
  )
}

/** A form whose fields keep their own values. The bar shows up while something in it is not saved. */
export function SaveBar({
  onSave,
  undoDuration = 6000,
  unsavedText = "Unsaved changes",
  saveText = "Save",
  savingText = "Saving…",
  savedText = "Saved",
  discardText = "Discard",
  discardedText = "Changes discarded",
  undoText = "Undo",
  errorText = "Couldn’t save. Nothing is lost.",
  retryText = "Retry",
  className,
  children,
  onSubmit,
  onChange,
  onReset,
  onKeyDown,
  onFocus,
  ref,
  ...props
}: SaveBarProps) {
  const [status, setStatus] = React.useState<Status>("clean")
  // The bar keeps its last words while it fades out.
  const [shown, setShown] = React.useState<Status>("dirty")
  const [reason, setReason] = React.useState("")
  if (status !== "clean" && status !== shown) setShown(status)

  const form = React.useRef<HTMLFormElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  const lastField = React.useRef<HTMLElement>(null)
  const saved = React.useRef<Snapshot>(new Map())
  const discarded = React.useRef<Snapshot>(undefined)
  const sending = React.useRef<Snapshot>(undefined)
  const request = React.useRef<AbortController>(undefined)
  // A save was replaced halfway, so nobody knows what the server has until the next one works.
  const unsure = React.useRef(false)
  const spinnerTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const leaveTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useImperativeHandle(ref, () => form.current!, [])

  // Fields that came with this render start out as saved.
  // ponytail: one added by a child on its own counts from the next render of the form. A MutationObserver would catch it at once.
  React.useEffect(() => {
    for (const [field, kept] of snapshot(form.current!)) if (!saved.current.has(field)) saved.current.set(field, kept)
  })

  React.useEffect(
    () => () => {
      clearTimeout(spinnerTimer.current)
      clearTimeout(leaveTimer.current)
    },
    [],
  )

  const unsaved = status === "dirty" || status === "saving" || status === "error"
  React.useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved])

  const dirty = () => unsure.current || differs(snapshot(form.current!), saved.current)

  function check() {
    // The answer to the save in flight decides.
    if (request.current) return
    const changed = dirty()
    if (changed) clearTimeout(leaveTimer.current)
    setStatus((now) => (changed ? (now === "error" ? now : "dirty") : now === "saved" || now === "discarded" ? now : "clean"))
  }

  /** Before a button goes away: the keyboard returns to the field it came from, a pointer stays in the form. */
  function releaseFocus() {
    const active = document.activeElement
    if (!bar.current!.contains(active)) return
    const target = active!.matches(":focus-visible") && lastField.current?.isConnected ? lastField.current : form.current!
    target.focus({ preventScroll: true })
  }

  function leaveAfter(ms: number) {
    clearTimeout(leaveTimer.current)
    leaveTimer.current = setTimeout(() => {
      // Nobody loses the undo while they are reaching for it. A tap leaves :hover behind, so only a mouse counts.
      if (bar.current!.querySelector(":focus-visible") || (matchMedia("(hover: hover)").matches && bar.current!.matches(":hover"))) return leaveAfter(1000)
      releaseFocus()
      setStatus(unsure.current ? "dirty" : "clean")
    }, ms)
  }

  async function save() {
    const sent = snapshot(form.current!)
    if (request.current) {
      if (!differs(sent, sending.current!)) return
      request.current.abort()
      unsure.current = true
    }
    const controller = new AbortController()
    request.current = controller
    sending.current = sent
    clearTimeout(leaveTimer.current)
    clearTimeout(spinnerTimer.current)
    spinnerTimer.current = setTimeout(() => setStatus("saving"), SPINNER_DELAY)
    let failure: { error: unknown } | undefined
    try {
      await onSave(new FormData(form.current!), controller.signal)
    } catch (error) {
      failure = { error }
    }
    if (request.current !== controller) return
    request.current = undefined
    clearTimeout(spinnerTimer.current)
    // Gone from the page while it was saving.
    if (!form.current) return
    if (failure) {
      setReason(typeof errorText === "function" ? errorText(failure.error) : errorText)
      setStatus("error")
      return
    }
    unsure.current = false
    saved.current = new Map([...saved.current, ...sent])
    // Something was typed while it was saving.
    if (dirty()) return setStatus("dirty")
    releaseFocus()
    setStatus("saved")
    leaveAfter(SAVED_FOR)
  }

  function discard() {
    discarded.current = snapshot(form.current!)
    saved.current.forEach((kept) => kept.restore())
    setStatus("discarded")
    leaveAfter(undoDuration)
  }

  function undo() {
    clearTimeout(leaveTimer.current)
    discarded.current?.forEach((kept) => kept.restore())
    setStatus("dirty")
  }

  const busy = status === "saving"
  const message = shown === "saved" ? savedText : shown === "discarded" ? discardedText : shown === "error" ? reason : unsavedText
  const label = shown === "saving" ? "saving" : shown === "error" ? "retry" : "save"
  const labels = { save: saveText, saving: savingText, retry: retryText }

  return (
    <form
      {...props}
      ref={form}
      tabIndex={-1}
      onSubmit={(event) => {
        onSubmit?.(event)
        if (event.defaultPrevented) return
        event.preventDefault()
        if (dirty()) void save()
      }}
      onChange={(event) => {
        onChange?.(event)
        check()
      }}
      onReset={(event) => {
        onReset?.(event)
        // The fields change right after this event.
        setTimeout(check)
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return
        event.preventDefault()
        // Goes through submit, so the browser still checks the fields.
        if (!event.repeat && dirty()) form.current!.requestSubmit()
      }}
      onFocus={(event) => {
        onFocus?.(event)
        if (event.target !== form.current && !bar.current!.contains(event.target)) lastField.current = event.target
      }}
      // The margin keeps a focused field clear of the bar when the page scrolls to it.
      className={cn("w-full text-sm outline-none [&_:is(input,select,textarea)]:scroll-mb-24", className)}
    >
      {children}
      {/* Its room is always there, so nothing moves when it comes. */}
      <div className="pointer-events-none sticky bottom-3 z-10 mt-4">
        <div
          ref={bar}
          inert={status === "clean"}
          className={cn(
            "flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-input bg-popover py-2 pr-2 pl-3.5 text-foreground shadow-lg transition-[opacity,translate] duration-400 ease-spring motion-reduce:transition-none pointer-coarse:min-h-15",
            status === "clean" ? "translate-y-3 opacity-0 duration-200 ease-out" : "pointer-events-auto",
          )}
        >
          {/* A reason needs more room: when it does not fit beside the buttons it gets a line of its own. */}
          <p key={message} className={cn("flex min-w-0 flex-1 items-center gap-2 leading-5 font-medium wrap-anywhere transition-opacity duration-300 motion-reduce:transition-none starting:opacity-0", shown === "error" && "basis-56")}>
            {shown === "saved" && <Icon path="M4 12.5l5 5L20 6.5" className="text-success" />}
            {shown === "error" && <Icon path="M12 6v7m0 4.5v.01" className="size-5 rounded-full bg-destructive p-1 text-card" />}
            {message}
          </p>
          {shown !== "saved" && (
            <div className="ml-auto flex shrink-0 gap-2">
              {/* One button for both, so the focus stays on it. */}
              <button
                type="button"
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (request.current) return
                  if (status === "discarded") undo()
                  else discard()
                }}
                className={cn(button, shown === "discarded" ? "border border-input bg-card shadow-xs hover:bg-accent" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
              >
                {shown === "discarded" ? undoText : discardText}
              </button>
              {shown !== "discarded" && (
                <button type="submit" aria-busy={busy || undefined} className={cn(button, "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90")}>
                  {/* As wide as the longest label, so it never changes size. */}
                  <span className="grid place-items-center">
                    {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
                      <span
                        key={key}
                        aria-hidden={key !== label || undefined}
                        className={cn("col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,translate,filter] duration-300 ease-out motion-reduce:transition-none", key !== label && "translate-y-2 opacity-0 blur-[3px]")}
                      >
                        {key === "saving" && <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className="animate-spin motion-reduce:animate-none" />}
                        {labels[key]}
                      </span>
                    ))}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <span role="status" className="sr-only">
        {{ clean: "", dirty: unsavedText, saving: savingText, saved: savedText, error: "", discarded: discardedText }[status]}
      </span>
      <span role="alert" className="sr-only">
        {status === "error" ? reason : ""}
      </span>
    </form>
  )
}
