import { type ComponentProps, useState } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { SideSheet, type SideSheetProps } from '@/components/ui/side-sheet'
import { request } from '../fake-server'
import { buttonClass } from '../ui'
import type { Doc, Props } from './types'

type Order = { number: string; who: string; total: string; lines: [name: string, price: string][]; sent: string }

const orders: Order[] = [
  { number: 'Order 1042', who: 'Hana', total: '€84', sent: 'Leaves tomorrow morning', lines: [['Linen notebook', '€24'], ['Desk lamp', '€60']] },
  { number: 'Order 1041', who: 'Goran', total: '€36', sent: 'Arrived on Tuesday', lines: [['Coffee beans, 1 kg', '€28'], ['Paper filters', '€8']] },
  { number: 'Order 1040', who: 'Farah', total: '€120', sent: 'On its way to Porto', lines: [['Wool blanket', '€120']] },
]

function Orders() {
  const [open, setOpen] = useState(false)
  // Kept after closing, so the sheet does not go blank on its way out.
  const [order, setOrder] = useState(orders[0]!)
  return (
    <>
      <ul className="divide-y overflow-hidden rounded-3xl bg-card text-sm shadow-md ring-1 shadow-black/5 ring-border">
        {orders.map((one) => (
          <li key={one.number}>
            <button type="button" onClick={() => { setOrder(one); setOpen(true) }} className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left outline-none transition-colors hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span><span className="font-medium">{one.number}</span> <span className="text-muted-foreground">{one.who}</span></span>
              <span className="tabular-nums">{one.total}</span>
            </button>
          </li>
        ))}
      </ul>
      <SideSheet
        open={open}
        onOpenChange={setOpen}
        title={order.number}
        description={`From ${order.who}`}
        load={() => request().then(() => order)}
        footer={<button type="button" onClick={() => setOpen(false)} className={`${buttonClass} w-full`}>Done</button>}
      >
        {({ lines, total, sent }) => (
          <div className="space-y-6">
            <dl className="space-y-3">
              {lines.map(([name, price]) => <div key={name} className="flex justify-between gap-4"><dt>{name}</dt><dd className="tabular-nums">{price}</dd></div>)}
              <div className="flex justify-between gap-4 border-t pt-3 font-medium"><dt>Total</dt><dd className="tabular-nums">{total}</dd></div>
            </dl>
            <div>
              <p className="text-muted-foreground">Delivery</p>
              <p className="mt-1 font-medium">{sent}</p>
            </div>
          </div>
        )}
      </SideSheet>
    </>
  )
}

function Edit() {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState('Ring the second bell.')
  const [note, setNote] = useState(saved)
  return (
    <div className="text-center text-sm">
      <p className="mb-4 text-muted-foreground wrap-anywhere">{saved || 'No note yet'}</p>
      <button type="button" className={buttonClass} onClick={() => { setNote(saved); setOpen(true) }}>Edit the note</button>
      <SideSheet
        open={open}
        onOpenChange={setOpen}
        dirty={note !== saved}
        title="Delivery note"
        description="For whoever brings the parcel."
        footer={
          <ActionButton
            className="w-full"
            pendingText="Saving"
            successText="Saved"
            errorText="Try again"
            action={async () => {
              await request()
              setSaved(note)
              setOpen(false)
            }}
          >
            Save
          </ActionButton>
        }
      >
        <label className="block font-medium">
          Note
          <textarea value={note} onChange={(event) => setNote(event.currentTarget.value)} rows={5} className="mt-1.5 block w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 md:text-sm" />
        </label>
      </SideSheet>
    </div>
  )
}

function Plain() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex justify-center">
      <button type="button" className={buttonClass} onClick={() => setOpen(true)}>What’s new</button>
      <SideSheet open={open} onOpenChange={setOpen} title="What’s new" className="sm:w-80">
        <ul className="space-y-4">
          <li><p className="font-medium">Faster search</p><p className="mt-0.5 text-muted-foreground">Results come up as you type.</p></li>
          <li><p className="font-medium">Shared folders</p><p className="mt-0.5 text-muted-foreground">Give the whole team a place for its files.</p></li>
        </ul>
      </SideSheet>
    </div>
  )
}

const props: Props<SideSheetProps, ComponentProps<'dialog'>> = {
  open: { type: 'boolean', required: true, text: 'Whether it is there.' },
  onOpenChange: { type: '(open) => void', required: true, text: 'Called with false when someone asks to leave: the cross, Escape, a press outside or a drag down.' },
  title: { type: 'ReactNode', required: true, text: 'The heading, and its name for screen readers. Keep it while it closes, or it goes blank on the way out.' },
  description: { type: 'ReactNode', text: 'A line under the title.' },
  children: { type: 'ReactNode | (data) => ReactNode', required: true, text: 'What it shows. With load, a function that gets what was loaded. Without it, the content stays mounted between visits: give it a key to start over.' },
  load: { type: '(signal) => Promise<data>', text: 'Runs every time it opens. If it rejects it is tried once more, and then the sheet offers to try again.' },
  footer: { type: 'ReactNode', text: 'Stays in view under the body. It waits, dimmed, until the content is there.' },
  dirty: { type: 'boolean', default: 'false', text: 'There is something to lose, so leaving asks first.' },
  closeText: { type: 'string', default: '"Close"', text: 'Names the cross for screen readers.' },
  dirtyText: { type: 'string', default: '"Leave without saving?"', text: 'The question.' },
  keepText: { type: 'string', default: '"Keep editing"', text: 'The answer that stays. It has the focus.' },
  discardText: { type: 'string', default: '"Discard"', text: 'The answer that leaves.' },
  loadingText: { type: 'string', default: '"Loading"', text: 'For screen readers.' },
  errorText: { type: 'string', default: '"Couldn’t load it."', text: 'Shown in the body with a way to try again.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after that.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Side sheet',
  icon: 'M3 4h18v16H3zM14 4v16M17 9h1M17 13h1',
  text: 'The details of a row, next to the page it came from. On a phone it comes up from the bottom, and you can throw it back down.',
  waits: 'Holds the place',
  fails: 'Offers to try again',
  undone: 'Asks before losing changes',
  keys: [['Esc', 'Closes it, or asks first']],
  code: `<SideSheet
  open={open}
  onOpenChange={setOpen}
  title={order.number}
  load={(signal) => getOrder(order.id, { signal })}
  footer={<Button onClick={send}>Send</Button>}
>
  {(details) => <OrderDetails {...details} />}
</SideSheet>`,
  Demo: Orders,
  props,
  rest: 'It also takes the props of a dialog, such as className for another width.',
  examples: [
    { title: 'Something to lose', text: 'Change the note and try to leave. The question comes up in the sheet itself, and Escape goes back to writing.', code: 'dirty={note !== saved}', Demo: Edit },
    { title: 'Nothing to load', text: 'Put anything in it, and make it as wide as you like.', code: 'className="sm:w-80"', Demo: Plain },
  ],
}
