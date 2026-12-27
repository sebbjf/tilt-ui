import { type ComponentProps, useState } from 'react'
import { AvailabilityInput, type AvailabilityInputProps } from '@/components/ui/availability-input'
import { request } from '../fake-server'
import type { Doc, Props } from './types'

const taken = ['ada', 'admin', 'design', 'hana', 'tilt']

const lookup = (name: string) =>
  request().then(() => {
    const used = taken.includes(name.toLowerCase())
    return { available: !used, suggestions: used ? [`${name}-hq`, `${name}27`, `hey-${name}`] : [] }
  })

function Address() {
  const [claimed, setClaimed] = useState('')
  return (
    <form
      className="min-h-52"
      onSubmit={(event) => {
        event.preventDefault()
        setClaimed(String(new FormData(event.currentTarget).get('address')))
      }}
    >
      <AvailabilityInput name="address" label="Your public address" prefix placeholder="ada" required check={lookup} />
      <button type="submit" className="h-10 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground shadow-xs transition-[scale] duration-150 active:scale-[0.97] pointer-coarse:h-11">
        Claim address
      </button>
      <p role="status" className="mt-2 min-h-5 truncate text-center text-sm text-muted-foreground">{claimed && `${location.host}/${claimed} is yours.`}</p>
    </form>
  )
}

function Subdomain() {
  return <AvailabilityInput label="Workspace address" suffix=".tilt.app" placeholder="design" check={lookup} />
}

function Words() {
  return <AvailabilityInput label="Project slug" defaultValue="tilt" delay={800} availableText="It’s yours if you want it" takenText="Someone got there first" check={lookup} />
}

const props: Props<AvailabilityInputProps, ComponentProps<'input'>> = {
  label: { type: 'string', required: true, text: 'Shown above the field.' },
  check: { type: '(value, signal) => Promise<{ available, suggestions? }>', required: true, text: 'Asks the server. Rejecting means it could not check, which reads differently from taken.' },
  defaultValue: { type: 'string', default: '""', text: 'The value at the start. It is checked at once after the delay.' },
  prefix: { type: 'string | boolean', text: 'Fixed text before the value. On its own, without a text, it is the address of the site it runs on.' },
  suffix: { type: 'string', text: 'Fixed text after the value.' },
  delay: { type: 'number', default: '400', text: 'Pause in typing before it checks, in ms.' },
  checkingText: { type: 'string', default: '"Checking…"', text: 'Shown when a check takes longer than 150 ms.' },
  availableText: { type: 'string', default: '"Available"', text: 'Shown when the value is free.' },
  takenText: { type: 'string', default: '"Already taken"', text: 'Shown when it is taken. A form cannot be sent with it.' },
  errorText: { type: 'string', default: '"Couldn’t check."', text: 'Shown when check rejects.' },
  retryText: { type: 'string', default: '"Retry"', text: 'Checks again.' },
  suggestionsText: { type: 'string', default: '"Suggestions"', text: 'Names the list of suggestions for screen readers.' },
  onChange: { type: '(event) => void', text: 'Runs on typing, as on an input. Picking a suggestion does not call it.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Availability input',
  icon: 'M4 7h16v10H4zM8 12l3 3 5-6',
  text: 'Says whether a name is free while you type it. Try ada, which is taken, and pick one of the suggestions.',
  waits: 'Checks after a pause',
  fails: 'Checks again by itself',
  code: `<AvailabilityInput
  label="Your public address"
  prefix // the address of your site
  check={(name, signal) =>
    fetch(\`/api/names/\${name}\`, { signal }).then((r) => r.json())
  }
/>`,
  Demo: Address,
  props,
  rest: 'It also takes the props of a text input, such as name and required.',
  examples: [
    { title: 'A suffix', text: 'The fixed part can follow the value, as in a subdomain.', code: 'suffix=".tilt.app"', Demo: Subdomain },
    { title: 'Custom text', text: 'It starts with a taken value and shows a custom message for it.', code: 'defaultValue="tilt"\ntakenText="Someone got there first"', Demo: Words },
  ],
}
