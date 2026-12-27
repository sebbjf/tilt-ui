"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type InlineEditProps = {
  /** Names the text and the field for screen readers. */
  label: string
  /** The text at the start. Change the key to load another one. */
  defaultValue: string
  /** Runs on Enter or blur when the text changed. Rejecting keeps the draft in the field. */
  onSave: (value: string) => unknown
  /** Return a message to refuse the text before it is sent. */
  validate?: (value: string) => string | undefined
  placeholder?: string
  editText?: string
  savingText?: string
  savedText?: string
  errorText?: string
  retryText?: string
  cancelText?: string
  disabled?: boolean
  /** Font size and weight set here apply to the text and the field. */
  className?: string
}

const SPINNER_DELAY = 150
// The text, the field and the ruler that sizes them share one box, so nothing moves between them.
const BOX = "col-start-1 row-start-1 min-w-0 border border-transparent px-2.5 py-1 text-left"
const ACTION =
  "h-8 cursor-pointer rounded-lg px-2.5 font-medium outline-none transition-[scale,background-color] duration-150 hover:bg-secondary active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-11"

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={cn("col-start-1 row-start-1 size-4", className)}>
      <path d={path} pathLength={1} className="transition-[stroke-dashoffset] delay-100 duration-400 ease-out [stroke-dasharray:1] [stroke-dashoffset:0] motion-reduce:transition-none starting:[stroke-dashoffset:1]" />
    </svg>
  )
}

