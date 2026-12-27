import { type ComponentProps, useState } from 'react'
import { ActionMenu } from '@/components/ui/action-menu'
import { DataTable, type DataTableColumn, type DataTableProps, type DataTableRequest } from '@/components/ui/data-table'
import { FilterBar, type Filter } from '@/components/ui/filter-bar'
import { request } from '../fake-server'
import { cn } from '@/lib/utils'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

type Invoice = { id: string; number: string; who: string; amount: number; status: 'Paid' | 'Due' | 'Late'; day: number }

const who = ['Hana', 'Bruno', 'Chiara', 'Ada', 'Goran', 'Farah']
const status = ['Paid', 'Due', 'Paid', 'Late', 'Paid'] as const
// Made up, but the same every time.
const invoices: Invoice[] = Array.from({ length: 43 }, (_, i) => ({
  id: `${1043 - i}`,
  number: `#${1043 - i}`,
  who: who[(i * 5 + Math.floor(i / 6)) % 6]!,
  amount: 40 + ((i * 137) % 860),
  status: status[(i * 3 + Math.floor(i / 5)) % 5]!,
  day: i,
}))
const date = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** What a server would do with it. */
const load = async (rows: Invoice[], { page, pageSize, sort }: DataTableRequest<unknown>) => {
  await request()
  const sorted = sort ? rows.toSorted((a, b) => {
    const [x, y] = [a[sort.column as keyof Invoice], b[sort.column as keyof Invoice]]
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.descending ? -1 : 1)
  }) : rows
  return { rows: sorted.slice((page - 1) * pageSize, page * pageSize), total: rows.length }
}

