"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type NavChild = {
  id: string
  label: string
  href: string
  /** How many are waiting. Left out when it is 0. */
  badge?: number
}

export type NavItem = {
  id: string
  label: string
  /** All that is left of it when the nav is a rail. */
  icon: React.ReactNode
  badge?: number
} & (
  | { href: string; items?: undefined }
  /** One with items has no page of its own: it unfolds. */
  | { items: NavChild[]; href?: undefined }
)

export type NavSection = { label?: string; items: NavItem[] }

export type SideNavProps = React.ComponentProps<"div"> & {
  sections: NavSection[]
  /** The id of the page that is open. */
  current: string
  /** Runs when a link is followed here, not in a new tab. A router calls `event.preventDefault()` and goes there itself. */
  onNavigate?: (id: string, event: React.MouseEvent<HTMLAnchorElement>) => void
  /** Above the links. A function is told whether the nav is a rail, which leaves it 44px. */
  header?: React.ReactNode | ((rail: boolean) => React.ReactNode)
  /** Below the links. The same as the header. */
  footer?: React.ReactNode | ((rail: boolean) => React.ReactNode)
  /** The page. It sits beside the nav, or under a bar with a menu button where there is little room. */
  children: React.ReactNode
  defaultCollapsed?: boolean
  /** Remembers in this browser, under this name, whether it is a rail. */
  storageKey?: string
  /** Names the nav for screen readers. */
  label?: string
  menuText?: string
  closeText?: string
  collapseText?: string
  expandText?: string
}

const row =
  "relative flex w-full min-w-0 cursor-pointer touch-manipulation items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-muted-foreground outline-none transition-colors duration-150 select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground pointer-coarse:h-11"
const fade = "transition-opacity duration-200 ease-out motion-reduce:transition-none"

