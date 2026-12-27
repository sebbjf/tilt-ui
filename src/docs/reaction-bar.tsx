import type { ComponentProps } from 'react'
import { ReactionBar, type Reaction, type ReactionBarProps } from '@/components/ui/reaction-bar'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const heartPath = 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z'
const heart = <Glyph d={heartPath} />
const star = <Glyph d="m12 2 3.1 6.3 6.9 1-5 4.8 1.2 6.9-6.2-3.2L5.8 21 7 14.1 2 9.3l6.9-1z" />
const bolt = <Glyph d="M13 2 3 14h9l-1 8 10-12h-9z" />
const flag = <Glyph d="M5 21V4s1-1 4-1 5 2 8 2 3-1 3-1v11s-1 1-4 1-5-2-8-2-3 1-3 1" />

const comment: Reaction[] = [
  { id: 'love', label: 'Love', icon: heart, count: 9, color: '#f43f5e' },
  { id: 'idea', label: 'Bright idea', icon: bolt, count: 24, active: true, color: '#2b7fff' },
  { id: 'star', label: 'Favourite', icon: star, count: 2, color: '#7c5cff' },
]

function Comment() {
  return (
    <div className="text-sm">
      <div className="rounded-2xl border bg-card px-5 pt-4.5 pb-9 shadow-xs">
        <p className="flex items-center gap-2.5">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-secondary text-xs font-medium">CC</span>
          <span className="font-medium">Chiara Conti</span>
          <span className="ml-auto text-xs text-muted-foreground">2 min ago</span>
        </p>
        <p className="mt-3 text-base leading-6 text-pretty">What if the map showed only the places still open tonight?</p>
      </div>
      {/* It sits on the edge of what it is about. */}
      <ReactionBar reactions={comment} onToggle={request} className="relative -mt-6 ml-4" />
    </div>
  )
}

const props: Props<ReactionBarProps, ComponentProps<'div'>> = {
  reactions: { type: '{ id, label, icon, count, active?, color? }[]', required: true, text: 'What people can react with. The icon is an outline that fills in, and color is how it looks once pressed.' },
  onToggle: { type: '(id, active, signal) => unknown', required: true, text: 'Saves one reaction. If it rejects it is tried once more, and then quietly taken back.' },
  onError: { type: '(error, id) => void', text: 'Gets what onToggle threw, for your logs. Nothing is shown to the person.' },
}

export const doc: Doc = {
  group: 'Actions',
  title: 'Reaction bar',
  icon: heartPath,
  text: 'Reactions that count the moment you press them. They are saved in the background, and nobody gets an error over a like.',
  waits: 'Counts before the server',
  fails: 'Retries, then rolls back',
  undone: 'Press it again',
  keys: [['Enter', 'Reacts, or takes it back']],
  code: `<ReactionBar
  reactions={[
    { id: "love", label: "Love", icon: <Heart />, count: 9, color: "#f43f5e" },
  ]}
  onToggle={(id, active, signal) => react(id, active, { signal })}
/>`,
  Demo: Comment,
  props,
  rest: 'It also takes every prop of a div. aria-label names the group.',
  examples: [
    { title: 'Just one', text: 'A single reaction works as a like button. Without a colour it takes your accent.', code: "reactions={[{ id: 'star', label: 'Star', icon: <Star />, count: 128 }]}", Demo: () => <div className="flex justify-center"><ReactionBar aria-label="Favourite" reactions={[{ id: 'star', label: 'Star', icon: star, count: 128 }]} onToggle={request} /></div> },
    { title: 'Part of the page', text: 'Drop the frame with className when it belongs to a toolbar.', code: 'className="border-0 bg-transparent p-0 shadow-none"', Demo: () => <div className="flex justify-center"><ReactionBar reactions={[{ id: 'love', label: 'Love', icon: heart, count: 31, color: '#f43f5e' }, { id: 'follow', label: 'Follow up', icon: flag, count: 7 }]} onToggle={request} className="border-0 bg-transparent p-0 shadow-none" /></div> },
  ],
}
