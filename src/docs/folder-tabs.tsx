import type { ComponentProps } from 'react'
import { FolderTabs, type FolderTabsProps } from '@/components/ui/folder-tabs'
import type { Doc, Props } from './types'

const beans = [
  { id: 'guji', label: 'Guji', color: '#f5e6c8', country: 'Ethiopia', height: '1,950 m', facts: ['Natural', 'Light roast', 'Rested 16 days'], tastes: ['Blueberry', 'Jasmine'] },
  { id: 'nyeri', label: 'Nyeri', color: '#ff66c4', country: 'Kenya', height: '1,800 m', facts: ['Washed', 'Medium roast', 'Rested 9 days'], tastes: ['Blackcurrant', 'Tomato'] },
  { id: 'huila', label: 'Huila', color: '#14b86f', country: 'Colombia', height: '1,700 m', facts: ['Honey', 'Medium roast', 'Rested 21 days'], tastes: ['Caramel', 'Red apple'] },
]

const folders = beans.map(({ id, label, color, country, height, facts, tastes }) => ({
  id,
  label,
  color,
  content: (
    <>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-4xl leading-none font-semibold tracking-[-0.04em]">{label}</p>
          <p className="mt-1.5 text-sm text-muted-foreground">{country}</p>
        </div>
        <p className="text-right text-sm text-muted-foreground">Grown at<span className="block text-base font-medium text-foreground tabular-nums">{height}</span></p>
      </div>
      <ul className="mt-5 divide-y divide-foreground/10 border-y border-foreground/10 text-sm">
        {facts.map((fact) => <li key={fact} className="py-2.5">{fact}</li>)}
      </ul>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Tastes like</span>
        {tastes.map((taste) => <span key={taste} className="rounded-full border border-foreground/20 px-3 py-1">{taste}</span>)}
      </p>
    </>
  ),
}))

const props: Props<FolderTabsProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the tabs, for screen readers.' },
  folders: { type: '{ id, label, content, color? }[]', required: true, text: 'From left to right. The colour is mixed into the card, so it adapts itself to light and dark. Up to four or five fit well.' },
  defaultValue: { type: 'string', default: 'the first', text: 'The id of the one in front at the start.' },
  onChange: { type: '(id) => void', text: 'Called with the one that comes to the front.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Folder tabs',
  icon: 'M3 19v-9h4l1.500-3H13l1.500 3H21v9zM6 7V4h5M14 4h4v3',
  text: 'Folders one behind another, with their tabs in view. Press one and it comes to the front.',
  waits: 'It is all there from the start',
  fails: 'Nothing here can fail',
  undone: 'The last one waits right behind',
  keys: [['← →', 'Brings the next one to the front'], ['Home End', 'The first and the last']],
  code: `<FolderTabs
  label="Coffee"
  folders={[
    { id: "guji", label: "Guji", color: "#f5e6c8", content: <Bean id="guji" /> },
    { id: "nyeri", label: "Nyeri", color: "#ff66c4", content: <Bean id="nyeri" /> },
    { id: "huila", label: "Huila", color: "#14b86f", content: <Bean id="huila" /> },
  ]}
/>`,
  offline: true,
  Demo: () => <FolderTabs label="Coffee" folders={folders} className="mx-auto max-w-sm" />,
  props,
  rest: 'It also takes every prop of a div.',
  examples: [
    {
      title: 'Plain',
      text: 'Without colours they are all like the card.',
      code: '{ id: "notes", label: "Notes", content: <Notes /> }',
      Demo: () => <FolderTabs label="Project" folders={[['Brief', 'A guide to Lisbon for people with one free day.'], ['Notes', 'Ask Hana about the ferry times.']].map(([label, text]) => ({ id: label!, label: label!, content: <p className="min-h-16 text-sm">{text}</p> }))} />,
    },
    { title: 'Start on another', text: 'Any of them can be in front at the start.', code: 'defaultValue="huila"', Demo: () => <FolderTabs label="Coffee" folders={folders} defaultValue="huila" /> },
  ],
}
