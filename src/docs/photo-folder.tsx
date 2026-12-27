import type { ComponentProps } from 'react'
import { PhotoFolder, type PhotoFolderProps } from '@/components/ui/photo-folder'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

// Stock photos of Porto, served by Unsplash under its free licence.
const scenes = [
  { id: '1555881400-89d5a9c86668', alt: 'Boats under the Dom Luís bridge' },
  { id: '1614807254023-133d1a7a3c41', alt: 'A church covered in blue tiles' },
  { id: '1533285860212-c85e7140a408', alt: 'The wooden halls of an old bookshop' },
  { id: '1503910027356-1d2980e2ffef', alt: 'A boat on the Douro, from above' },
  { id: '1657601825389-8073988c2728', alt: 'Houses stacked up the hill' },
  { id: '1591028544607-57e17c55e8c9', alt: 'The river bending past the old town' },
].map((photo) => ({ ...photo, src: `https://images.unsplash.com/photo-${photo.id}?w=600&h=400&fit=crop&q=75&auto=format` }))

const loadPhotos = () => request().then(() => scenes)

const props: Props<PhotoFolderProps, ComponentProps<'div'>> = {
  title: { type: 'string', required: true, text: 'On the front, and always in view.' },
  cover: { type: 'string', required: true, text: 'The address of the picture that peeks out while it is closed.' },
  count: { type: 'number', required: true, text: 'How many photos there are in all. Six are laid out, and the last one says how many are left.' },
  loadPhotos: { type: '(signal) => Promise<{ id, src, alt }[]>', required: true, text: 'Gets the photos the first time it opens. If it rejects it is tried once more, and then the folder shuts and says so.' },
  description: { type: 'string', text: 'A line under the title. The error takes its place for a moment.' },
  date: { type: 'ReactNode', text: 'At the bottom left.' },
  countText: { type: '(count) => string', default: '"50 photos"', text: 'At the bottom right.' },
  loadingText: { type: 'string', default: '"Loading photos"', text: 'Read to screen readers while they come.' },
  errorText: { type: 'string', default: '"Couldn’t open it. Try again."', text: 'Shown for 4 seconds when the photos did not come.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Photo folder',
  dare: 'Peek inside. It drops open.',
  icon: 'M3 19V6.5A1.5 1.5 0 0 1 4.500 5H9l2.500 3h8A1.500 1.500 0 0 1 21 9.500V19zM8 15l2.500-2.500L13 15l1.500-1.500L17 16',
  text: 'A folder that leans towards you and drops open on its photos. They are only fetched when somebody looks inside.',
  waits: 'Each photo has its place',
  fails: 'Retries, then shuts again',
  keys: [['Enter', 'Opens and shuts it']],
  code: `<PhotoFolder
  title="Memories"
  description="Porto trip"
  date="10 Aug"
  cover={trip.cover}
  count={50}
  loadPhotos={(signal) => getPhotos(trip.id, { signal })}
/>`,
  Demo: () => (
    <div className="flex justify-center">
      <PhotoFolder title="Memories" description="Porto trip" date={<><span className="text-xl tracking-tight">10</span> Aug</>} cover={scenes[0]!.src} count={50} loadPhotos={loadPhotos} className="-rotate-3 transition-[rotate] duration-500 ease-spring hover:rotate-0 has-aria-expanded:rotate-0 motion-reduce:transition-none" />
    </div>
  ),
  props,
  rest: 'It also takes every prop of a div. Set the width with className and the rest follows.',
  examples: [
    { title: 'A shelf of them', text: 'Smaller, side by side. Each one loads on its own.', code: 'className="w-44"', Demo: () => <div className="flex flex-wrap justify-center gap-4">{[{ title: 'Riverside', at: 5 }, { title: 'Old town', at: 4 }].map(({ title, at }) => <PhotoFolder key={title} title={title} description="Porto" cover={scenes[at]!.src} count={6} countText={(n) => `${n}`} loadPhotos={loadPhotos} className="w-44" />)}</div> },
    { title: 'When one is missing', text: 'A photo that is gone keeps its place and its words. The rest are not held up.', code: '// Nothing to do. The alt text takes its place.', Demo: () => <div className="flex justify-center"><PhotoFolder title="Old town" description="Three of four are here" cover={scenes[1]!.src} count={4} loadPhotos={() => request().then(() => [scenes[1]!, scenes[2]!, { id: 'gone', src: 'data:image/png,', alt: 'The harbour' }, scenes[4]!])} className="w-64" /></div> },
  ],
}
