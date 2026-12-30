// Page-only pieces. The library itself lives in components/ui.
import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { cn } from '@/lib/utils'
import { getNetwork, networks, onNetwork, setNetwork } from './fake-server'

export function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn('size-4 shrink-0', className)}>
      <path d={path} pathLength={1} />
    </svg>
  )
}

export const outcomes = {
  waiting: 'M21 12a9 9 0 1 1-6.2-8.56',
  done: 'M20 6 9 17l-5-5',
  failed: 'M18 6 6 18M6 6l12 12',
  undone: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
}

// One colour per state, the same everywhere: the headline sets the code and the landing's demos follow it.
export const states = {
  waiting: { color: 'var(--sticker-violet)', icon: outcomes.waiting },
  failed: { color: 'var(--sticker-pink)', icon: outcomes.failed },
  undone: { color: 'var(--sticker-yellow)', icon: outcomes.undone },
  done: { color: 'var(--sticker-green)', icon: outcomes.done },
}

/** A small sticker. Its words and icon say the state too, not only the colour. */
export function StateChip({ state, children, className }: { state: keyof typeof states; children: ReactNode; className?: string }) {
  const { color, icon } = states[state]
  return (
    <span style={{ backgroundColor: color }} className={cn('inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-neutral-950 transition-[opacity,translate,filter] duration-300 ease-out starting:translate-y-1 starting:opacity-0 starting:blur-[2px] motion-reduce:transition-none', className)}>
      <Icon path={icon} className="size-3.5 stroke-3" />
      {children}
    </span>
  )
}

// Artwork behind an app. Washed into the page's own colour: soft in both themes, and still apart from the app on it.
const soft = (color: string, amount = 45) => `color-mix(in oklab, ${color} ${amount}%, var(--color-background))`
export const art = (one: string, two: string, three: string) =>
  `radial-gradient(90% 80% at 8% 0%, ${soft(one)}, transparent 65%), radial-gradient(70% 90% at 100% 40%, ${soft(two)}, transparent 65%), radial-gradient(60% 60% at 45% 100%, ${soft(three, 35)}, transparent 70%), ${soft(one, 18)}`

export const buttonClass =
  'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-input bg-card px-3.5 text-sm font-medium shadow-xs transition-[scale,box-shadow,background-color] duration-150 ease-out hover:bg-accent active:shadow-none motion-safe:active:scale-[0.97] pointer-coarse:h-11'

function toggleTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  try {
    localStorage.setItem('theme', root.dataset.theme)
  } catch {
    // Storage can be blocked; the theme still changes for this visit.
  }
}

/** The same change, opening from the middle of the button where the browser can. */
function revealTheme(button: HTMLElement) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return toggleTheme()
  const root = document.documentElement
  const box = button.getBoundingClientRect()
  root.style.setProperty('--x', `${box.x + box.width / 2}px`)
  root.style.setProperty('--y', `${box.y + box.height / 2}px`)
  root.classList.add('theme-reveal')
  document.startViewTransition(toggleTheme).finished.finally(() => root.classList.remove('theme-reveal'))
}

export function ThemeButton() {
  return (
    <button type="button" aria-label="Change theme" onClick={(event) => revealTheme(event.currentTarget)} className="group grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground pointer-coarse:size-11">
      <Icon className="group-hover:-rotate-[25deg] motion-safe:transition-[rotate] motion-safe:duration-500 motion-safe:ease-spring dark:hidden" path="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      <Icon className="hidden group-hover:rotate-90 motion-safe:transition-[rotate] motion-safe:duration-500 motion-safe:ease-spring dark:block" path="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </button>
  )
}

export const installCommand = (...names: string[]) => `npx shadcn@latest add ${names.map((name) => `${location.origin}/r/${name}.json`).join(' ')}`

