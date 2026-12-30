// The release app. Over it, what breaks its server; under it, what changes the tokens it reads.
import { useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { ReleaseApp } from './release-app'
import { art, buttonClass, Icon, ServerTabs } from './ui'

const accents: Record<string, string | null> = { Neutral: null, Green: '#15803d', Violet: '#7c3aed', Rose: '#e11d48', Blue: '#1d4ed8' }
const radii: Record<string, number> = { None: 0, Small: 0.5, Medium: 1, Large: 1.6 }

/** `start` lines its controls up with a heading on the left. */
export function Stage({ start }: { start?: boolean }) {
  const [accent, setAccent] = useState('Neutral')
  const [radius, setRadius] = useState('Medium')
  // Follows the page until someone picks one here.
  const [scheme, setScheme] = useState<'light' | 'dark'>()
  const stage = useRef<HTMLDivElement>(null)

  const color = accents[accent]
  const k = radii[radius]!
  const tokens = {
    colorScheme: scheme,
    ...(color && { '--color-primary': color, '--color-primary-foreground': '#fff', '--color-ring': color }),
    '--radius-md': `${6 * k}px`,
    '--radius-lg': `${8 * k}px`,
    '--radius-xl': `${12 * k}px`,
  } as CSSProperties

  return (
    <div>
      <div className={cn('mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm', !start && 'justify-center')}>
        <span aria-hidden="true" className="text-muted-foreground">Server</span>
        <ServerTabs />
      </div>
      {/* Wider than the text around it, like a window, on artwork of its own. */}
      <div style={{ background: art('#1677ff', '#10d68a', '#8b4dff') }} className="relative left-1/2 w-[min(76rem,calc(100vw-1rem))] -translate-x-1/2 rounded-[2rem] p-1.5 sm:p-6 lg:p-10">
        <div ref={stage} style={tokens} className="text-foreground">
          <ReleaseApp />
        </div>
      </div>
      <div className={cn('mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm', !start && 'justify-center')}>
        <p className="text-muted-foreground max-sm:w-full max-sm:text-center">Make it yours:</p>
        <fieldset className="glide flex items-center gap-0.5 rounded-xl bg-secondary p-1 dark:bg-panel">
          <legend className="sr-only">Accent</legend>
          {Object.entries(accents).map(([name, value]) => (
            <label key={name} title={name} className="grid size-8 cursor-pointer place-items-center rounded-lg border border-transparent has-checked:border-border has-checked:bg-card has-checked:shadow-xs transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:size-11">
              <input type="radio" name="accent" aria-label={name} checked={accent === name} onChange={() => setAccent(name)} className="sr-only" />
              <span className="size-4 rounded-[5px] bg-foreground" style={value ? { backgroundColor: value } : undefined} />
            </label>
          ))}
        </fieldset>
        <fieldset className="glide flex items-center gap-0.5 rounded-xl bg-secondary p-1 dark:bg-panel">
          <legend className="sr-only">Corners</legend>
          {Object.entries(radii).map(([name, size]) => (
            <label key={name} title={`${name} corners`} className="grid size-8 cursor-pointer place-items-center rounded-lg border border-transparent has-checked:border-border has-checked:bg-card has-checked:shadow-xs text-muted-foreground transition-colors has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:size-11">
              <input type="radio" name="radius" aria-label={`${name} corners`} checked={radius === name} onChange={() => setRadius(name)} className="sr-only" />
              <span className="size-3.5 border-t-2 border-l-2 border-current" style={{ borderTopLeftRadius: size * 7 }} />
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          aria-label="Light or dark"
          title="Light or dark"
          className={`${buttonClass} w-10 px-0 pointer-coarse:w-11`}
          onClick={() => {
            const probe = getComputedStyle(stage.current!).colorScheme
            const dark = probe === 'dark' || (probe !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
            setScheme(dark ? 'light' : 'dark')
          }}
        >
          <Icon path="M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18" />
        </button>
      </div>
    </div>
  )
}
