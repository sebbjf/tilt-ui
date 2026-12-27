import { type ComponentProps, useState } from 'react'
import { SearchBox, type SearchBoxProps, type SearchResult } from '@/components/ui/search-box'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const cities = [
  ['Lisbon', 'Portugal'], ['Lima', 'Peru'], ['Lille', 'France'], ['Ljubljana', 'Slovenia'], ['London', 'United Kingdom'], ['Málaga', 'Spain'],
  ['Marseille', 'France'], ['Milan', 'Italy'], ['Montréal', 'Canada'], ['Oslo', 'Norway'], ['Porto', 'Portugal'], ['São Paulo', 'Brazil'],
].map(([label, hint]): SearchResult => ({ id: label!, label: label!, hint }))

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const settings: SearchResult[] = [
  { id: 'profile', label: 'Profile', hint: 'Account', icon: icon('M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c1-4 4-5 8-5s7 1 8 5') },
  { id: 'password', label: 'Password', hint: 'Security', icon: icon('M5 11h14v9H5zM8 11V7a4 4 0 0 1 8 0v4') },
  { id: 'payments', label: 'Payments', hint: 'Billing', icon: icon('M3 6h18v12H3zM3 10h18') },
  { id: 'email', label: 'Email updates', hint: 'Notifications', icon: icon('M3 6h18v12H3zM3 7l9 6 9-6') },
]

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const find = (list: SearchResult[], query: string) => request().then(() => list.filter(({ label }) => fold(label).includes(fold(query))))

function Trip() {
  const [city, setCity] = useState<SearchResult>()
  return (
    <div>
      <SearchBox label="Where to?" placeholder="Try “li” or “por”" onSearch={(query) => find(cities, query)} onSelect={setCity} />
      <p className="mt-3 min-h-5 text-sm text-muted-foreground">{city && `Off to ${city.label}, ${city.hint}.`}</p>
    </div>
  )
}

function Settings() {
  return <SearchBox label="Settings" placeholder="Try “pa”" onSearch={(query) => find(settings, query)} />
}

function Empty() {
  return (
    <SearchBox
      label="City"
      placeholder="Try “Atlantis”"
      delay={400}
      onSearch={(query) => find(cities, query)}
      emptyText={(query) => `We don’t fly to ${query} yet. Try the nearest big city.`}
    />
  )
}

const props: Props<SearchBoxProps, ComponentProps<'input'>> = {
  label: { type: 'string', required: true, text: 'Shown above the field. It names the list too.' },
  onSearch: { type: '(query, signal) => Result[] | Promise<Result[]>', required: true, text: 'Finds { id, label, hint?, icon? }[]. Pass the signal to fetch, so old searches stop.' },
  onSelect: { type: '(result) => void', text: 'Runs when a result is picked.' },
  delay: { type: 'number', default: '200', text: 'Quiet time before it searches, in ms.' },
  loadingText: { type: 'string', default: '"Searching…"', text: 'Shown while there are no results to keep.' },
  emptyText: { type: '(query) => ReactNode', text: 'Says that nothing was found, and what to try.' },
  errorText: { type: 'string', default: '"The search didn’t go through."', text: 'Shown above the retry, once the second try failed too.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Searches again.' },
  clearText: { type: 'string', default: '"Clear"', text: 'Names the button that empties the field.' },
  resultsText: { type: '(count) => string', text: 'Read out when the results change.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Search box',
  icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  text: 'Finds one thing on the server as you type. The last results stay, dimmed, until the new ones are in.',
  waits: 'Old results stay',
  fails: 'Retries, then a Retry row',
  undone: 'Esc clears it',
  keys: [['↑ ↓', 'Move through the results'], ['Home End', 'The first and the last'], ['Enter', 'Picks one'], ['Esc', 'Closes, then clears']],
  code: `<SearchBox
  label="Where to?"
  onSearch={(query, signal) =>
    searchCities(query, { signal })
  }
  onSelect={(city) => setCity(city)}
/>`,
  Demo: Trip,
  props,
  rest: 'It also takes the props of an input, such as placeholder and name.',
  examples: [
    { title: 'With icons', text: 'An icon and a hint help tell similar results apart.', code: "{ id: 'password', label: 'Password',\n  hint: 'Security', icon: <Lock /> }", Demo: Settings },
    { title: 'Nothing found', text: 'Say what to do next in your own words. A longer delay sends fewer searches.', code: 'delay={400}\nemptyText={(query) =>\n  `We don’t fly to ${query} yet.`\n}', Demo: Empty },
  ],
}
