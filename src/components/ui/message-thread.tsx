"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type ThreadMessage = {
  id: string
  text: string
  /** Who wrote it. Leave it out for the person’s own messages. */
  from?: string
}

export type MessageThreadHandle = {
  /** Adds a message that came in. */
  receive: (message: ThreadMessage) => void
}

export type MessageThreadProps = {
  label: string
  defaultMessages?: ThreadMessage[]
  /** Sends one message, after the one before it has settled. If it rejects the message stays, marked, and the person decides. The signal aborts when the thread leaves the page. */
  onSend: (text: string, signal: AbortSignal) => unknown
  ref?: React.Ref<MessageThreadHandle>
  placeholder?: string
  sendText?: string
  sendingText?: string
  sentText?: string
  failedText?: string
  retryText?: string
  deleteText?: string
  newText?: string
  emptyText?: string
  /** Says whose the person’s own messages are, for screen readers. */
  youText?: string
  className?: string
}

type Row = ThreadMessage & {
  status?: "sending" | "sent" | "failed"
  /** Added after the first render, so it animates in. */
  fresh?: true
}

const small = "h-8 cursor-pointer rounded-lg px-2 font-medium text-foreground outline-none transition-colors duration-150 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:px-3"

/** A conversation with a box to write in. Messages show at once and are sent one after another. */
export function MessageThread({
  label,
  defaultMessages = [],
  onSend,
  ref,
  placeholder = "Write a message",
  sendText = "Send",
  sendingText = "Sending…",
  sentText = "Sent",
  failedText = "Not sent",
  retryText = "Retry",
  deleteText = "Delete",
  newText = "New messages",
  emptyText = "No messages yet",
  youText = "You",
  className,
}: MessageThreadProps) {
  const [messages, setMessages] = React.useState<Row[]>(defaultMessages)
  const [draft, setDraft] = React.useState("")
  const [unread, setUnread] = React.useState(false)
  const [incoming, setIncoming] = React.useState<ThreadMessage>()
  const [refused, setRefused] = React.useState("")
  const log = React.useRef<HTMLDivElement>(null)
  const box = React.useRef<HTMLTextAreaElement>(null)
  // Whether the person is reading the end. If not, nothing that arrives moves the page under them.
  const atEnd = React.useRef(true)
  const nextId = React.useRef(0)
  const controller = React.useRef<AbortController>(undefined)
  // Each message waits for the one before it, so they arrive in the order they were written.
  const line = React.useRef<Promise<void>>(Promise.resolve())
  const latest = React.useRef(onSend)

  React.useEffect(() => {
    latest.current = onSend
  })
  React.useEffect(() => {
    const mine = new AbortController()
    controller.current = mine
    return () => mine.abort()
  }, [])

  React.useImperativeHandle(ref, () => ({
    receive(message) {
      setMessages((all) => [...all, { ...message, fresh: true }])
      setIncoming(message)
      if (!atEnd.current) setUnread(true)
    },
  }), [])

  // The box grows with the text, up to its max height.
  React.useLayoutEffect(() => {
    const area = box.current!
    area.style.height = "auto"
    area.style.height = `${area.scrollHeight}px`
  }, [draft])

  React.useLayoutEffect(() => {
    if (atEnd.current) log.current!.scrollTop = log.current!.scrollHeight
  }, [messages, draft])

  const mark = (id: string, status: Row["status"]) => setMessages((all) => all.map((message) => (message.id === id ? { ...message, status } : message)))

  // Never repeated on its own: the first try may have arrived, and nobody wants to say it twice.
  function deliver({ id, text }: ThreadMessage) {
    const signal = controller.current!.signal
    line.current = line.current.then(async () => {
      if (signal.aborted) return
      try {
        await latest.current(text, signal)
        if (!signal.aborted) mark(id, "sent")
      } catch {
        if (signal.aborted) return
        mark(id, "failed")
        setRefused(text)
      }
    })
  }

  function send() {
    const text = draft.trim()
    box.current?.focus()
    if (!text) return
    const message: Row = { id: `sent-${nextId.current++}`, text, status: "sending", fresh: true }
    atEnd.current = true
    setUnread(false)
    setRefused("")
    setMessages((all) => [...all, message])
    setDraft("")
    deliver(message)
  }

  function retry(message: Row) {
    setRefused("")
    // It goes last, because that is where the others will read it.
    atEnd.current = true
    setUnread(false)
    setMessages((all) => [...all.filter(({ id }) => id !== message.id), { ...message, status: "sending" }])
    // The pressed button is going away. The box would open the keyboard on a phone.
    log.current?.focus({ preventScroll: true })
    deliver(message)
  }

  function remove(id: string) {
    setRefused("")
    setMessages((all) => all.filter((message) => message.id !== id))
    log.current?.focus({ preventScroll: true })
  }

  const lastOwn = [...messages].reverse().find((message) => message.from === undefined)

  return (
    <div className={cn("flex h-96 w-full min-w-0 flex-col overflow-hidden rounded-xl border border-input bg-card text-sm shadow-xs", className)}>
      <div className="relative flex min-h-0 flex-1">
        {/* Not live by itself: it would read the person’s own words back to them. The regions below say what matters. */}
        <div
          ref={log}
          role="log"
          aria-live="off"
          aria-label={label}
          tabIndex={0}
          onScroll={(event) => {
            const { scrollHeight, scrollTop, clientHeight } = event.currentTarget
            atEnd.current = scrollHeight - scrollTop - clientHeight < 32
            if (atEnd.current) setUnread(false)
          }}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-t-xl px-3.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {messages.length === 0 && <p className="m-auto text-muted-foreground">{emptyText}</p>}
          <ol className="mt-auto flex flex-col">
            {messages.map((message, index) => {
              const { id, text, from, status, fresh } = message
              const own = from === undefined
              const first = index === 0 || messages[index - 1]!.from !== from
              return (
                <li
                  key={id}
                  className={cn(
                    "relative flex max-w-[85%] flex-col",
                    own ? "items-end self-end" : "items-start self-start",
                    index > 0 && (first ? "mt-3" : "mt-1"),
                    fresh && "transition-[opacity,translate] duration-400 ease-spring starting:opacity-0 motion-safe:starting:translate-y-2",
                  )}
                >
                  {own ? <span className="sr-only">{youText}</span> : <span className={cn("mb-1 px-1 text-xs text-muted-foreground", !first && "sr-only")}>{from}</span>}
                  <p
                    className={cn(
                      "rounded-2xl px-3.5 py-2 leading-5 wrap-anywhere whitespace-pre-wrap transition-opacity duration-300",
                      own ? "bg-primary text-primary-foreground" : "bg-secondary",
                      status === "failed" && "opacity-60",
                    )}
                  >
                    {text}
                  </p>
                  {status === "failed" ? (
                    <div className="mt-0.5 flex flex-wrap items-center justify-end text-xs">
                      <span className="mr-1 font-medium text-destructive">{failedText}</span>
                      <button type="button" aria-label={`${retryText}: ${text}`} onClick={() => retry(message)} className={small}>{retryText}</button>
                      <button type="button" aria-label={`${deleteText}: ${text}`} onClick={() => remove(id)} className={small}>{deleteText}</button>
                    </div>
                  ) : (
                    // Only under the last one, and there from the start, so nothing moves when it is sent.
                    status && id === lastOwn?.id && (
                      <span className="mt-1 h-4 px-1 text-xs leading-4 text-muted-foreground">
                        <span key={status} className="transition-opacity delay-150 duration-200 starting:opacity-0">{status === "sending" ? sendingText : sentText}</span>
                      </span>
                    )
                  )}
                </li>
              )
            })}
          </ol>
        </div>
        {unread && (
          <button
            type="button"
            onClick={() => {
              const still = matchMedia("(prefers-reduced-motion: reduce)").matches
              log.current?.focus({ preventScroll: true })
              log.current?.scrollTo({ top: log.current.scrollHeight, behavior: still ? "auto" : "smooth" })
            }}
            className="absolute bottom-3 left-1/2 inline-flex h-9 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full bg-foreground pr-3 pl-3.5 font-medium whitespace-nowrap text-background shadow-lg outline-none transition-[opacity,scale] duration-400 ease-spring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.97] starting:opacity-0 motion-safe:starting:scale-90 motion-reduce:active:scale-100 pointer-coarse:h-11"
          >
            {newText}
            <Icon path="M12 5v14M6 13l6 6 6-6" />
          </button>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
        className="p-2"
      >
        <div className="flex items-end gap-1 rounded-xl border border-input bg-background p-1 transition-[box-shadow,border-color] duration-200 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 motion-reduce:transition-none">
          <textarea
            ref={box}
            rows={1}
            value={draft}
            aria-label={placeholder}
            placeholder={placeholder}
            enterKeyHint="send"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter also picks a word while composing, in Japanese for one.
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
              event.preventDefault()
              if (!event.repeat) send()
            }}
            className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-base leading-6 outline-none placeholder:text-muted-foreground md:text-sm md:leading-6 pointer-coarse:py-2.5"
          />
          <button
            type="submit"
            aria-label={sendText}
            title={sendText}
            aria-disabled={!draft.trim() || undefined}
            // Keeps the focus in the box, and the keyboard open on a phone.
            onPointerDown={(event) => event.preventDefault()}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-primary text-primary-foreground outline-none transition-[scale,background-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.95] aria-disabled:cursor-default aria-disabled:bg-secondary aria-disabled:text-muted-foreground aria-disabled:active:scale-100 motion-reduce:active:scale-100 pointer-coarse:size-11"
          >
            <Icon path="M12 19V5M6 11l6-6 6 6" />
          </button>
        </div>
      </form>

      {/* Keyed, so the same words twice are read twice. */}
      <span role="status" className="sr-only">{incoming && <span key={incoming.id}>{`${incoming.from ?? youText}: ${incoming.text}`}</span>}</span>
      <span role="alert" className="sr-only">{refused && `${failedText}: ${refused}`}</span>
    </div>
  )
}

function Icon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
      <path d={path} />
    </svg>
  )
}
