// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { UndoList } from '@/components/ui/undo-list'

// jsdom has no matchMedia. Reduced motion also skips the animations it cannot run.
beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: true })))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const items = ['One', 'Two', 'Three'].map((title) => ({ id: title.toLowerCase(), title }))
const setup = (onCommit = vi.fn<(ids: string[]) => unknown>()) => ({ onCommit, ...render(<UndoList label="Inbox" defaultItems={items} onCommit={onCommit} />) })
const rows = () => screen.queryAllByRole('button', { name: /^Archive / }).map((b) => b.getAttribute('aria-label')!.slice(8))
const archive = (title: string) => fireEvent.click(screen.getByRole('button', { name: `Archive ${title}` }))
const undoButton = () => screen.queryByRole('button', { name: 'Undo' })
/** The time to undo is a CSS animation, so its end is what commits. */
const timeUp = () =>
  act(async () => {
    const bar = document.querySelector('[style*="animation-duration"]')!
    // jsdom has no AnimationEvent, so React listens for the prefixed name.
    fireEvent(bar, new Event('webkitAnimationEnd', { bubbles: true }))
  })

test('works: removes at once and commits several together when the time is over', async () => {
  const { onCommit } = setup()
  archive('One')
  archive('Three')
  expect(rows()).toEqual(['Two'])
  expect(screen.getByRole('status').textContent).toBe('2 archived. Undo?')
  expect(onCommit).not.toHaveBeenCalled()
  await timeUp()
  expect(onCommit.mock.calls).toEqual([[['one', 'three']]])
  expect(undoButton()).toBeNull()
})

test.each([
  ['the button', () => fireEvent.click(undoButton()!)],
  ['Ctrl+Z', () => fireEvent.keyDown(screen.getByRole('list'), { key: 'z', ctrlKey: true })],
])('undoes: %s puts everything back in its place and nothing is sent', (_, undo) => {
  const { onCommit, unmount } = setup()
  archive('Two')
  archive('One')
  undo()
  expect(rows()).toEqual(['One', 'Two', 'Three'])
  expect(undoButton()).toBeNull()
  unmount()
  expect(onCommit).not.toHaveBeenCalled()
})

test('slow: rows stay gone while it commits, and nothing is sent twice', async () => {
  const onCommit = vi.fn(() => new Promise<void>(() => {}))
  setup(onCommit)
  archive('One')
  await timeUp()
  expect(rows()).toEqual(['Two', 'Three'])
  expect(undoButton()).toBeNull()
  fireEvent(window, new Event('pagehide'))
  expect(onCommit).toHaveBeenCalledTimes(1)
  // A removal while the first one is still on its way is a batch of its own.
  archive('Two')
  await timeUp()
  expect(onCommit.mock.calls).toEqual([[['one']], [['two']]])
})

test('fails: puts the items back, says so, and clears the message on the next removal', async () => {
  setup(vi.fn(() => Promise.reject(new Error('no'))))
  archive('Two')
  await timeUp()
  expect(rows()).toEqual(['One', 'Two', 'Three'])
  expect(screen.getByRole('status').textContent).toBe('Couldn’t archive, so everything is back.')
  archive('One')
  expect(screen.queryByText('Couldn’t archive, so everything is back.')).toBeNull()
})

test.each([
  ['closing the tab', () => fireEvent(window, new Event('pagehide'))],
  ['unmounting', () => cleanup()],
])('works: %s does not lose what was removed', (_, leave) => {
  const { onCommit } = setup()
  archive('One')
  leave()
  expect(onCommit.mock.calls).toEqual([[['one']]])
})
