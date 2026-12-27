import type { ComponentProps } from 'react'
import { PhotoOrbit, type PhotoOrbitProps } from '@/components/ui/photo-orbit'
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
].map(({ id, alt }) => ({ alt, src: `https://images.unsplash.com/photo-${id}?w=400&h=500&fit=crop&q=75&auto=format` }))

// As wide as the panel around the demo.
const wide = 'relative left-1/2 w-[100cqw] -translate-x-1/2 px-3'
const title = 'text-[7cqw] leading-none font-semibold tracking-[-0.04em]'

const props: Props<PhotoOrbitProps, ComponentProps<'div'>> = {
  label: { type: 'string', required: true, text: 'The name of the gallery, for screen readers.' },
  photos: { type: '{ src, alt }[]', required: true, text: 'Cut to four by five. A few are repeated until they fill the ring, and a couple of dozen is the most that fits well. The alt text is read out for the one brought to the front.' },
  children: { type: 'ReactNode', text: 'What goes in the middle: a name, a headline, a button.' },
  pace: { type: 'number', default: '3', text: 'Seconds from one photo to the next while it turns by itself.' },
  onChange: { type: '(index) => void', text: 'Called with the photo somebody brings to the front, not with those that go by.' },
  pauseText: { type: 'string', default: '"Pause"', text: 'On the button while it turns.' },
  playText: { type: 'string', default: '"Play"', text: 'On the button while it is stopped.' },
  hintText: { type: 'string', default: '"Drag to rotate"', text: 'Between the buttons.' },
  previousText: { type: 'string', default: '"Previous photo"', text: 'Names the left arrow.' },
  nextText: { type: 'string', default: '"Next photo"', text: 'Names the right arrow.' },
}

function Demo() {
  const served = useDemoPhotos(photos)
  return <div className={wide}><PhotoOrbit key={served.network} label="Selected photos" photos={served.photos}><p className={title}>Field notes</p></PhotoOrbit></div>
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Photo orbit',
  icon: 'M10 16h4v5h-4zM10.500 3h3v3h-3zM3 9h4v4H3zM17 9h4v4h-4z',
  text: 'A ring of photos that turns around a name or a headline. Drag it, flick it, or press a photo to bring it to the front.',
  waits: 'Each photo has its place',
  fails: 'Its words stay in its place',
  keys: [['← →', 'Turn it one photo']],
  code: `<PhotoOrbit
  label="Selected work"
  photos={[
    { src: "/bridge.jpg", alt: "Boats under the bridge" },
    { src: "/lake.jpg", alt: "Blue lake under snowy peaks" },
  ]}
>
  <h1>Field notes</h1>
</PhotoOrbit>`,
  Demo,
  props,
  rest: 'It also takes every prop of a div. Everything is measured from its width, so it works as a small card or as a whole hero.',
  examples: [
    { title: 'With a way in', text: 'A headline and a link in the middle. The link can be pressed, and the rest still drags.', code: '<PhotoOrbit …>\n  <h1>Rooms</h1>\n  <a href="/rooms">See all</a>\n</PhotoOrbit>', Demo: () => <div className={wide}><PhotoOrbit label="Rooms" photos={photos.toReversed()}><p className={title}>Rooms</p><a href="#rooms" className="mt-[1cqw] inline-block text-[2.2cqw] underline underline-offset-4">See all</a></PhotoOrbit></div> },
    { title: 'Slower, only a few', text: 'Three photos go round as many times as it takes.', code: 'pace={8}\nphotos={photos.slice(0, 3)}', Demo: () => <PhotoOrbit label="Three photos" photos={photos.slice(0, 3)} pace={8} /> },
  ],
}
