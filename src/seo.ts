// What search engines and link previews read about each address. The build writes it into the HTML; App keeps the tab title in step.
import { catalog } from './catalog'

export const home = {
  title: 'Tilt UI: React components with loading, error and undo states',
  description: 'React components for actions that can wait, fail or be undone. Built with Tailwind CSS 4 and installed with the shadcn CLI.',
}

const others: Record<string, { title: string; description: string }> = {
  setup: { title: 'Setup · Tilt UI', description: 'Set up React, Tailwind CSS 4 and shadcn, then add each Tilt UI component with one command.' },
  components: { title: 'Components · Tilt UI', description: 'Every Tilt UI component, live. Filter by group, then make the server slow or broken and see what each one does.' },
  examples: { title: 'Examples · Tilt UI', description: 'Whole screens built from Tilt UI components: a shop dashboard, an orders table and a task board.' },
  releases: { title: 'Versions · Tilt UI', description: 'What changed in each version of Tilt UI, and how to see and install the older ones.' },
  dashboard: { title: 'Dashboard · Tilt UI', description: 'A React shop dashboard built with Tilt UI: charts, a data table, filters, a task board and menus.' },
}

export function meta(path: string) {
  const [name = ''] = path.split('/')
  if (Object.hasOwn(others, name)) return others[name]!
  if (!Object.hasOwn(catalog, name)) return home
  const { title, text } = catalog[name]!
  return { title: `${title}: React component · Tilt UI`, description: text }
}
