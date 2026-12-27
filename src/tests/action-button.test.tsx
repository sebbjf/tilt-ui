// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ActionButton } from '@/components/ui/action-button'

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom has no matchMedia. Reduced motion also skips the animations it cannot run.
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const button = () => screen.getByRole('button')
const press = async () => {
  fireEvent.click(button())
  await wait(0)
}
const said = () => screen.getByRole('status').textContent

test('works: reports the result and goes back to idle', async () => {
  const onSuccess = vi.fn()
  render(<ActionButton action={async () => 42} onSuccess={onSuccess}>Save</ActionButton>)
  await press()
  expect(onSuccess).toHaveBeenCalledWith(42)
  expect(button().dataset.status).toBe('success')
  expect(said()).toBe('Done')
  await wait(2000)
  expect(button().dataset.status).toBe('idle')
  expect(said()).toBe('')
})

test('works: with resetAfter Infinity it stays done and does not run again', async () => {
  const action = vi.fn()
  render(<ActionButton action={action} resetAfter={Infinity}>Pay</ActionButton>)
  await press()
  await wait(60_000)
  await press()
  expect(button().dataset.status).toBe('success')
  expect(action).toHaveBeenCalledTimes(1)
})

test('slow: shows the spinner only after a moment and ignores more presses', async () => {
  let finish!: () => void
  const action = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  render(<ActionButton action={action}>Save</ActionButton>)
  await press()
  expect(button().getAttribute('aria-busy')).toBe('true')
  expect(said()).toBe('')
  await wait(150)
  expect(said()).toBe('Working')
  await press()
  expect(action).toHaveBeenCalledTimes(1)
  await act(async () => finish())
  expect(said()).toBe('Done')
  expect(button().getAttribute('aria-busy')).toBeNull()
})

test.each([
  ['rejects', () => Promise.reject(new Error('no'))],
  ['throws', () => {
    throw new Error('no')
  }],
])('fails: when the action %s it says so and the next press retries', async (_, fail) => {
  const action = vi.fn<() => unknown>().mockImplementationOnce(fail)
  const onError = vi.fn()
  render(<ActionButton action={action} onError={onError}>Save</ActionButton>)
  await press()
  expect(screen.getByRole('alert').textContent).toBe('Try again')
  expect(onError).toHaveBeenCalledWith(new Error('no'))
  await press()
  expect(action).toHaveBeenCalledTimes(2)
  expect(button().dataset.status).toBe('success')
  expect(screen.getByRole('alert').textContent).toBe('')
})
