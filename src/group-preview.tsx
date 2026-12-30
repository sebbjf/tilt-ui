// A small real component for each group card on the landing. Only to look at: the card around it takes the press.
import { AutosaveField } from '@/components/ui/autosave-field'
import { FilterBar } from '@/components/ui/filter-bar'
import { GoalMeter } from '@/components/ui/goal-meter'
import { TaskSteps } from '@/components/ui/task-steps'
import { UndoList } from '@/components/ui/undo-list'
import { HoldDemo, mail } from './demos'
import { request } from './fake-server'

// Fixed values and nothing loads, so six of them cost next to nothing.
const previews: Record<string, () => React.ReactNode> = {
  Actions: () => <HoldDemo />,
  Forms: () => <div className="[zoom:0.85]"><AutosaveField label="Release notes" rows={2} defaultValue="Checkout takes two steps." onSave={request} /></div>,
  // The room it keeps under the rows for Undo is given back.
  Lists: () => <div className="-mb-16"><UndoList label="Inbox" defaultItems={mail.slice(0, 2)} onCommit={request} /></div>,
  Feedback: () => <TaskSteps steps={[{ id: 'build', label: 'Build the site', run: request }, { id: 'live', label: 'Put it online', run: request }]} startText="Publish" />,
  // Drawn smaller, so the whole of it fits.
  Charts: () => <div className="[zoom:0.6]"><GoalMeter label="Sales in March" value={8640} defaultTarget={12_000} elapsed={0.65} /></div>,
  Dashboard: () => <FilterBar label="Filter the tasks" fields={[{ id: 'status', label: 'Status', options: [{ value: 'doing', label: 'In progress' }] }]} defaultValue={[{ field: 'status', values: ['doing'] }]} />,
}

export function GroupPreview({ group }: { group: string }) {
  const Preview = previews[group]
  return (
    <div inert aria-hidden="true" className="@container pointer-events-none isolate flex h-48 flex-col justify-center overflow-hidden rounded-[1.125rem] bg-card p-4 text-left">
      {Preview && <Preview />}
    </div>
  )
}
