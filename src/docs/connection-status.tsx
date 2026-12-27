import { type ComponentProps, type ReactNode, useState } from 'react'
import { ConnectionStatus, type ConnectionStatusProps } from '@/components/ui/connection-status'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

/** A small window with a plug to pull. The pill stays inside it instead of over the page. */
function Window({ children, cut, onCut }: { children: ReactNode; cut: boolean; onCut: (cut: boolean) => void }) {
  return (
    <div className="relative flex min-h-52 flex-col items-center justify-end overflow-hidden rounded-xl border bg-card p-4 pt-20 text-sm shadow-xs">
      {children}
      <p className="mb-auto text-center text-pretty text-muted-foreground">{cut ? 'The connection is down.' : 'Everything is connected.'}</p>
      <button type="button" onClick={() => onCut(!cut)} className="h-10 cursor-pointer rounded-lg border border-input bg-card px-4 font-medium shadow-xs transition-[scale,background-color] duration-150 hover:bg-accent active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11">
        {cut ? 'Plug it back in' : 'Pull the plug'}
      </button>
    </div>
  )
}

function Demo() {
  const [cut, setCut] = useState(false)
  return (
    <Window cut={cut} onCut={setCut}>
      <ConnectionStatus offline={cut} onCheck={() => request().then(() => setCut(false))} delay={300} className="absolute" />
    </Window>
  )
}

function Quiet() {
  const [cut, setCut] = useState(false)
  return (
    <Window cut={cut} onCut={setCut}>
      <ConnectionStatus offline={cut} delay={300} className="absolute" />
    </Window>
  )
}

function Words() {
  const [cut, setCut] = useState(false)
  return (
    <Window cut={cut} onCut={setCut}>
      <ConnectionStatus
        offline={cut}
        onCheck={() => request().then(() => setCut(false))}
        delay={300}
        offlineText="Live scores paused"
        waitText={(seconds) => `Back in ${seconds} s, we hope`}
        onlineText="Live again"
        className="absolute"
      />
    </Window>
  )
}

const props: Props<ConnectionStatusProps, ComponentProps<'div'>> = {
  offline: { type: 'boolean', text: 'Whether it is down, for a socket or a server your app already watches. It then shows until this turns false. Left out, the browser decides.' },
  onCheck: { type: '(signal) => unknown', text: 'Asks your server whether it is there. Rejecting means not yet, and so does taking over 10 seconds. It waits 5 s, then 10, 20, 40 and 60 between tries.' },
  delay: { type: 'number', default: '1000', text: 'How long it has to be down before it shows, in ms.' },
  offlineText: { type: 'string', default: '"You’re offline"', text: 'Shown while it is down.' },
  waitText: { type: '(seconds) => string', default: '"Trying again in 5 s"', text: 'The countdown to the next try.' },
  checkingText: { type: 'string', default: '"Checking…"', text: 'Shown during a try.' },
  retryText: { type: 'string', default: '"Try now"', text: 'The button that skips the countdown.' },
  onlineText: { type: 'string', default: '"Back online"', text: 'Shown for a moment when it is back.' },
  className: { type: 'string', text: 'It floats at the top of the window. Use absolute to keep it inside a panel, or bottom-4 top-auto to move it down.' },
}

export const doc: Doc = {
  group: 'Feedback',
  title: 'Connection status',
  icon: 'M12 19.5v.01M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 14 0M2 8.5a15 15 0 0 1 20 0',
  text: 'A small pill that says when the connection is gone, and when it is back. Pull the plug and wait, or press Try now.',
  waits: 'Ignores short drops',
  fails: 'Tries again, less and less often',
  code: `<ConnectionStatus
  onCheck={async (signal) => {
    const response = await fetch("/health", { signal })
    if (!response.ok) throw new Error("Not yet")
  }}
/>`,
  Demo,
  props,
  rest: 'It also takes the props of a div. Put one near the root of your app.',
  examples: [
    { title: 'Without a server to ask', text: 'Leave onCheck out and it follows the browser, with no countdown.', code: '<ConnectionStatus />', Demo: Quiet },
    { title: 'Your own signal', text: 'Follow a socket instead of the browser, and name what stopped.', code: 'offline={!socket.connected}\nofflineText="Live scores paused"\nonlineText="Live again"', Demo: Words },
  ],
}