const marks = { Paid: 'M20 6 9 17l-5-5', Due: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', Late: 'M12 8v5M12 16.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' }

const columns: DataTableColumn<Invoice>[] = [
  { id: 'who', header: 'Customer', sortable: true, cell: (row) => <>{row.who} <span className="font-normal text-muted-foreground">{row.number}</span></> },
  { id: 'day', header: 'Sent', width: '6rem', hideBelow: 'xl', cell: (row) => <span className="text-muted-foreground">{date.format(Date.UTC(2027, 2, 20 - row.day))}</span> },
  { id: 'status', header: 'Status', width: '6rem', hideBelow: 'sm', cell: (row) => <span className={cn('inline-flex items-center gap-1.5 align-middle', row.status === 'Late' ? 'text-destructive' : row.status === 'Paid' ? 'text-muted-foreground' : 'text-foreground')}><Icon path={marks[row.status]} className="size-3.5" />{row.status}</span> },
  { id: 'amount', header: 'Amount', width: '6rem', align: 'end', sortable: true, cell: (row) => `€${row.amount}` },
]

const icons = {
  paid: <Icon path="M20 6 9 17l-5-5" />,
  archive: <Icon path="M3 4h18v4H3zM5 8v12h14V8M10 12h4" />,
}

function Invoices() {
  const [rows, setRows] = useState(invoices)
  const [version, setVersion] = useState(0)
  const archive = (ids: string[]) => setRows((old) => old.filter((row) => !ids.includes(row.id)))
  const pay = (ids: string[]) => setRows((old) => old.map((row) => (ids.includes(row.id) ? { ...row, status: 'Paid' } : row)))
  return (
    <DataTable
      label="Invoices"
      columns={columns}
      rowKey={(row) => row.id}
      pageSize={6}
      load={(wanted) => load(rows, wanted)}
      refresh={version}
      actions={[{ id: 'paid', label: 'Paid', icon: icons.paid }, { id: 'archive', label: 'Archive', icon: icons.archive }]}
      onAction={async (ids, action) => {
        await request()
        if (action === 'paid') pay(ids)
        else archive(ids)
      }}
      rowActions={(row) => (
        <ActionMenu
          label={`Actions for ${row.number}`}
          items={[
            { id: 'paid', label: 'Mark as paid', icon: icons.paid, disabled: row.status === 'Paid', onSelect: async () => {
              await request()
              pay([row.id])
              setVersion((old) => old + 1)
            } },
            { id: 'archive', label: 'Archive', icon: icons.archive, onSelect: async () => {
              await request()
              archive([row.id])
              setVersion((old) => old + 1)
            } },
          ]}
        />
      )}
    />
  )
}

function Filtered() {
  const [filters, setFilters] = useState<Filter[]>([{ field: 'status', values: ['Late'] }])
  return (
    <div className="space-y-4">
      <FilterBar
        label="Filter the invoices"
        value={filters}
        onChange={setFilters}
        fields={[
          { id: 'status', label: 'Status', multiple: true, options: ['Paid', 'Due', 'Late'].map((value) => ({ value, label: value })) },
          { id: 'who', label: 'Customer', multiple: true, options: who.map((value) => ({ value, label: value })) },
        ]}
      />
      <DataTable
        label="Invoices"
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={5}
        query={filters}
        load={(wanted) => load(invoices.filter((row) => wanted.query.every(({ field, values }) => values.includes(row[field as 'status' | 'who']))), wanted)}
        empty="No invoice is all of that."
      />
    </div>
  )
}

function Openable() {
  const [opened, setOpened] = useState<Invoice>()
  return (
    <div>
      <DataTable label="Last invoices" columns={columns} rowKey={(row) => row.id} pageSize={4} defaultSort={{ column: 'amount', descending: true }} load={(wanted) => load(invoices.slice(0, 4), wanted)} onOpen={setOpened} />
      <p role="status" className="mt-4 h-5 text-center text-sm text-muted-foreground">{opened && `${opened.number} from ${opened.who} would open here.`}</p>
    </div>
  )
}

const props: Props<DataTableProps<Invoice, Filter[]>, ComponentProps<'section'>> = {
  label: { type: 'string', required: true, text: 'What the rows are. Written above them and read as the caption.' },
  columns: { type: '{ id, header, cell, align?, sortable?, width?, hideBelow? }[]', required: true, text: 'The first one names the row. Those without a width share what is left. hideBelow is the width of the table under which a column leaves: "sm" is 384px, "md" 448, "lg" 512, "xl" 576, "2xl" 672 and "3xl" 768.' },
  rowKey: { type: '(row) => string', required: true, text: 'Something that is different for every row and doesn’t change.' },
  load: { type: '({ page, pageSize, sort, query }, signal) => Promise<{ rows, total }>', required: true, text: 'Gets one page, counting from 1. The sort is { column, descending }. If it rejects it is tried once more, and then the rows that were there stay.' },
  query: { type: 'any plain value', text: 'Filters or a search from outside, handed to load. A new one goes back to page 1 and lets go of the picked rows.' },
  refresh: { type: 'string | number', text: 'Change it to load the same page again, for example after saving a row.' },
  pageSize: { type: 'number', default: '10', text: 'Rows on a page.' },
  defaultSort: { type: '{ column, descending }', text: 'The order at the start.' },
  actions: { type: '{ id, label, icon? }[]', default: '[]', text: 'What can be done to several rows. With any of these the rows get a checkbox. One with an icon loses its word when the table is narrow.' },
  onAction: { type: '(keys, action) => unknown', text: 'Does it to the picked rows, on any page. When it resolves the page loads again. If it rejects they stay picked and the button offers a retry.' },
  onOpen: { type: '(row) => void', text: 'Makes the first cell a button. Its content can’t have buttons of its own then.' },
  rowActions: { type: '(row) => ReactNode', text: 'At the end of each row, such as an action menu.' },
  empty: { type: 'ReactNode', default: '"Nothing here yet"', text: 'Shown when there are no rows.' },
  rangeText: { type: '(from, to, total) => string', text: 'Under the rows, such as 1–10 of 43.' },
  selectedText: { type: '(count) => string', text: 'Takes the place of the title once something is picked.' },
  selectText: { type: 'string', default: '"Select"', text: 'Names a checkbox, together with the first cell of its row.' },
  selectAllText: { type: 'string', default: '"Select this page"', text: 'Names the checkbox at the top.' },
  unselectText: { type: 'string', default: '"Unselect all"', text: 'Names the cross after the actions.' },
  rowActionsText: { type: 'string', default: '"Actions"', text: 'Names the last column for screen readers.' },
  previousText: { type: 'string', default: '"Previous page"', text: 'Names the arrow back.' },
  nextText: { type: 'string', default: '"Next page"', text: 'Names the arrow forward.' },
  loadingText: { type: 'string', default: '"Loading"', text: 'For screen readers, the first time.' },
  errorText: { type: 'string', default: '"Couldn’t load the rows."', text: 'Under the rows, with a way to try again.' },
  actionErrorText: { type: 'string', default: '"That didn’t work"', text: 'In the bar, after an action failed.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after either of those.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Data table',
  icon: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 10v9',
  text: 'Rows from a server, a page at a time. Sort them, pick some and act on them, and the ones you have stay until the next ones are here.',
  waits: 'The old rows stay, dimmed',
  fails: 'Keeps the page it had',
  keys: [['Space', 'Picks the row'], ['Enter', 'Sorts, or opens the row']],
  code: `<DataTable
  label="Invoices"
  rowKey={(invoice) => invoice.id}
  columns={[
    { id: "who", header: "Customer", sortable: true, cell: (invoice) => invoice.who },
    { id: "sent", header: "Sent", hideBelow: "xl", cell: (invoice) => invoice.sent },
    { id: "amount", header: "Amount", align: "end", cell: (invoice) => \`€\${invoice.amount}\` },
  ]}
  // Resolves with { rows, total }
  load={({ page, sort, query }, signal) => getInvoices({ page, sort, query }, { signal })}
  actions={[{ id: "archive", label: "Archive" }]}
  onAction={(ids, action) => updateInvoices(ids, action)}
/>`,
  Demo: Invoices,
  props,
  rest: 'It also takes every prop of a section.',
  examples: [
    { title: 'With filters', text: 'Hand it any plain value as its query. A new one starts again from the first page.', code: '<FilterBar value={filters} onChange={setFilters} />\n<DataTable query={filters} />', Demo: Filtered },
    { title: 'Rows that open', text: 'The first cell becomes a button. A side sheet is a good place for the rest.', code: 'onOpen={(invoice) => setOpened(invoice)}', Demo: Openable },
  ],
}
