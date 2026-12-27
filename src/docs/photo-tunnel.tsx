import type { ComponentProps } from 'react'
import { PhotoTunnel, type PhotoTunnelProps } from '@/components/ui/photo-tunnel'
import { useDemoPhotos } from '../use-demo-photos'
import type { Doc, Props } from './types'

// Stock photos, served by Unsplash under its free licence.
const photos = [
  { id: '1555881400-89d5a9c86668', alt: 'Boats under the Dom Luís bridge' },
  { id: '1503614472-8c93d56e92ce', alt: 'Blue lake under snowy peaks' },
  { id: '1590422749897-47036da0b0ff', alt: 'Four stacked cups' },
  { id: '1574848296471-28f79a036f79', alt: 'A dark tower on blue sky' },
  { id: '1614807254023-133d1a7a3c41', alt: 'A church covered in blue tiles' },
  { id: '1603979649806-5299879db16b', alt: 'Pink sky on a small lake' },
  { id: '1630578877871-1a2f9d372fd2', alt: 'A lamp on a yellow wall' },
  { id: '1531591022136-eb8b0da1e6d0', alt: 'Curved steel walls' },
  { id: '1559310589-2673bfe16970', alt: 'Green water and pines' },
  { id: '1631125915902-d8abe9225ff2', alt: 'Three pale vases' },
  { id: '1657601825389-8073988c2728', alt: 'Houses stacked up the hill' },
  { id: '1479839672679-a46483c0e7c8', alt: 'White stacked balconies' },
].map(({ id, alt }) => ({ alt, src: `https://images.unsplash.com/photo-${id}?w=400&h=824&fit=crop&q=75&auto=format` }))

// As wide as the panel around the demo.
const wide = 'relative left-1/2 w-[100cqw] -translate-x-1/2'

const props: Props<PhotoTunnelProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the gallery, for screen readers.' },
  photos: { type: '{ src, alt }[]', required: true, text: 'Tall ones fit best, about twice as high as wide. A few are repeated until they fill the wall. The alt text is read out as each one comes to the middle.' },
  onChange: { type: '(index) => void', text: 'Called with the photo that comes to the middle.' },
  previousText: { type: 'string', default: '"Previous photo"', text: 'Names the left arrow.' },
  nextText: { type: 'string', default: '"Next photo"', text: 'Names the right arrow.' },
}

function Demo() {
  const served = useDemoPhotos(photos)
  return <div className={wide}><PhotoTunnel key={served.network} label="Selected photos" photos={served.photos} /></div>
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Photo tunnel',
  icon: 'M3 4l5 3v10l-5 3zM21 4l-5 3v10l5 3zM10.500 8.500h3v7h-3z',
  text: 'A curved wall of photos that you see from the inside. Drag it, flick it, or press a photo to bring it to the middle.',
  waits: 'Each photo has its place',
  fails: 'Its words stay in its place',
  keys: [['← →', 'The photo before and the next one']],
  code: `<PhotoTunnel
  label="Selected work"
  photos={[
    { src: "/bridge.jpg", alt: "Boats under the bridge" },
    { src: "/lake.jpg", alt: "Blue lake under snowy peaks" },
  ]}
/>`,
  Demo,
  props,
  rest: 'It also takes every prop of a div. Everything is measured from its width, so it works as a small card or as a whole hero.',
  examples: [
    { title: 'Under a headline', text: 'As the top of a page. Pull it up a little so the curve hugs the words.', code: '<h1>Rooms with a view.</h1>\n<PhotoTunnel className="-mt-12" … />', Demo: () => <div className={wide}><p className="relative text-center text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Rooms with a view.</p><PhotoTunnel label="Rooms" photos={photos.toReversed()} className="-mt-4 sm:-mt-10" /></div> },
    { title: 'Only a few', text: 'Three photos go round as many times as it takes.', code: 'photos={photos.slice(0, 3)}', Demo: () => <PhotoTunnel label="Three photos" photos={photos.slice(0, 3)} /> },
  ],
}
