import type { ComponentProps } from 'react'
import { FileQueue, type FileQueueProps } from '@/components/ui/file-queue'
import { FilesDemo } from '../demos'
import { upload } from '../fake-server'
import type { Doc, Props } from './types'

const props: Props<FileQueueProps, ComponentProps<'div'>> = {
  upload: { type: '(file, { onProgress, signal }) => Promise', required: true, text: 'Sends one file. Report progress from 0 to 1 and stop when the signal aborts. The message of an Error it rejects with is shown on the row, so keep server details out of it.' },
  accept: { type: 'string', text: 'Allowed types, such as ".pdf, image/*". Checked on drop and paste too. Your server still has to check.' },
  maxSize: { type: 'number', text: 'The largest file, in bytes.' },
  maxFiles: { type: 'number', text: 'How many files fit in the list.' },
  concurrency: { type: 'number', default: '2', text: 'How many upload at the same time.' },
  onComplete: { type: '(results) => void', text: 'Runs when the queue is idle again, with what worked and what failed.' },
  label: { type: 'ReactNode', default: '"Choose files"', text: 'The first line of the drop zone.' },
  description: { type: 'ReactNode', default: '"or drop or paste them here"', text: 'The second line.' },
  disabled: { type: 'boolean', default: 'false', text: 'Takes no new files.' },
  labels: { type: 'Partial<FileQueueLabels>', text: 'Every other text, for translation.' },
  ref: { type: 'Ref<{ add(files) }>', text: 'Adds files from your own code.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'File queue',
  dare: 'Feed it files. Two at a time.',
  icon: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  text: 'Uploads two files at a time. Each one can be cancelled, retried or removed on its own.',
  waits: 'Progress on each file',
  fails: 'Retry on the row',
  undone: 'Cancel at any time',
  keys: [['Enter', 'Opens the file picker'], ['Ctrl V', 'Adds copied files']],
  code: `<FileQueue
  accept="image/*,.pdf"
  maxSize={5 * 1024 * 1024}
  upload={(file, { onProgress, signal }) =>
    send(file, { onProgress, signal })
  }
/>`,
  Demo: FilesDemo,
  props,
  rest: 'It also takes every prop of a div, except onDrop.',
  examples: [
    { title: 'With limits', text: 'Only images under 1 MB, three at most. Anything else is turned away with the reason.', code: 'accept="image/*"\nmaxSize={1024 * 1024}\nmaxFiles={3}', Demo: () => <FileQueue upload={upload} accept="image/*" maxSize={1024 * 1024} maxFiles={3} label="Add images" description="Up to 3, 1 MB each" /> },
    { title: 'One at a time', text: 'For a slow connection, or a server that wants them in order.', code: 'concurrency={1}', Demo: () => <FileQueue upload={upload} concurrency={1} label="Add documents" description="They go up in order" /> },
  ],
}
