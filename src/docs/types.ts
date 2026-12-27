import type { ComponentType } from 'react'

/** In the order they are listed. */
export const groups = {
  Actions: 'Buttons and switches, and what happens after you press them.',
  Forms: 'Fields that check, save and keep what was typed.',
  Lists: 'Rows that move, load and come back.',
  Feedback: 'Says what is going on, and what to do about it.',
  Charts: 'Numbers that load, compare and answer when you point at them.',
  Dashboard: 'The frame around them: navigation, tables, filters and panels.',
}

export type PropDoc = { type: string; text: string; default?: string; required?: true }

/** Every prop the component adds, and any native one worth a mention. One that is missing or misspelled does not compile. */
export type Props<Own, Native = { className?: string }> = Record<Exclude<keyof Own, keyof Native>, PropDoc> & Partial<Record<keyof Own, PropDoc>>

export type Example = { title: string; text: string; code: string; Demo: ComponentType }

/** What the page says about a component. */
export type Doc = {
  group: keyof typeof groups
  title: string
  icon: string
  /** The first sentence is also its line in the lists. */
  text: string
  /** What it does in each bad moment, in a few words. */
  waits: string
  fails: string
  undone?: string
  /** Keys that do something beyond Tab. */
  keys?: [key: string, does: string][]
  code: string
  Demo: ComponentType
  /** Its demo never asks the pretend server, so there is nothing to make slow or fail. */
  offline?: true
  /** What the landing dares you to try with it. Only for those in `featured`. */
  dare?: string
  props: Record<string, PropDoc>
  /** Functions it comes with, by how they are called, and their options. */
  api?: Record<string, Record<string, PropDoc>>
  /** The native props it also takes. */
  rest: string
  /** Two more uses, for the parts of the API the main demo does not show. */
  examples: Example[]
}
