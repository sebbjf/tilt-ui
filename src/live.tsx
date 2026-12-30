// A live demo on a panel, with the way to its docs under it. The landing and the gallery share it.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { catalog } from './catalog'
import { Icon } from './ui'

/** With `lazy`, the demo only starts once it is near the screen, so a page can hold all of them. */
/** `children` stands in for the demo where a page wires the component its own way. */
export function Live({ name, className, lazy, children }: { name: string; className?: string; lazy?: boolean; children?: ReactNode }) {
  const { title, fails, Demo } = catalog[name]!
  const stage = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(!lazy)

  useEffect(() => {
    if (seen) return
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting && setSeen(true), { rootMargin: '300px' })
    observer.observe(stage.current!)
    return () => observer.disconnect()
  }, [seen])

  return (
    <div className={cn('flex min-w-0 flex-col rounded-3xl bg-panel p-1.5', className)}>
      {/* A container, like the panel on a docs page: wide demos measure themselves against it. */}
      <div ref={stage} className={cn('@container flex flex-1 flex-col justify-center overflow-clip rounded-[1.125rem] bg-card p-4', lazy && 'min-h-72')}>{seen && (children ?? <Demo />)}</div>
      <a href={`/${name}`} className="group flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3">
        <span className="font-medium tracking-tight">{title}</span>
        <span className="flex items-center gap-1.5 text-right text-sm text-muted-foreground">
          {!fails ? 'Docs' : `If it fails: ${fails.toLowerCase()}`}
          <Icon path="m9 6 6 6-6 6" className="size-3.5 shrink-0 transition-[translate] duration-200 ease-out group-hover:translate-x-0.5" />
        </span>
      </a>
    </div>
  )
}
