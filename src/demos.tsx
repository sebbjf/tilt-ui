// The six components at work, each with a pretend server.
import { useEffect, useRef, useState } from 'react'
import { ActionButton } from '@/components/ui/action-button'
import { FileQueue } from '@/components/ui/file-queue'
import { HoldButton } from '@/components/ui/hold-button'
import { MultiSelect } from '@/components/ui/multi-select'
import { UndoList } from '@/components/ui/undo-list'
import { request, sampleFiles, upload } from './fake-server'
import { buttonClass, Icon } from './ui'

export function SaveDemo({ action = request }: { action?: () => unknown }) {
  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium">
        Display name
        <input defaultValue="Ada Moreno" autoComplete="off" className="mt-1.5 block h-10 w-full rounded-lg border border-input bg-card shadow-xs px-3 text-base font-normal outline-none transition-[box-shadow,border-color] duration-200 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 pointer-coarse:h-11 md:text-sm" />
      </label>
      <ActionButton action={action} pendingText="Saving" successText="Saved" errorText="Try again" className="w-full">
        Save changes
      </ActionButton>
    </div>
  )
}

export function HoldDemo() {
  const [deleted, setDeleted] = useState(false)
  return (
    <div className="flex min-h-10 items-center justify-between gap-4">
      <div className="min-w-0 text-sm">
        <p className={deleted ? 'truncate font-medium line-through opacity-60' : 'truncate font-medium'}>acme-website</p>
        <p className="text-muted-foreground">{deleted ? 'Deleted' : '14 deployments'}</p>
      </div>
      {deleted ? (
        <button type="button" className={buttonClass} onClick={() => setDeleted(false)}>Restore</button>
      ) : (
        <HoldButton
          className="shrink-0"
          holdText="Keep holding"
          hintText="Hold to delete"
          pendingText="Deleting"
          confirmedText="Deleted"
          onConfirm={async () => {
            await request()
            setDeleted(true)
          }}
        >
          Delete
        </HoldButton>
      )}
    </div>
  )
}

const people = ['Ada Moreno', 'Bruno Salas', 'Chiara Conti', 'Dafne Ruiz', 'Émile Laurent', 'Farah Aziz', 'Goran Ilić', 'Hana Sato']

function findPeople(query: string) {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  return people.filter((p) => fold(p).includes(fold(query))).map((p) => ({ value: p, label: p }))
}

export const searchPeople = (query: string) => request().then(() => findPeople(query))

export function SearchDemo() {
  return <MultiSelect label="Reviewers" placeholder="Search people…" loadOptions={searchPeople} max={4} />
}

export const mail = [
  { id: '1', title: 'Invoice 1042', description: 'Billing', icon: <Icon path="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" /> },
  { id: '2', title: 'Trip to Lisbon', description: 'Bookings', icon: <Icon path="M3 11l18-7-7 17-3-7z" /> },
  { id: '3', title: 'Notes from Tuesday', description: 'Hana Sato', icon: <Icon path="M5 4h14v16H5zM9 9h6M9 13h4" /> },
  { id: '4', title: 'Parcel on its way', description: 'Deliveries', icon: <Icon path="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" /> },
  { id: '5', title: 'Lunch on Friday?', description: 'Bruno Salas', icon: <Icon path="M4 5h16v11H9l-5 4z" /> },
  { id: '6', title: 'Rent receipt', description: 'Goran Ilić', icon: <Icon path="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" /> },
  { id: '7', title: 'Photos from the lake', description: 'Dafne Ruiz', icon: <Icon path="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4" /> },
]

export function UndoDemo() {
  // Keeps its height, so the panel around it does not move as rows leave.
  return <div className="min-h-80"><UndoList label="Inbox" defaultItems={mail.filter(({ id }) => id !== '3' && id !== '4' && id !== '7')} onCommit={request} emptyText="Inbox empty" /></div>
}

/** With `auto`, the sample files start on their own when the demo is first seen. */
export function FilesDemo({ auto = false }: { auto?: boolean }) {
  const root = useRef<HTMLDivElement>(null)

  function addSamples() {
    const input = root.current!.querySelector<HTMLInputElement>('input[type=file]')!
    input.files = sampleFiles()
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  useEffect(() => {
    if (!auto) return
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return
      seen.disconnect()
      addSamples()
    }, { threshold: 0.6 })
    seen.observe(root.current!)
    return () => seen.disconnect()
  }, [auto])

  return (
    <div ref={root}>
      <FileQueue upload={upload} maxSize={20 * 1024 * 1024} description="or drop or paste them here. Nothing leaves your browser." />
      {!auto && (
        <button type="button" onClick={addSamples} className="mt-1.5 rounded py-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Try it with sample files
        </button>
      )}
    </div>
  )
}
