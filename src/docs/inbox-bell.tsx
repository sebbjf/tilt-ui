import type { ComponentProps } from 'react'
import { InboxBell, type InboxBellProps, type Notice } from '@/components/ui/inbox-bell'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const notices: Notice[] = [
  { id: '1', title: 'Hana commented on Checkout', text: 'Can we make the total bigger?', time: '4 min ago', icon: 'HS' },
  { id: '2', title: 'Order 1042 was refunded', text: '€48.00 back to the card.', time: '1 h ago', icon: <Icon path="M9 14l-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3" /> },
  { id: '3', title: 'Bruno invited you to Lisbon guide', time: '3 h ago', icon: 'BS' },
  { id: '4', title: 'Your March report is ready', time: 'Yesterday', icon: <Icon path="M4 20V12M10 20V6M16 20v-9M22 20H2" />, read: true },
  { id: '5', title: 'Farah finished About us', time: 'Yesterday', icon: 'FA', read: true },
]

const props: Props<InboxBellProps, ComponentProps<'button'>> = {
  unread: { type: 'number', required: true, text: 'How many are unread, known before the list is. When something new comes, change it and the list loads again.' },
  load: { type: '(signal) => Promise<Notice[]>', required: true, text: 'Gets the list the first time it opens, newest first: { id, title, text?, time?, icon?, href?, read? }. Once it is here, the bell counts the unread ones in it.' },
  onRead: { type: '(ids) => unknown', required: true, text: 'Saves these as read. If it rejects it is tried once more, and then they are unread again. For links, send it with keepalive so leaving the page does not stop it.' },
  onNavigate: { type: '(notice, event) => void', text: 'Runs when one with an href is followed. With a router, call event.preventDefault() and go there yourself.' },
  undoFor: { type: 'number', default: '5000', text: 'Time to undo “Mark all as read”, in ms. It is saved after that, or when the panel closes.' },
  label: { type: 'string', default: '"Notifications"', text: 'The heading, and the name of the bell.' },
  unreadText: { type: '(count) => string', default: '"3 unread"', text: 'Read out after the name of the bell.' },
  newText: { type: 'string', default: '"Unread"', text: 'Read out on each one with a dot.' },
  readAllText: { type: 'string', default: '"Mark all as read"', text: 'The button at the top.' },
  undoText: { type: 'string', default: '"Undo"', text: 'The same button, while there is time.' },
  emptyText: { type: 'string', default: '"Nothing new. Enjoy the quiet."', text: 'When the list is empty.' },
  loadingText: { type: 'string', default: '"Loading…"', text: 'Read out while it loads.' },
  errorText: { type: 'string', default: '"Couldn’t load them."', text: 'Shown with a way to try again.' },
  saveErrorText: { type: 'string', default: '"Couldn’t mark that as read."', text: 'The same, when saving fails.' },
  retryText: { type: 'string', default: '"Try again"', text: 'The button after both.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Inbox bell',
  icon: 'M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 7.5H4c0-1 2-2.5 2-7.5zM10 20.5h4',
  text: 'A bell that counts what is new and opens the list. Marking everything as read can be undone with the same button.',
  waits: 'Grey rows, then the list',
  fails: 'Unread again, with a retry',
  undone: 'All unread again',
  keys: [['Enter', 'Opens the list'], ['Esc', 'Closes it']],
  code: `<InboxBell
  unread={3}
  load={(signal) => getNotices({ signal })}
  onRead={(ids) => markAsRead(ids)}
/>`,
  Demo: () => <div className="flex min-h-72 items-start justify-center"><InboxBell unread={3} load={() => request().then(() => notices)} onRead={request} /></div>,
  props,
  rest: 'It also takes the props of a button, such as disabled.',
  examples: [
    { title: 'Nothing in it', text: 'No number on the bell, and a few words inside.', code: 'unread={0}\nemptyText="All quiet. Go have a coffee."', Demo: () => <div className="flex justify-center"><InboxBell unread={0} load={() => request().then(() => [])} onRead={request} emptyText="All quiet. Go have a coffee." /></div> },
    {
      title: 'Each one leads somewhere',
      text: 'Give them an href. Following it marks it as read and closes the panel.',
      code: '{ id: "8", title: "New order", href: "/orders/1043" }\n\nonNavigate={(notice, event) => {\n  event.preventDefault()\n  router.push(notice.href)\n}}',
      Demo: () => (
        <div className="flex justify-center">
          <InboxBell
            label="Orders"
            unread={2}
            load={() => request().then(() => [
              { id: '8', title: 'New order from Chiara', text: '2 bags of beans', time: 'Just now', href: '#inbox-bell' },
              { id: '7', title: 'New order from Goran', text: '1 grinder', time: '20 min ago', href: '#inbox-bell' },
            ])}
            onRead={request}
            onNavigate={(_, event) => event.preventDefault()}
          />
        </div>
      ),
    },
  ],
}
