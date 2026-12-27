// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AutosaveField } from '@/components/ui/autosave-field'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const field = () => screen.getByRole('textbox')
const type = (value: string) => fireEvent.change(field(), { target: { value } })
const said = () => screen.getByRole('status').textContent
const alerted = () => screen.getByRole('alert').textContent
const retry = () => screen.queryByRole('button', { name: 'Retry' })
type Save = (value: string, signal: AbortSignal) => unknown
const setup = (onSave = vi.fn<Save>()) => ({ onSave, ...render(<AutosaveField label="Notes" defaultValue="old" onSave={onSave} />) })

test('works: saves after a pause in typing', async () => {
  const { onSave } = setup()
  type('a')
  await wait(500)
  type('ab')
  await wait(799)
  expect(onSave).not.toHaveBeenCalled()
  await wait(1)
  expect(onSave).toHaveBeenCalledExactlyOnceWith('ab', expect.any(AbortSignal))
  expect(said()).toBe('Saved')
})

test('works: leaving the field saves without waiting', async () => {
  const { onSave } = setup()
  type('new')
  fireEvent.blur(field())
  await wait(0)
  expect(onSave).toHaveBeenCalledExactlyOnceWith('new', expect.any(AbortSignal))
  expect(said()).toBe('Saved')
})

test('works: leaving the page before the pause ran out still sends the words', () => {
  const { onSave, unmount } = setup()
  type('new')
  unmount()
  expect(onSave).toHaveBeenCalledExactlyOnceWith('new', expect.any(AbortSignal))
})

test('undoes: typing back the saved text does not save', async () => {
  const { onSave } = setup()
  type('new')
  type('old')
  await wait(5000)
  expect(onSave).not.toHaveBeenCalled()
  expect(said()).toBe('Saved')
})

test('slow: a newer save aborts the old one, whose answer no longer counts', async () => {
  const finish: (() => void)[] = []
  const { onSave } = setup(vi.fn<Save>(() => new Promise<void>((resolve) => finish.push(resolve))))
  type('first')
  await wait(800 + 150)
  expect(said()).toBe('Saving…')
  type('second')
  await wait(800)
  expect(onSave.mock.calls[0]![1].aborted).toBe(true)
  expect(onSave.mock.calls[1]![1].aborted).toBe(false)
  await act(async () => finish[0]!())
  expect(said()).not.toBe('Saved')
  await act(async () => finish[1]!())
  expect(said()).toBe('Saved')
})

const fails = () => Promise.reject(new Error('no'))

test('fails: retries by itself and a later try can save', async () => {
  const { onSave } = setup(vi.fn<Save>().mockImplementationOnce(fails))
  type('new')
  await wait(800)
  expect(said()).toBe('Not saved yet, trying again')
  expect(alerted()).toBe('')
  await wait(1500)
  expect(onSave).toHaveBeenCalledTimes(2)
  expect(said()).toBe('Saved')
})

test('fails: after three retries it says so, and Retry saves', async () => {
  const { onSave } = setup(vi.fn<Save>(fails))
  type('new')
  await wait(800)
  for (const [ms, calls] of [[1500, 2], [4000, 3], [10000, 4]] as const) {
    expect(retry()).toBeNull()
    await wait(ms)
    expect(onSave).toHaveBeenCalledTimes(calls)
  }
  expect(alerted()).toBe('Couldn’t save')
  onSave.mockImplementation(() => {})
  fireEvent.click(retry()!)
  await wait(0)
  expect(onSave).toHaveBeenLastCalledWith('new', expect.any(AbortSignal))
  expect(said()).toBe('Saved')
  expect(retry()).toBeNull()
  expect(document.activeElement).toBe(field())
})

test('undoes: after a failed send, going back to the old text saves it again', async () => {
  // The server may or may not have the failed text, so the old one is sent too.
  const { onSave } = setup(vi.fn<Save>().mockImplementationOnce(fails))
  type('new')
  await wait(800)
  type('old')
  await wait(800)
  expect(onSave).toHaveBeenLastCalledWith('old', expect.any(AbortSignal))
  expect(said()).toBe('Saved')
})
