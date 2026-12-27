import { useState, type ComponentProps } from 'react'
import { PeekList, type PeekListProps } from '@/components/ui/peek-list'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

// Stock photos, served by Unsplash under its free licence.
const stock = (id: string) => `https://images.unsplash.com/photo-${id}?w=300&h=300&fit=crop&q=75&auto=format`

const collections = [
  { id: 'ceramics', name: 'Ceramics', count: 32, people: ['Hana', 'Chiara'], photos: [['1595351298020-038700609878', 'A potter’s bench'], ['1590422749897-47036da0b0ff', 'Four stacked cups'], ['1631125915902-d8abe9225ff2', 'Three pale vases']] },
  { id: 'lakes', name: 'Quiet lakes', count: 18, people: ['Bruno'], photos: [['1503614472-8c93d56e92ce', 'Blue lake under snowy peaks'], ['1603979649806-5299879db16b', 'Pink sky on a small lake'], ['1559310589-2673bfe16970', 'Green water and pines']] },
  { id: 'rooms', name: 'Warm rooms', count: 47, people: ['Chiara', 'Ada', 'Bruno', 'Hana'], photos: [['1630578877871-1a2f9d372fd2', 'A lamp on a yellow wall'], ['1698933787134-af2d451985c7', 'A stove in a wooden cabin'], ['1583847268964-b28dc8f51f92', 'A grey sofa with plants']] },
  { id: 'facades', name: 'Facades', count: 25, people: ['Ada', 'Bruno'], photos: [['1479839672679-a46483c0e7c8', 'White stacked balconies'], ['1574848296471-28f79a036f79', 'A dark tower on blue sky'], ['1531591022136-eb8b0da1e6d0', 'Curved steel walls']] },
]

const items = collections.map(({ id, name, count }) => ({ id, name, count, href: `#${id}` }))

const loadPeek = (id: string) =>
  request().then(() => {
    const { photos, people } = collections.find((one) => one.id === id)!
    return { people, photos: photos.map(([photo, alt]) => ({ src: stock(photo!), alt: alt! })) }
  })

function Collections(props: Partial<PeekListProps>) {
  const [opened, setOpened] = useState('')
  return (
    <div className="mx-auto w-full max-w-xl">
      <PeekList
        label="Collections"
        items={items}
        loadPeek={loadPeek}
        {...props}
        // The links go nowhere on this page.
        onClick={(event) => {
          const link = (event.target as Element).closest('a')
          if (!link) return
          event.preventDefault()
          setOpened(items.find(({ href }) => href === link.getAttribute('href'))!.name)
        }}
      />
      <p role="status" className="mt-3 min-h-5 px-4 text-sm text-muted-foreground">{opened && `This would open ${opened}.`}</p>
    </div>
  )
}

const props: Props<PeekListProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the list, for screen readers.' },
  items: { type: '{ id, name, href, count? }[]', required: true, text: 'The links. The count goes next to the name.' },
  loadPeek: { type: '(id, signal) => Promise<{ photos, people? }>', required: true, text: 'Gets what is on the card, once for each item. If it rejects it is tried once more, and after that the next time somebody points at it. Up to three photos are laid out.' },
  peopleText: { type: '(names) => string', default: '"Hana and 3 more"', text: 'Who is in it, next to the icon.' },
  peekText: { type: 'string', default: '"Preview"', text: 'Names the button that opens the card on a touch screen.' },
  errorText: { type: 'string', default: '"No preview right now"', text: 'On the card when it did not come. The link works all the same.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Peek list',
  icon: 'M3 6h7M3 12h5M3 18h7M13 8.500A1.500 1.500 0 0 1 14.500 7h5A1.500 1.500 0 0 1 21 8.500v7a1.500 1.500 0 0 1-1.500 1.500h-5a1.500 1.500 0 0 1-1.500-1.500z',
  text: 'Point at a name and a card glides over with what is inside. Go down the list and it follows you.',
  waits: 'The prints come in blank',
  fails: 'Says so, and the link still works',
  keys: [['Tab', 'Moves the card to the next link'], ['Esc', 'Puts the card away']],
  code: `<PeekList
  label="Collections"
  items={[
    { id: "ceramics", name: "Ceramics", count: 32, href: "/c/ceramics" },
    { id: "lakes", name: "Quiet lakes", count: 18, href: "/c/lakes" },
  ]}
  loadPeek={(id, signal) => getCollection(id, { signal })}
/>`,
  Demo: () => <div className="flex min-h-80 items-center"><Collections /></div>,
  props,
  rest: 'It also takes every prop of a div. With less than 28rem of width the card goes under the name instead of beside it.',
  examples: [
    { title: 'Without people', text: 'Leave them out and the photos are on their own.', code: 'loadPeek={(id) => getPhotos(id).then((photos) => ({ photos }))}', Demo: () => <div className="flex min-h-80 items-center"><Collections loadPeek={(id) => loadPeek(id).then(({ photos }) => ({ photos }))} /></div> },
    { title: 'In a narrow place', text: 'Such as a sidebar. The card goes under the name, or over it near the bottom of the window.', code: 'className="w-72"', Demo: () => <div className="mx-auto min-h-110 w-72"><Collections /></div> },
  ],
}
