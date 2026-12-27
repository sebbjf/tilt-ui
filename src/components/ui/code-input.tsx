"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type CodeInputProps = {
  label: string
  /** Runs when the last digit is in. Rejecting clears the code and asks again. */
  onVerify: (code: string) => Promise<unknown>
  length?: number
  hintText?: string
  pendingText?: string
  successText?: string
  errorText?: string
  name?: string
  disabled?: boolean
  className?: string
}

/** One real input under the boxes, so paste, SMS autofill and screen readers just work. */
export function CodeInput({
  label,
  onVerify,
  length = 6,
  hintText = "",
  pendingText = "Checking…",
  successText = "Verified",
  errorText = "That code isn’t right. Try again.",
  name,
  disabled,
  className,
}: CodeInputProps) {
  const id = React.useId()
  const [code, setCode] = React.useState("")
  const [status, setStatus] = React.useState<"idle" | "pending" | "success" | "error">("idle")
  const boxes = React.useRef<HTMLDivElement>(null)
  const locked = status === "pending" || status === "success"

  async function change(typed: string) {
    if (locked) return
    const next = typed.replace(/\D/g, "").slice(0, length)
    setCode(next)
    if (next.length < length) {
      setStatus("idle")
      return
    }
    setStatus("pending")
    try {
      await onVerify(next)
      setStatus("success")
    } catch {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        // The wrong digits drop out of their boxes before the field asks again.
        const digits = boxes.current?.querySelectorAll("[data-digit]") ?? []
        digits.forEach((digit, i) =>
          digit.animate([{ translate: "0 0", opacity: 1 }, { translate: "0 14px", opacity: 0 }], { duration: 180, delay: i * 25, easing: "ease-in", fill: "forwards" }),
        )
        await new Promise((resolve) => setTimeout(resolve, 180 + digits.length * 25))
      }
      setStatus("error")
      setCode("")
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        boxes.current?.animate({ translate: ["0", "-6px", "5px", "-3px", "2px", "0"] }, { duration: 320, easing: "ease-out" })
      }
    }
  }

  const text = { idle: hintText, pending: pendingText, success: successText, error: errorText }[status]

  return (
    <div className={cn("w-full text-sm", className)}>
      <label htmlFor={id} className="font-medium text-foreground">
        {label}
      </label>
      <div className="group relative mt-2">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          disabled={disabled}
          readOnly={locked}
          aria-invalid={status === "error" || undefined}
          aria-describedby={`${id}note`}
          onChange={(event) => void change(event.target.value)}
          // The boxes always fill from the left, so the caret stays at the end.
          onSelect={(event) => {
            const input = event.currentTarget
            if (input.selectionStart === input.selectionEnd) input.setSelectionRange(code.length, code.length)
          }}
          className="peer absolute inset-0 z-10 size-full cursor-text text-base opacity-0 disabled:cursor-not-allowed"
        />
        <div ref={boxes} aria-hidden="true" className="grid auto-cols-fr grid-flow-col gap-2 peer-disabled:opacity-50">
          {Array.from({ length }, (_, i) => (
            <span
              key={i}
              data-active={(!locked && i === Math.min(code.length, length - 1)) || undefined}
              className={cn(
                "grid h-13 place-items-center rounded-lg border border-input bg-card shadow-xs text-lg font-semibold tabular-nums transition-[border-color,box-shadow,background-color,color,scale] duration-200 ease-out",
                "group-focus-within:data-active:border-ring group-focus-within:data-active:ring-[3px] group-focus-within:data-active:ring-ring/30",
                status === "error" && "border-destructive ring-[3px] ring-destructive/20",
                // While it checks the boxes go in one by one, and come back filled once the code is right.
                status === "pending" && "scale-95 motion-reduce:scale-100",
                status === "success" && "border-primary bg-primary text-primary-foreground shadow-none",
              )}
              style={locked ? { transitionDelay: `${i * 60}ms` } : undefined}
            >
              {/* The real caret is hidden with the input, so the empty box draws one. */}
              {!locked && i === code.length && (
                <span className="hidden h-5 w-px animate-pulse bg-foreground group-focus-within:block motion-reduce:animate-none" />
              )}
              {code[i] && (
                <span data-digit="" className="transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none starting:-translate-y-2 starting:opacity-0">
                  {code[i]}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
      <p id={`${id}note`} role="status" className={cn("mt-2 min-h-5 text-muted-foreground", status === "success" && "font-medium text-foreground", status === "error" && "font-medium text-destructive")}>
        {text}
      </p>
    </div>
  )
}
