import { useRef } from 'react'
import { MessageThread, type MessageThreadHandle, type MessageThreadProps } from '@/components/ui/message-thread'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const answers = ['Perfect, see you there.', 'I’ll bring the maps.', 'Sounds good to me.']

function Trip() {
  const thread = useRef<MessageThreadHandle>(null)
  const count = useRef(0)
  return (
    <MessageThread
      ref={thread}
      label="Chat with Hana"
      defaultMessages={[
        { id: 'a', from: 'Hana Sato', text: 'The train leaves at 9:40.' },
        { id: 'b', from: 'Hana Sato', text: 'Shall we meet at the station?' },
        { id: 'c', text: 'Yes, by the big clock.' },
        { id: 'd', from: 'Hana Sato', text: 'What time suits you?' },
      ]}
      onSend={async () => {
        await request()
        const at = count.current++
        // Hana has three things to say, and then she is on the train.
        if (at < answers.length) setTimeout(() => thread.current?.receive({ id: `answer-${at}`, from: 'Hana Sato', text: answers[at]! }), 1500)
      }}
    />
  )
}

function Incoming() {
  const thread = useRef<MessageThreadHandle>(null)
  const count = useRef(0)
  return (
    <div className="space-y-3">
      <MessageThread
        ref={thread}
        label="Deploys"
        className="h-72"
        defaultMessages={Array.from({ length: 8 }, (_, i) => ({ id: `old-${i}`, from: 'Build bot', text: `Version 1.${i} is live.` }))}
        onSend={request}
      />
      <button
        type="button"
        onClick={() => {
          const at = count.current++
          thread.current?.receive({ id: `new-${at}`, from: 'Build bot', text: `Version 1.${at + 8} is live.` })
        }}
        className="mx-auto block h-10 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-xs transition-colors hover:bg-accent pointer-coarse:h-11"
      >
        Receive one
      </button>
    </div>
  )
}

const props: Props<MessageThreadProps> = {
  label: { type: 'string', required: true, text: 'Names the conversation for screen readers.' },
  onSend: { type: '(text, signal) => unknown', required: true, text: 'Sends one message, once the one before it has settled. Rejecting marks it as not sent. It is never repeated without asking, so nothing is said twice. The signal aborts when the thread leaves the page.' },
  defaultMessages: { type: '{ id, text, from? }[]', default: '[]', text: 'The messages at the start, oldest first. Without from it is the person’s own. Change the key to load another conversation.' },
  ref: { type: 'Ref<{ receive(message) }>', text: 'Call receive when a message comes in. It only scrolls if the person is at the end.' },
  placeholder: { type: 'string', default: '"Write a message"', text: 'Shown in the empty box, and names it.' },
  sendText: { type: 'string', default: '"Send"', text: 'Names the send button.' },
  sendingText: { type: 'string', default: '"Sending…"', text: 'Under the last message while it is on its way.' },
  sentText: { type: 'string', default: '"Sent"', text: 'Under the last message once it has arrived.' },
  failedText: { type: 'string', default: '"Not sent"', text: 'Under each message that was refused.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Sends the message again, as the newest one.' },
  deleteText: { type: 'string', default: '"Delete"', text: 'Drops the message that was not sent.' },
  newText: { type: 'string', default: '"New messages"', text: 'The button that goes to the end, when something came in while reading further up.' },
  emptyText: { type: 'string', default: '"No messages yet"', text: 'Shown before the first message.' },
  youText: { type: 'string', default: '"You"', text: 'Says whose the person’s own messages are, for screen readers.' },
}

export const doc: Doc = {
  group: 'Lists',
  title: 'Message thread',
  icon: 'M21 12a8 8 0 0 1-8 8H4l1.8-3.2A8 8 0 1 1 21 12zM9 10.5h7M9 14h4',
  text: 'A conversation where your message is there the moment you press Enter. If it can’t be sent it stays, with your words in it.',
  waits: 'Shows first, sends in order',
  fails: 'Keeps the text, asks you',
  keys: [['Enter', 'Sends'], ['Shift Enter', 'Starts a new line']],
  code: `<MessageThread
  ref={thread}
  label="Chat with Hana"
  defaultMessages={messages}
  onSend={(text, signal) => sendMessage(text, { signal })}
/>

// When one comes in:
thread.current?.receive({ id, from: "Hana Sato", text })`,
  Demo: Trip,
  props,
  rest: 'It also takes className. It is 24rem tall unless you give it another height.',
  examples: [
    { title: 'While you read', text: 'Scroll up and receive one. The page stays where you are, and a button takes you to the end.', code: 'thread.current?.receive({\n  id: "42",\n  from: "Build bot",\n  text: "Version 1.8 is live.",\n})', Demo: Incoming },
    { title: 'From nothing', text: 'An empty thread says so until the first message.', code: 'emptyText="Ask us anything"\nplaceholder="Your question"\nclassName="h-64"', Demo: () => <MessageThread label="Support" emptyText="Ask us anything" placeholder="Your question" className="h-64" onSend={request} /> },
  ],
}
