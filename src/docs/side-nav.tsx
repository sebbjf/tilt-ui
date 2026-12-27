import { useState, type ComponentProps } from 'react'
import { AccountSwitch } from '@/components/ui/account-switch'
import { SideNav, type NavSection, type SideNavProps } from '@/components/ui/side-nav'
import { request } from '../fake-server'
import { Icon } from '../ui'
import type { Doc, Props } from './types'

const href = '#side-nav'
const sections: NavSection[] = [
  {
    items: [
      { id: 'home', label: 'Home', href, icon: <Icon path="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" /> },
      { id: 'orders', label: 'Orders', href, badge: 12, icon: <Icon path="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" /> },
      {
        id: 'products',
        label: 'Products',
        icon: <Icon path="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
        items: [
          { id: 'catalog', label: 'Catalog', href },
          { id: 'stock', label: 'Stock', href, badge: 3 },
        ],
      },
    ],
  },
  {
    label: 'Team',
    items: [
      { id: 'people', label: 'People', href, icon: <Icon path="M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a4 4 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /> },
      { id: 'settings', label: 'Settings', href, icon: <Icon path="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4" /> },
    ],
  },
]
const titles: Record<string, string> = { home: 'Home', orders: 'Orders', catalog: 'Catalog', stock: 'Stock', people: 'People', settings: 'Settings' }
const accounts = [{ id: 'north', name: 'North Coffee', plan: 'Team plan' }, { id: 'harbour', name: 'Harbour Books', plan: 'Free plan' }]

/** A small window with a page in it. */
function Frame({ className = '', start = 'home', ...props }: { className?: string; start?: string } & Partial<SideNavProps>) {
  const [page, setPage] = useState(start)
  return (
    <div className={`h-[30rem] overflow-hidden rounded-3xl bg-background ring-1 ring-border ${className}`}>
      <SideNav
        sections={sections}
        {...props}
        current={page}
        onNavigate={(id, event) => {
          event.preventDefault()
          setPage(id)
        }}
      >
        <div className="p-5">
          <h3 className="text-lg font-medium">{titles[page]}</h3>
          <div aria-hidden="true" className="mt-4 space-y-3">
            <div className="h-28 rounded-2xl bg-card shadow-sm ring-1 ring-border" />
            <div className="h-40 rounded-2xl bg-card shadow-sm ring-1 ring-border" />
          </div>
        </div>
      </SideNav>
    </div>
  )
}

const props: Props<SideNavProps, ComponentProps<'div'>> = {
  sections: { type: '{ label?, items }[]', required: true, text: 'The links, in groups. An item is { id, label, icon, href, badge? }. Give it items in place of an href and it unfolds into them, one level deep.' },
  current: { type: 'string', required: true, text: 'The id of the page that is open. The mark slides to it. If it is inside something folded, that opens.' },
  children: { type: 'ReactNode', required: true, text: 'The page. It scrolls beside the nav, or under a bar with a menu button where there is less than 28rem.' },
  onNavigate: { type: '(id, event) => void', text: 'Runs when a link is followed. With a router, call event.preventDefault() and go there yourself. Links opened in a new tab are left alone.' },
  header: { type: 'ReactNode | (rail) => ReactNode', text: 'Above the links, such as an account switch. A function is told when the nav is a rail, which leaves 44px.' },
  footer: { type: 'ReactNode | (rail) => ReactNode', text: 'Below the links. The same as the header.' },
  defaultCollapsed: { type: 'boolean', default: 'false', text: 'Starts as a rail of icons.' },
  storageKey: { type: 'string', text: 'Remembers in this browser, under this name, whether it is a rail.' },
  label: { type: 'string', default: '"Main"', text: 'The name of the nav, for screen readers.' },
  menuText: { type: 'string', default: '"Open menu"', text: 'The name of the menu button.' },
  closeText: { type: 'string', default: '"Close menu"', text: 'At the bottom of the drawer.' },
  collapseText: { type: 'string', default: '"Collapse"', text: 'The button that folds it into a rail.' },
  expandText: { type: 'string', default: '"Expand"', text: 'The same button, on the rail.' },
}

export const doc: Doc = {
  group: 'Dashboard',
  title: 'Side nav',
  icon: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM10 4v16',
  text: 'The way around a dashboard, with the page beside it. It folds into a rail of icons, and on a phone it is a drawer.',
  waits: 'The page stays usable',
  fails: 'Works without storage',
  undone: 'Press Collapse again',
  keys: [['Tab', 'Goes from link to link'], ['Enter', 'Opens a page, or unfolds a group'], ['Esc', 'Closes the drawer']],
  code: `<SideNav
  current={page}
  storageKey="nav"
  header={(rail) => <AccountSwitch compact={rail} {...workspaces} />}
  sections={[
    { items: [
      { id: "home", label: "Home", href: "/", icon: <HomeIcon /> },
      { id: "orders", label: "Orders", href: "/orders", icon: <BoxIcon />, badge: 12 },
      { id: "products", label: "Products", icon: <GridIcon />, items: [
        { id: "catalog", label: "Catalog", href: "/catalog" },
        { id: "stock", label: "Stock", href: "/stock", badge: 3 },
      ] },
    ] },
  ]}
>
  {children}
</SideNav>`,
  Demo: () => <Frame header={(rail) => <AccountSwitch compact={rail} accounts={accounts} defaultValue="north" onSwitch={request} />} />,
  props,
  rest: 'It also takes every prop of a div. It fills its parent, so give that a height, such as h-dvh.',
  examples: [
    { title: 'A rail from the start', text: 'Point at an icon to read its name. A group opens the nav first, so its links have room.', code: 'defaultCollapsed', Demo: () => <Frame defaultCollapsed start="stock" /> },
    { title: 'On a phone', text: 'It goes by its own width, not that of the window. The drawer closes when a link is picked.', code: '<div className="h-dvh">\n  <SideNav {...nav}>{children}</SideNav>\n</div>', Demo: () => <Frame className="mx-auto max-w-80" start="orders" /> },
  ],
}
