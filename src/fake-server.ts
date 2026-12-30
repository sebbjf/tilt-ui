// Stands in for a server on the demo page.
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** How the pretend server behaves. The demos work until someone asks to see them fail. */
export const networks = ['Works', 'Slow', 'Fails']
let network = networks[0]!
const listeners = new Set<() => void>()
export const setNetwork = (next: string) => {
  network = next
  listeners.forEach((listener) => listener())
}
export const getNetwork = () => network
export const onNetwork = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The answer of a server in that mood, for a demo that keeps its own. */
export async function respond(mode: string) {
  await wait(mode === 'Slow' ? 2800 : 700)
  if (mode === 'Fails') throw new Error('The server said no.')
}

// No arguments of its own: demos hand it straight to onCommit, which would pass it the rows.
export const request = () => respond(network)

export const checkCode = (code: string) =>
  request().then(() => {
    if (code !== '123456') throw new Error('Wrong code.')
  })

export async function upload(_file: File, { onProgress, signal }: { onProgress: (f: number) => void; signal: AbortSignal }) {
  for (let p = 0; p < 1; ) {
    await wait(network === 'Slow' ? 500 : 200)
    signal.throwIfAborted()
    p = Math.min(1, p + 0.08)
    onProgress(p)
    if (p > 0.6 && network === 'Fails') throw new Error('The connection dropped.')
  }
}

export function sampleFiles() {
  const cover = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="#d6c7ae" d="M0 0h40v40H0z"/><path fill="#5d6f5c" d="m0 40 15-20 9 11 6-7 10 16z"/><circle cx="29" cy="12" r="4" fill="#fff"/></svg>'
  const files = new DataTransfer()
  files.items.add(new File([cover, ' '.repeat(840_000)], 'lisbon-cover.svg', { type: 'image/svg+xml' }))
  files.items.add(new File([new Uint8Array(2_400_000)], 'budget-2027.pdf', { type: 'application/pdf' }))
  files.items.add(new File([new Uint8Array(18_000)], 'meeting-notes.md', { type: 'text/markdown' }))
  return files.files
}
