// The featured components as a hand of cards. The open one stands straight in front and the rest fan out behind it. It moves on by itself until someone reaches for it.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { catalog, featured } from './catalog'
import { Icon } from './ui'

const colors: Record<string, string> = { 'photo-folder': 'var(--sticker-yellow)', 'nest-switch': 'var(--sticker-blue)', 'prompt-box': 'var(--sticker-violet)', 'hold-button': 'var(--sticker-pink)', 'status-pill': 'var(--sticker-lime)', 'file-queue': 'var(--sticker-green)' }

export function Showcase() {
  const [index, setIndex] = useState(0)
  const [auto, setAuto] = useState(true)
  const [seen, setSeen] = useState(true)
  const root = useRef<HTMLElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const stop = () => setAuto(false)

  // It waits while nobody can see it.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting))
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [])

  // On small screens the names are one row that scrolls, and the open one stays in the middle.
  useEffect(() => {
    const row = strip.current!
    const pill = row.children[index] as HTMLElement
    row.scrollTo({ left: pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2 })
  }, [index])

  return (
    <section ref={root} aria-label="The components, one at a time" className="group/show mx-auto w-full max-w-5xl">
      <div data-hold className="relative isolate mx-auto w-full max-w-[29rem] [--step:5%] @3xl:[--step:56%]">
        {featured.map((name, i) => {
          const { title, Demo, dare } = catalog[name]!
          // How far it is from the open one, the short way round: from -3 to 2.
          const at = ((i - index + featured.length * 1.5) % featured.length) - featured.length / 2
          const open = at === 0
          return (
            <div
              key={name}
              style={{ '--at': at, '--far': Math.abs(at), zIndex: 10 - Math.abs(at), backgroundColor: colors[name] } as CSSProperties}
              className={cn(
                'rounded-[2.25rem] p-2.5 text-neutral-950 shadow-float [rotate:calc(var(--at)*6deg)] [scale:calc(1-var(--far)*0.1)] [translate:calc(var(--at)*var(--step))_calc(var(--far)*1rem-var(--lift,0rem))] motion-safe:transition-[rotate,scale,translate,opacity] motion-safe:duration-700 motion-safe:ease-spring',
                open ? 'relative' : 'absolute inset-0 hover:[--lift:1rem]',
                Math.abs(at) > 2 && 'opacity-0',
              )}
            >
              <div inert={!open} onPointerDown={stop} onFocus={stop}>
                <div className="flex h-[22.5rem] overflow-y-auto rounded-[1.75rem] bg-card px-5 py-3 text-foreground">
                  {/* Only those in view are running. */}
                  <div className="m-auto w-full max-w-sm">{Math.abs(at) < 3 && <Demo />}</div>
                </div>
                <div className="flex min-h-12 items-center justify-between gap-4 pt-2.5 pl-3">
                  <p className="text-sm leading-snug font-semibold text-balance sm:text-base">{dare}</p>
                  <a href={`/${name}`} className={cn('group inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-neutral-950 px-4 text-sm font-semibold text-white transition-opacity duration-300 pointer-coarse:h-11', !open && 'opacity-0')}>
                    {title} docs
                    <Icon path="M7 17 17 7M8 7h9v9" className="transition-[translate] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              </div>
              {/* A shortcut for the pointer. The names below do the same for the keyboard. */}
              {!open && <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => { setIndex(i); stop() }} className="absolute inset-0 rounded-[inherit]" />}
            </div>
          )
        })}
      </div>

      <nav aria-label="Components" className="relative z-20 mt-6 flex items-center justify-center gap-2 lg:mt-8">
        <div ref={strip} data-hold className="relative -ml-4 flex min-w-0 gap-2 overflow-x-auto py-2 pr-2 pl-4 [scrollbar-width:none] max-lg:mask-r-from-[calc(100%-2rem)] motion-safe:scroll-smooth lg:ml-0 lg:overflow-visible lg:p-0">
          {featured.map((key, i) => (
            <button
              key={key}
              type="button"
              aria-current={i === index || undefined}
              onClick={() => { setIndex(i); stop() }}
              style={i === index ? { backgroundColor: colors[key] } : undefined}
              className="relative flex h-10 shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-full bg-panel px-4 text-sm font-semibold transition-[translate,background-color] duration-500 ease-spring hover:-translate-y-0.5 aria-[current]:text-neutral-950 pointer-coarse:h-11"
            >
              {i !== index && <span aria-hidden="true" style={{ backgroundColor: colors[key] }} className="size-2.5 rounded-full" />}
              {i === index && <Icon path={catalog[key]!.icon} className="drawn" />}
              {catalog[key]!.title}
              {/* This line is the timer. With reduced motion it is gone, and so is the moving on. */}
              {i === index && auto && (
                <span aria-hidden="true" onAnimationEnd={() => setIndex((i + 1) % featured.length)} className="absolute inset-x-0 bottom-0 h-1 origin-left animate-undo-countdown bg-neutral-950/35 [animation-direction:reverse] [animation-duration:6s] group-has-[[data-hold]:hover,[data-hold]:focus-within]/show:[animation-play-state:paused] motion-reduce:hidden" style={seen ? undefined : { animationPlayState: 'paused' }} />
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={auto ? 'Pause' : 'Play'}
          title={auto ? 'Pause' : 'Play'}
          onClick={() => setAuto(!auto)}
          className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-panel hover:text-foreground motion-reduce:hidden pointer-coarse:size-11"
        >
          <Icon path={auto ? 'M9 6v12M15 6v12' : 'M8 5.500v13l10-6.500z'} />
        </button>
      </nav>
    </section>
  )
}
