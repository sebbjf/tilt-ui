import { useEffect, useId, useRef, useState } from 'react'
import { PromptBox, type PromptBoxHandle, type PromptBoxProps } from '@/components/ui/prompt-box'
import { request, sampleFiles, upload } from '../fake-server'
import type { Doc, Props } from './types'

const styles: Record<string, string> = {
  Write: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  Ideas: 'M9 18h6M10 21h4M8.500 15a6 6 0 1 1 7 0z',
  Find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
}

function Modes() {
  const group = useId()
  const [mode, setMode] = useState('Write')
  return (
    <fieldset className="flex rounded-full bg-secondary p-0.5">
      <legend className="sr-only">Mode</legend>
      {Object.entries(styles).map(([name, path]) => (
        <label key={name} title={name} className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-[color,background-color,box-shadow] duration-200 has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-ring pointer-coarse:size-10">
          <input type="radio" name={group} aria-label={name} checked={mode === name} onChange={() => setMode(name)} className="sr-only" />
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d={path} /></svg>
        </label>
      ))}
    </fieldset>
  )
}

function WithFiles({ tray }: { tray?: 'above' | 'below' }) {
  const box = useRef<PromptBoxHandle>(null)
  useEffect(() => {
    // After StrictMode has mounted it twice.
    const timer = setTimeout(() => box.current?.addFiles(sampleFiles()))
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className={tray === 'above' ? 'min-h-52' : 'min-h-80'}>
      <PromptBox ref={box} label="Ask about your trip" placeholder="Ask about these files…" upload={upload} onSend={request} tray={tray} tools={<Modes />} />
    </div>
  )
}

const props: Props<PromptBoxProps> = {
  label: { type: 'string', required: true, text: 'Names the box for screen readers.' },
  upload: { type: '(file, { onProgress, signal }) => Promise<unknown>', required: true, text: 'Uploads one file as soon as it is added. What it resolves with comes back in onSend. Reject to offer a retry.' },
  onSend: { type: '({ text, files }) => unknown', required: true, text: 'Sends the lot once every file is up. If it rejects, the words and the files stay.' },
  tools: { type: 'ReactNode', text: 'Sits next to the attach button, such as a choice of model.' },
  tray: { type: '"below" | "above"', default: '"below"', text: 'Where the files go: as cards under the box, or as chips over it.' },
  ref: { type: 'Ref<{ addFiles }>', text: 'Adds files from your own code.' },
  accept: { type: 'string', text: 'The kinds of file the picker offers. Check what is dropped or pasted in upload.' },
  placeholder: { type: 'string', default: '"Ask anything"', text: 'Shown while it is empty.' },
  attachText: { type: 'string', default: '"Attach files"', text: 'Names the plus button and the tray.' },
  sendText: { type: 'string', default: '"Send"', text: 'Names the send button.' },
  removeText: { type: 'string', default: '"Remove"', text: 'Names the cross on each file.' },
  retryText: { type: 'string', default: '"Retry"', text: 'On a file that did not upload.' },
  failedText: { type: 'string', default: '"Didn’t upload"', text: 'Says what happened to that file.' },
  waitingText: { type: 'string', text: 'Shown after Send while files are still on their way.' },
  blockedText: { type: 'string', text: 'Shown when a file has to be retried or removed before it can be sent.' },
  errorText: { type: 'string', text: 'Shown when onSend rejects.' },
  className: { type: 'string', text: 'For the frame around the box and the tray.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Prompt box',
  dare: 'Send early. It waits for the files.',
  icon: 'M4 5h16v9H4zM5 18h3M11 18h3M17 18h2',
  text: 'A place to write, with a tray of files. Press send before they are up and it goes by itself when the last one lands.',
  waits: 'Sends when the files are up',
  fails: 'Keeps the words and the files',
  keys: [['Enter', 'Sends'], ['Shift Enter', 'Starts a new line'], ['Ctrl V', 'Attaches a copied file']],
  code: `<PromptBox
  label="Ask about your trip"
  upload={(file, { onProgress, signal }) => send(file, { onProgress, signal })}
  onSend={({ text, files }) => ask(text, files.map((f) => f.result))}
  tools={<ModelPicker />}
/>`,
  Demo: () => <WithFiles />,
  props,
  rest: 'Files can be picked, dropped or pasted.',
  examples: [
    { title: 'Files on top', text: 'As small chips over the box, for when the words matter more. The tray is not there until there is something in it.', code: 'tray="above"', Demo: () => <WithFiles tray="above" /> },
    { title: 'From your own button', text: 'Add files from anywhere on the page.', code: 'const box = useRef<PromptBoxHandle>(null)\n\nbox.current.addFiles(files)', Demo: Outside },
  ],
}

function Outside() {
  const box = useRef<PromptBoxHandle>(null)
  return (
    <div className="space-y-3">
      <PromptBox ref={box} label="Ask about the budget" upload={upload} onSend={request} />
      <button type="button" onClick={() => box.current!.addFiles([sampleFiles()[1]!])} className="mx-auto block h-10 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:bg-accent pointer-coarse:h-11">
        Add the budget
      </button>
    </div>
  )
}