const never = () => () => {}
// Storage can be blocked. Then nothing is remembered, and the rest works.
function remembered(key?: string) {
  try {
    return key ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function Badge({ count, className }: { count?: number; className?: string }) {
  if (!count) return null
  return <span className={cn("shrink-0 rounded-full bg-foreground/8 px-2 py-0.5 text-xs leading-4 text-foreground tabular-nums", className)}>{count > 999 ? "999+" : count}</span>
}

/** The nav of a dashboard and the page beside it. It fills its parent, so give that a height. */
export function SideNav({
  sections,
  current,
  onNavigate,
  header,
  footer,
  children,
  defaultCollapsed = false,
  storageKey,
  label = "Main",
  menuText = "Open menu",
  closeText = "Close menu",
  collapseText = "Collapse",
  expandText = "Expand",
  className,
  ...props
}: SideNavProps) {
  const id = React.useId()
  const items = sections.flatMap((section) => section.items)
  const group = items.find((item) => item.items?.some((child) => child.id === current))
  const page = group?.items?.find((child) => child.id === current) ?? items.find((item) => item.id === current)

  // Another page starts at its top.
  const content = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    content.current!.scrollTo({ top: 0, behavior: "instant" })
  }, [current])

  const [unfolded, setUnfolded] = React.useState<Record<string, boolean>>(group ? { [group.id]: true } : {})
  const [seen, setSeen] = React.useState(current)
  if (seen !== current) {
    // However the page changed, its group opens to show it.
    setSeen(current)
    if (group) setUnfolded({ ...unfolded, [group.id]: true })
  }

  const saved = React.useSyncExternalStore(never, () => remembered(storageKey), () => null)
  const [picked, setPicked] = React.useState<boolean>()
  const collapsed = picked ?? (saved ? saved === "rail" : defaultCollapsed)
  // Whether CSS shows the bar with the menu button.
  const [narrow, setNarrow] = React.useState(false)
  const [drawer, setDrawer] = React.useState(false)
  const rail = collapsed && !narrow

  const root = React.useRef<HTMLDivElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  const menu = React.useRef<HTMLButtonElement>(null)
  const dialog = React.useRef<HTMLDialogElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const mark = React.useRef<HTMLSpanElement>(null)
  const tip = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const observer = new ResizeObserver(() => {
      const next = bar.current!.offsetHeight > 0
      setNarrow(next)
      // A drawer has no place beside a nav that is back.
      if (!next) dialog.current!.close()
    })
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [])

  // A folded group carries the mark of the page inside it.
  const marked = group && (rail || !unfolded[group.id]) ? group.id : current
  const before = React.useRef(marked)
  React.useLayoutEffect(() => {
    if (before.current === marked) return
    const find = (wanted: string) => list.current!.querySelector(`[data-row="${CSS.escape(wanted)}"]`)?.getBoundingClientRect()
    const from = find(before.current)
    const to = find(marked)
    before.current = marked
    if (!from?.height || !to?.height || !mark.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    mark.current.animate(
      [{ translate: `0 ${from.top - to.top}px`, height: `${from.height}px` }, { translate: "0 0", height: `${to.height}px` }],
      { duration: 400, easing: getComputedStyle(mark.current).transitionTimingFunction },
    )
  }, [marked])

  function collapse(next: boolean) {
    setPicked(next)
    tell(null)
    try {
      if (storageKey) localStorage.setItem(storageKey, next ? "rail" : "full")
    } catch {
      // Blocked or full: it holds until the page is left.
    }
  }

  /** On a rail, shows the name of what is under the pointer or has the focus. One label glides from icon to icon. */
  function tell(target: EventTarget | null) {
    const node = tip.current!
    const to = rail && target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null
    if (to) {
      const box = to.getBoundingClientRect()
      node.textContent = to.dataset.tip!
      node.style.translate = `${box.right + 14}px calc(${box.top + box.height / 2}px - 50%)`
    }
    node.togglePopover(!!to)
  }

  function follow(event: React.MouseEvent<HTMLAnchorElement>, to: string) {
    // These open a new tab or window, and this page stays.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    onNavigate?.(to, event)
    dialog.current!.close()
  }

  const highlight = (own: string) => own === marked && <span ref={mark} aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-full rounded-xl bg-accent ease-spring" />
  const slot = (content: SideNavProps["header"]) => (typeof content === "function" ? content(rail) : content)

  function inside(item: NavItem) {
    return (
      <>
        {highlight(item.id)}
        <span aria-hidden="true" className="relative grid size-5 shrink-0 place-items-center [&>svg]:size-5">
          {item.icon}
          {!!item.badge && <span className={cn("absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-card transition-[scale] duration-200 ease-out motion-reduce:transition-none", !rail && "scale-0")} />}
        </span>
        <span className={cn("min-w-0 flex-1 truncate", fade, rail && "opacity-0")}>{item.label}</span>
        <Badge count={item.badge} className={cn(fade, rail && "opacity-0")} />
      </>
    )
  }

  return (
    <div {...props} ref={root} className={cn("@container h-full w-full min-w-0 text-foreground", className)}>
      <div className="flex h-full flex-col @md:flex-row">
        <div ref={bar} className="flex shrink-0 items-center gap-1 px-2 pt-2 @md:hidden">
          <button
            ref={menu}
            type="button"
            aria-label={menuText}
            aria-haspopup="dialog"
            onClick={() => {
              dialog.current!.showModal()
              setDrawer(true)
            }}
            className="grid size-11 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-xl outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5"><path d="M4 8h16M4 16h10" /></svg>
          </button>
          <span className="min-w-0 truncate font-medium">{page?.label}</span>
        </div>

        {/* One nav for both places, so what the header keeps is never lost: a plain box beside the page, or a modal drawer once it is opened. */}
        <dialog
          ref={dialog}
          role={drawer ? undefined : "none"}
          aria-label={drawer ? label : undefined}
          onClick={(event) => event.target === event.currentTarget && dialog.current!.close()}
          onClose={() => {
            setDrawer(false)
            // Safari does not focus a clicked button, so it cannot give the focus back.
            menu.current!.focus({ preventScroll: true })
          }}
          className={cn(
            "fixed inset-y-0 right-auto left-0 z-40 m-0 hidden h-dvh max-h-none w-[min(19rem,calc(100%-3rem))] max-w-none shrink-0 overscroll-contain border-0 bg-transparent p-2 text-inherit outline-none open:flex",
            "-translate-x-full transition-[translate,overlay,display] transition-discrete duration-300 ease-out open:translate-x-0 starting:open:-translate-x-full motion-reduce:transition-none",
            "backdrop:bg-black/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:backdrop:bg-black/40 starting:open:backdrop:bg-black/0",
            "@md:static @md:flex @md:h-full @md:w-auto @md:translate-x-0 @md:transition-none",
          )}
        >
          <div
            onPointerOver={(event) => event.pointerType !== "touch" && tell(event.target)}
            onPointerLeave={() => tell(null)}
            onFocus={(event) => event.target.matches(":focus-visible") && tell(event.target)}
            onBlur={() => tell(null)}
            onKeyDown={(event) => event.key === "Escape" && tell(null)}
            className={cn(
              "flex min-h-0 w-full flex-col overflow-hidden rounded-3xl bg-card shadow-md ring-1 shadow-black/5 ring-border",
              // The width it starts with is simply there. Only a press moves it.
              picked !== undefined && "transition-[width] duration-300 ease-out motion-reduce:transition-none",
              collapsed ? "@md:w-16" : "@md:w-52 @2xl:w-60",
            )}
          >
            {header && <div className="shrink-0 px-2.5 pt-2.5">{slot(header)}</div>}
            <nav aria-label={label} className="flex min-h-0 flex-1 flex-col">
              <div ref={list} onScroll={() => tell(null)} className={cn("isolate min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-2.5", rail && "[scrollbar-width:none]")}>
                {sections.map((section, at) => (
                  <div key={section.label ?? at} className={cn(at > 0 && "mt-3")}>
                    {section.label && (
                      <div className="relative flex h-8 items-center px-3">
                        <p id={`${id}${at}`} className={cn("truncate text-xs font-medium text-muted-foreground", fade, rail && "opacity-0")}>{section.label}</p>
                        <span aria-hidden="true" className={cn("absolute inset-x-3 h-px bg-border", fade, !rail && "opacity-0")} />
                      </div>
                    )}
                    <ul aria-labelledby={section.label && `${id}${at}`} className="space-y-0.5">
                      {section.items.map((item) => {
                        if (!item.items) {
                          return (
                            <li key={item.id}>
                              <a href={item.href} data-row={item.id} data-tip={item.label} aria-current={item.id === current ? "page" : undefined} onClick={(event) => follow(event, item.id)} className={cn(row, "h-10")}>
                                {inside(item)}
                              </a>
                            </li>
                          )
                        }
                        const open = !rail && !!unfolded[item.id]
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              data-row={item.id}
                              data-tip={item.label}
                              aria-expanded={open}
                              aria-controls={`${id}-${item.id}`}
                              aria-current={marked === item.id || undefined}
                              onClick={() => {
                                setUnfolded({ ...unfolded, [item.id]: !open })
                                // There is no room for them on a rail, so it opens first.
                                if (rail) collapse(false)
                              }}
                              className={cn(row, "h-10")}
                            >
                              {inside(item)}
                              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={cn("size-3.5 shrink-0 transition-[rotate,opacity] duration-200 ease-out motion-reduce:transition-none", open && "rotate-90", rail && "opacity-0")}>
                                <path d="m9 6 6 6-6 6" />
                              </svg>
                            </button>
                            <div id={`${id}-${item.id}`} inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
                              {/* Cut off only while it moves, so the mark can slide in and out of it afterwards. */}
                              <div className={cn("min-h-0", open ? "overflow-visible [transition:overflow_0s_300ms_allow-discrete]" : "overflow-hidden")}>
                                <ul className="relative space-y-0.5 pt-0.5 before:absolute before:inset-y-1.5 before:left-[1.3125rem] before:w-px before:bg-border">
                                  {item.items.map((child) => (
                                    <li key={child.id}>
                                      <a href={child.href} data-row={child.id} aria-current={child.id === current ? "page" : undefined} onClick={(event) => follow(event, child.id)} className={cn(row, "h-9 pl-11")}>
                                        {highlight(child.id)}
                                        <span className="min-w-0 flex-1 truncate">{child.label}</span>
                                        <Badge count={child.badge} />
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </nav>
            <div className="shrink-0 space-y-1 border-t border-border p-2.5">
              {slot(footer)}
              <button
                type="button"
                data-tip={expandText}
                onClick={() => (narrow ? dialog.current!.close() : collapse(!collapsed))}
                className={cn(row, "h-10 hover:bg-accent/60")}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0">
                  <path d="M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM9.5 4v16" />
                  <path d="m16 9.5-2.5 2.5 2.5 2.5" className={cn("origin-[14.75px_12px] transition-[rotate] duration-300 ease-out motion-reduce:transition-none", rail && "rotate-180")} />
                </svg>
                <span className={cn("min-w-0 flex-1 truncate", fade, rail && "opacity-0")}>{narrow ? closeText : rail ? expandText : collapseText}</span>
              </button>
            </div>
          </div>
          <div
            ref={tip}
            popover="manual"
            aria-hidden="true"
            className="pointer-events-none fixed inset-auto top-0 left-0 m-0 max-w-60 truncate rounded-lg border-0 bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground shadow-lg shadow-black/10 transition-[translate,opacity] duration-200 ease-out starting:opacity-0 motion-reduce:transition-none"
          />
        </dialog>

        <div ref={content} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}
