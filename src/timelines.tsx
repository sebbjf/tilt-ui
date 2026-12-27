// What happens after the click, drawn as three timelines.
import { cn } from '@/lib/utils'
import { Icon, outcomes } from './ui'

type Step = { at: string; label: string; icon?: string; tone?: 'quiet' | 'busy' | 'failed' | 'done'; /** Share of the width. */ grow: number }

const tones = {
  quiet: 'border border-dashed border-input text-muted-foreground',
  busy: 'bg-secondary text-foreground',
  failed: 'bg-destructive/10 text-destructive',
  done: 'bg-primary text-primary-foreground',
}

const lines: { title: string; text: string; steps: Step[] }[] = [
  {
    title: 'It waits',
    text: 'A quick answer never flashes a spinner. A slow one says what is going on, and a second click does nothing.',
    steps: [
      { at: 'Click', label: 'No change yet', tone: 'quiet', grow: 2 },
      { at: '150 ms', label: 'Saving', icon: outcomes.waiting, tone: 'busy', grow: 5 },
      { at: 'Answer', label: 'Saved', icon: outcomes.done, tone: 'done', grow: 2 },
    ],
  },
  {
    title: 'It fails',
    text: 'The error shows up where it happened, and trying again is one click.',
    steps: [
      { at: 'Click', label: 'Uploading', icon: outcomes.waiting, tone: 'busy', grow: 3 },
      { at: 'Error', label: 'Connection dropped', icon: outcomes.failed, tone: 'failed', grow: 3 },
      { at: 'Retry', label: 'Uploading', icon: outcomes.waiting, tone: 'busy', grow: 3 },
      { at: 'Answer', label: 'Done', icon: outcomes.done, tone: 'done', grow: 2 },
    ],
  },
  {
    title: 'It comes back',
    text: 'Rows leave at once, but nothing is sent until the time to undo is over. If the server says no, they return.',
    steps: [
      { at: 'Click', label: 'Row gone, Undo offered', icon: outcomes.undone, tone: 'busy', grow: 6 },
      { at: '5 s', label: 'Sent', icon: outcomes.done, tone: 'done', grow: 2 },
    ],
  },
]

export function Timelines() {
  return (
    <div className="divide-y border-y">
      {lines.map(({ title, text, steps }) => (
        <div key={title} className="grid items-center gap-x-12 gap-y-6 py-8 @4xl:grid-cols-[18rem_minmax(0,1fr)] @4xl:py-10">
          <div>
            <h3 className="text-lg font-medium tracking-tight">{title}</h3>
            <p className="mt-1.5 max-w-[46ch] text-sm leading-6 text-pretty text-muted-foreground">{text}</p>
          </div>
          <ol className="flex gap-1.5 max-sm:flex-col">
            {steps.map(({ at, label, icon, tone = 'busy', grow }) => (
              <li key={at} style={{ flexGrow: grow }} className="min-w-0 basis-0 max-sm:flex max-sm:basis-auto max-sm:items-center max-sm:gap-3">
                <span className="mb-2 block text-xs text-muted-foreground tabular-nums max-sm:mb-0 max-sm:w-12 max-sm:shrink-0">{at}</span>
                <span className={cn('flex h-12 items-center gap-2 rounded-xl px-3.5 text-sm font-medium max-sm:flex-1', tones[tone])}>
                  {icon && <Icon path={icon} />}
                  <span className="truncate">{label}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