export function InlineEdit({
  label,
  defaultValue,
  onSave,
  validate,
  placeholder = "Add text",
  editText = "Edit",
  savingText = "Saving…",
  savedText = "Saved",
  errorText = "Couldn’t save.",
  retryText = "Retry",
  cancelText = "Cancel",
  disabled,
  className,
}: InlineEditProps) {
  const id = React.useId()
  const [saved, setSaved] = React.useState(defaultValue)
  const [draft, setDraft] = React.useState(defaultValue)
  const [editing, setEditing] = React.useState(false)
  const [status, setStatus] = React.useState<"idle" | "saving" | "saved">("idle")
  const [slow, setSlow] = React.useState(false)
  const [error, setError] = React.useState<{ text: string; retry?: boolean }>()
  const root = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  // Read by blur, which can fire while the field is already closing.
  const open = React.useRef(false)
  const refused = React.useRef<string>(undefined)
  const focusNext = React.useRef<"input" | "button">(undefined)
  const spinnerTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const savedTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(
    () => () => {
      clearTimeout(spinnerTimer.current)
      clearTimeout(savedTimer.current)
    },
    [],
  )
  React.useLayoutEffect(() => {
    const target = focusNext.current
    focusNext.current = undefined
    if (target === "button") button.current?.focus()
    if (target === "input") {
      input.current?.focus()
      input.current?.select()
    }
  })

  function show(next: boolean) {
    open.current = next
    setEditing(next)
  }

  function start() {
    if (disabled || status === "saving") return
    clearTimeout(savedTimer.current)
    setStatus("idle")
    setDraft(saved)
    focusNext.current = "input"
    show(true)
  }

  function cancel(focus: boolean) {
    refused.current = undefined
    setDraft(saved)
    setError(undefined)
    if (focus) focusNext.current = "button"
    show(false)
  }

  async function commit(focus: boolean) {
    if (draft === saved) return cancel(focus)
    const message = validate?.(draft)
    if (message) return setError({ text: message })
    setError(undefined)
    if (focus) focusNext.current = "button"
    show(false)
    setStatus("saving")
    spinnerTimer.current = setTimeout(() => setSlow(true), SPINNER_DELAY)
    try {
      await onSave(draft)
      refused.current = undefined
      setSaved(draft)
      setStatus("saved")
      savedTimer.current = setTimeout(() => setStatus("idle"), 2000)
    } catch {
      refused.current = draft
      // The text is about to become a field again: keep the focus on it.
      if (document.activeElement === button.current) focusNext.current = "input"
      setStatus("idle")
      setError({ text: errorText, retry: true })
      show(true)
    } finally {
      clearTimeout(spinnerTimer.current)
      setSlow(false)
    }
  }

  const text = editing || status === "saving" ? draft : saved

  return (
    <div
      ref={root}
      className={cn("inline-flex max-w-full flex-col align-top", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open.current) {
          event.preventDefault()
          event.stopPropagation()
          cancel(true)
        }
      }}
    >
      <div className="group flex max-w-full items-center gap-2">
        <div className="relative isolate inline-grid min-h-10 min-w-12 grid-cols-[minmax(0,1fr)] pointer-coarse:min-h-11">
          <span aria-hidden="true" className={cn("pointer-events-none absolute -z-10 transition-[inset] duration-400 ease-spring motion-reduce:transition-none", editing ? "-inset-0.5" : "inset-x-2 inset-y-1.5")}>
            <span className={cn("block size-full rounded-lg border bg-card transition-[opacity,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none", editing ? "border-ring opacity-100 ring-[3px] ring-ring/30" : "border-input opacity-0", editing && error && "border-destructive ring-destructive/20")} />
          </span>
          <span aria-hidden="true" className={cn(BOX, "invisible overflow-hidden whitespace-pre")}>
            {text || placeholder}
          </span>
          {editing ? (
            <input
              ref={input}
              size={1}
              value={draft}
              placeholder={placeholder}
              aria-label={label}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? `${id}error` : undefined}
              onChange={(event) => {
                setDraft(event.target.value)
                setError(undefined)
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return
                event.preventDefault()
                void commit(true)
              }}
              onBlur={(event) => {
                // A draft the server refused waits for Retry, a new edit or Cancel.
                if (!open.current || root.current?.contains(event.relatedTarget) || draft === refused.current) return
                void commit(false)
              }}
              className={cn(BOX, "w-full bg-transparent outline-none placeholder:text-muted-foreground")}
            />
          ) : (
            <button
              ref={button}
              type="button"
              aria-label={`${editText} ${label}: ${text || placeholder}`}
              aria-disabled={disabled || status === "saving" || undefined}
              onClick={start}
              className={cn(BOX, "cursor-text rounded-lg outline-none transition-colors duration-150 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:hover:bg-transparent", disabled && "opacity-50")}
            >
              <span className={cn("block truncate whitespace-pre", !text && "text-muted-foreground")}>{text || placeholder}</span>
            </button>
          )}
        </div>
        {/* Always there, so the text never gets pushed around. */}
        <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
          {slow ? (
            <Icon path="M21 12a9 9 0 1 1-6.2-8.56" className="animate-spin text-muted-foreground motion-reduce:animate-none" />
          ) : status === "saved" ? (
            <Icon path="M4 12l5 5L20 6" className="text-primary" />
          ) : (
            !editing && !disabled && status === "idle" && <Icon path="M16 4l4 4L9 19l-5 1 1-5zM14 6l4 4" className="text-muted-foreground opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100" />
          )}
        </span>
      </div>
      {/* Opens by height, so nothing below jumps. */}
      <div className={cn("grid text-sm font-normal transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none", editing && error ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden">
          {/* -m and p leave room for the focus rings inside the clipped box. */}
          <div className="flex flex-wrap items-center gap-1 px-0.5 pt-2 pb-0.5">
            <p id={`${id}error`} role="alert" className="mr-1 font-medium text-destructive">
              {editing ? error?.text : ""}
            </p>
            {editing && error?.retry && (
              <>
                {/* Pressing these must not blur the field. */}
                <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => void commit(true)} className={ACTION}>
                  {retryText}
                </button>
                <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => cancel(true)} className={cn(ACTION, "text-muted-foreground")}>
                  {cancelText}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <span role="status" className="sr-only">
        {slow ? savingText : status === "saved" ? savedText : ""}
      </span>
    </div>
  )
}