/** What stands in for `npx` with each package manager. */
export const runners: Record<string, string> = { npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx', bun: 'bunx' }

export function CopyButton({ text, children, className }: { text: () => string; children: ReactNode; className?: string }) {
  return (
    <ActionButton variant="secondary" action={() => navigator.clipboard.writeText(text())} pendingText="Copying" successText="Copied" errorText="Try again" className={className}>
      {children}
    </ActionButton>
  )
}

export function Command({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-card p-1 pl-3.5 shadow-card">
      <code tabIndex={0} className="min-w-0 flex-1 overflow-x-auto rounded py-1 font-mono text-[0.8125rem] whitespace-nowrap [scrollbar-width:none]">{text}</code>
      <CopyButton text={() => text} className="shrink-0">Copy</CopyButton>
    </div>
  )
}

// What each piece of code looks like, and its colour. The first that matches wins.
// ponytail: a regex, not a parser, so a keyword inside JSX text is coloured too. Use Shiki if that ever shows.
const syntax: [RegExp, string][] = [
  [/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/, 'text-[oklch(0.65_0.01_286)]'], // Comments
  [/"(?:\\.|[^"\\\n])*"|(?<!\w)'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/, 'text-[oklch(0.82_0.11_155)]'], // Text
  [/(?<!\w)<\/?[A-Za-z][\w.]*>?|<\/?>|\/>|(?<!=)>(?=\n|$)/, 'text-[oklch(0.8_0.1_300)]'], // Tags
  [/\b(?:import|export|from|default|function|return|const|let|type|interface|extends|if|else|for|of|in|while|switch|case|break|continue|new|typeof|instanceof|as|async|await|try|catch|finally|throw|null|undefined|true|false|void)\b(?![-=])|@[a-z][\w-]*/, 'text-[oklch(0.78_0.13_350)]'], // Keywords
  [/\b[\w-]+(?==["{])|--[\w-]+|\b[\w-]+\??(?=:\s)/, 'text-[oklch(0.83_0.09_75)]'], // Props and keys
  [/\b\w+(?=\()/, 'text-[oklch(0.8_0.1_240)]'], // Calls
  [/\b\d[\w.]*%?/, 'text-[oklch(0.83_0.09_75)]'], // Numbers
]
const anySyntax = new RegExp(syntax.map(([part]) => `(${part.source})`).join('|'), 'g')

/** Colours the TSX and CSS on this page. */
export function Highlight({ code }: { code: string }) {
  const out: ReactNode[] = []
  let end = 0
  for (const match of code.matchAll(anySyntax)) {
    const kind = match.slice(1).findIndex((part) => part !== undefined)
    out.push(code.slice(end, match.index), <span key={match.index} className={syntax[kind]![1]}>{match[0]}</span>)
    end = match.index + match[0].length
  }
  return [...out, code.slice(end)]
}

/** A few choices side by side. */
export function Tabs({ label, options, logos, value, onChange }: { label: string; options: string[]; logos?: Record<string, string>; value: string; onChange: (value: string) => void }) {
  // Its own, so two of the same on a page do not share one choice.
  const name = useId()
  return (
    <fieldset className="glide inline-flex gap-1 rounded-xl bg-secondary p-1 dark:bg-panel">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label key={option} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 sm:px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:border-border has-checked:bg-card has-checked:text-foreground has-checked:shadow-xs has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:py-3">
          <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} className="sr-only" />
          {logos?.[option] && <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-3.5 shrink-0"><path d={logos[option]} /></svg>}
          {option}
        </label>
      ))}
    </fieldset>
  )
}

/** Makes the pretend server slow or broken, for the demos around it. */
export function ServerTabs() {
  const network = useSyncExternalStore(onNetwork, getNetwork, () => networks[0]!)
  // Leaving the page puts it back to working.
  useEffect(() => () => setNetwork(networks[0]!), [])
  return <Tabs label="Server" options={networks} value={network} onChange={setNetwork} />
}

// Initials, not faces: the people in the examples are made up.
const tints: Record<string, string> = { 'Ada Moreno': '#7c3aed', 'Bruno Salas': '#0369a1', 'Hana Sato': '#be185d', 'Goran Ilić': '#15803d', 'Dafne Ruiz': '#4338ca', 'Chiara Greco': '#b45309', 'Farah Nassar': '#0f766e' }

export function Avatar({ name, className = 'size-6 text-[10px]' }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" title={name} style={{ backgroundColor: tints[name] ?? '#52525b' }} className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${className}`}>
      {name.split(' ').map((word) => word[0]).join('')}
    </span>
  )
}
