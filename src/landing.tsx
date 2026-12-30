// What Tilt changes in the code an agent writes: two buttons, pressed the same, with what each one sent.
import { useState, type ReactNode } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { cn } from '@/lib/utils'
import { agentPrompt } from './catalog'
import { AgentPromptButton } from './logos'
import { buttonClass, Highlight } from './ui'

const slow = () => new Promise((done) => setTimeout(done, 2000))

function Side({ title, code, sent, added, children }: { title: string; code: string; sent: number; added?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-3xl bg-panel p-1.5">
      <pre tabIndex={0} className="overflow-x-auto px-3.5 py-3 font-mono text-[0.8125rem] leading-6 [scrollbar-width:none]">
        <code className={cn('block border-l-2 pl-3', added ? 'border-success' : 'border-destructive')}><Highlight code={code} /></code>
      </pre>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[1.125rem] bg-card px-4 py-9">
        {children}
        {/* The point of the two: the same presses, another number. */}
        <p role="status" className="text-sm text-muted-foreground">
          Orders sent: <span key={sent} className={cn('swap inline-block font-semibold tabular-nums', sent > 1 ? 'text-destructive' : 'text-foreground')}>{sent}</span>
        </p>
      </div>
      <p className="px-3.5 py-3 font-medium tracking-tight">{title}</p>
    </div>
  )
}

export function Compare() {
  const [plain, setPlain] = useState(0)
  const [tilt, setTilt] = useState(0)
  return (
    <>
      <div className="grid gap-3 @2xl:grid-cols-2">
        <Side title="What an agent writes first" code={'<button onClick={placeOrder}>\n  Place order\n</button>'} sent={plain}>
          <button type="button" className={cn(buttonClass, 'w-40')} onClick={() => setPlain((sent) => sent + 1)}>Place order</button>
        </Side>
        <Side title="The same, with Tilt" added code={'<ActionButton action={placeOrder}>\n  Place order\n</ActionButton>'} sent={tilt}>
          <ActionButton
            className="w-40"
            pendingText="Placing"
            successText="Ordered"
            resetAfter={Infinity}
            action={() => {
              setTilt((sent) => sent + 1)
              return slow()
            }}
          >
            Place order
          </ActionButton>
        </Side>
      </div>
      <div className="mt-12 flex justify-center">
        <AgentPromptButton text={agentPrompt} />
      </div>
    </>
  )
}
