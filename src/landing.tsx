// The landing's own demos: two buttons pressed the same, and three components on a server that fails.
import { useState, type ReactNode } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { AutosaveField } from '@/components/ui/autosave-field'
import { UndoList } from '@/components/ui/undo-list'
import { cn } from '@/lib/utils'
import { mail, SaveDemo } from './demos'
import { networks, respond } from './fake-server'
import { Live } from './live'
import { buttonClass, Highlight, StateChip, states, Tabs } from './ui'

const slow = () => new Promise((done) => setTimeout(done, 2000))

function Side({ title, code, added, state, children }: { title: string; code: string; added?: boolean; state: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-3xl bg-panel p-1.5">
      <p className="px-3.5 py-3 text-lg font-medium tracking-tight">{title}</p>
      <div className="flex flex-1 flex-col items-center gap-5 rounded-[1.125rem] bg-card px-4 py-9">
        {/* The point of the two: the same presses, another count. */}
        <p role="status" className="flex h-7 items-center tabular-nums">{state}</p>
        {children}
      </div>
      <pre tabIndex={0} className="mt-1.5 overflow-x-auto rounded-[1.125rem] bg-[oklch(0.18_0.005_286)] px-3.5 py-3 font-mono text-[0.8125rem] leading-6 text-[oklch(0.95_0_0)] [scrollbar-width:none]">
        <code className={cn('block border-l-2 pl-3', added ? 'border-success' : 'border-destructive')}><Highlight code={code} /></code>
      </pre>
    </div>
  )
}

export function Compare() {
  const [plain, setPlain] = useState(0)
  const [tilt, setTilt] = useState(0)
  const [waiting, setWaiting] = useState(false)
  const idle = <span className="text-sm text-muted-foreground">Nothing sent yet</span>
  return (
    <div className="grid gap-3 @2xl:grid-cols-2">
      <Side
        title="What an agent writes first"
        code={'<button onClick={placeOrder}>\n  Place order\n</button>'}
        // Keyed by the count, so each new one comes in instead of changing in place.
        state={plain > 1 ? <StateChip key={plain} state="failed">{plain} orders sent</StateChip> : plain ? <StateChip state="waiting">1 order sent, no sign of it</StateChip> : idle}
      >
        <button type="button" className={cn(buttonClass, 'h-12 w-48')} onClick={() => setPlain((sent) => sent + 1)}>Place order</button>
      </Side>
      <Side
        title="The same, with Tilt"
        added
        code={'<ActionButton action={placeOrder}>\n  Place order\n</ActionButton>'}
        state={waiting ? <StateChip key="waiting" state="waiting">1 order sent, more presses ignored</StateChip> : tilt ? <StateChip key="done" state="done">1 order sent</StateChip> : idle}
      >
        <ActionButton
          className="h-12 w-48"
          pendingText="Placing"
          successText="Ordered"
          resetAfter={Infinity}
          action={async () => {
            setTilt((sent) => sent + 1)
            setWaiting(true)
            await slow()
            setWaiting(false)
          }}
        >
          Place order
        </ActionButton>
      </Side>
    </div>
  )
}

/** Three components on a server of their own, failing from the start. The other demos on the page keep theirs. */
export function Failing() {
  const [mode, setMode] = useState('Fails')
  const answer = () => respond(mode)
  // What to expect from each one, only while the server fails. Hidden it keeps its place, so nothing jumps.
  const chip = (state: keyof typeof states, text: string) => <StateChip state={state} className={cn('mb-4', mode !== 'Fails' && 'invisible')}>{text}</StateChip>
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span aria-hidden="true" className="text-muted-foreground">Server for these three</span>
        <Tabs label="Server for these three" options={networks} value={mode} onChange={setMode} />
      </div>
      <div className="grid gap-3 @3xl:grid-cols-[3fr_2fr]">
        <Live name="undo-list" className="@3xl:row-span-2">
          {chip('undone', 'Rows come back')}
          <div className="min-h-[23rem]"><UndoList label="Inbox" defaultItems={mail.slice(0, 5)} onCommit={answer} emptyText="Inbox empty" /></div>
        </Live>
        <Live name="autosave-field">
          {chip('waiting', 'Tries again by itself')}
          <AutosaveField label="Notes for Thursday" defaultValue="Ask Hana about the venue." onSave={answer} />
        </Live>
        <Live name="action-button">
          {chip('failed', 'Press again to retry')}
          <SaveDemo action={answer} />
        </Live>
      </div>
    </>
  )
}
