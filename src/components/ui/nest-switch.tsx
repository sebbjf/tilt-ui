"use client"

import * as React from "react"
import { useSavedPick } from "@/hooks/use-saved-pick"
import { cn } from "@/lib/utils"

export type SwitchOption = {
  id: string
  label: string
  icon?: React.ReactNode
  /** What it unfolds into. The first one is picked when it opens. */
  options?: { id: string; label: string }[]
}

export type NestSwitchProps = Omit<React.ComponentProps<"fieldset">, "onChange" | "defaultValue" | "children"> & {
  /** Names the group for screen readers. */
  label: string
  options: SwitchOption[]
  /** The id picked at the start: never that of an option that unfolds, but of one inside it. */
  defaultValue: string
  /** May return a promise. If it rejects it is tried once more, and then the switch goes back. The signal aborts when a newer pick replaces this one. */
  onChange?: (id: string, signal: AbortSignal) => unknown
  errorText?: string
}

const cell = "relative flex h-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-sm font-medium select-none touch-manipulation transition-[color,opacity,scale,filter] duration-300 ease-out active:scale-[0.97] motion-reduce:transition-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
const slide = "absolute inset-y-0 left-0 rounded-full transition-[translate,opacity,scale] duration-400 ease-spring motion-reduce:transition-none"

/** A switch where one choice can unfold into more. They are plain radios, so the arrow keys go through all of them. */
export function NestSwitch({ label, options, defaultValue, onChange, errorText = "That didn’t work. Try again.", className, ...props }: NestSwitchProps) {
  const id = React.useId()
  const { value, status, pick } = useSavedPick(defaultValue, onChange)
  const at = options.findIndex((option) => option.id === value || option.options?.some((inner) => inner.id === value))

  const radio = (own: string) => <input type="radio" id={`${id}${own}`} name={id} checked={own === value} onChange={() => void pick(own)} className="sr-only" />

  return (
    <fieldset {...props} aria-busy={status === "pending" || undefined} className={cn("relative min-w-0 rounded-full border border-border bg-card p-1 text-foreground shadow-xs", className)}>
      <legend className="sr-only">{label}</legend>
      <div className="relative grid h-11 auto-cols-fr grid-flow-col">
        {at >= 0 && <span aria-hidden="true" style={{ width: `${100 / options.length}%`, translate: `${at * 100}%` }} className={cn(slide, "bg-primary shadow-md shadow-black/15")} />}
        {options.map((option, i) => {
          const on = i === at
          if (!option.options?.length) {
            return (
              <label key={option.id} className={cn(cell, on ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {radio(option.id)}
                {option.icon}
                <span className="truncate">{option.label}</span>
              </label>
            )
          }
          const inner = option.options
          const picked = Math.max(0, inner.findIndex((one) => one.id === value))
          return (
            <div key={option.id} role="group" aria-label={option.label} className="relative min-w-0">
              {/* Folded: one label over the two, for the first of them. */}
              <label htmlFor={`${id}${inner[0]!.id}`} aria-hidden="true" className={cn(cell, "absolute inset-0 z-10 flex-col gap-0 text-muted-foreground hover:text-foreground", on && "pointer-events-none scale-90 opacity-0 blur-[3px]")}>
                <span className="flex max-w-full items-center gap-1.5">{option.icon}<span className="truncate">{option.label}</span></span>
                <span className="max-w-full truncate text-[0.6875rem] leading-3.5 font-normal">{inner.map((one) => one.label).join(" · ")}</span>
              </label>
              <div className={cn("absolute inset-[3px] grid auto-cols-fr grid-flow-col transition-[opacity,filter] duration-300 ease-out motion-reduce:transition-none", !on && "pointer-events-none opacity-0 blur-[3px]")}>
                <span aria-hidden="true" style={{ width: `${100 / inner.length}%`, translate: `${picked * 100}%` }} className={cn(slide, "bg-card", !on && "scale-75")} />
                {inner.map((one) => (
                  <label key={one.id} className={cn(cell, one.id === value ? "text-foreground" : "text-primary-foreground/70 hover:text-primary-foreground")}>
                    {radio(one.id)}
                    <span className="truncate">{one.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <span role="status" className="pointer-events-none absolute inset-x-0 top-full mt-1.5 text-center text-xs font-medium text-destructive">{status === "failed" && errorText}</span>
    </fieldset>
  )
}
