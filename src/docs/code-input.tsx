import { CodeInput, type CodeInputProps } from '@/components/ui/code-input'
import { checkCode, request } from '../fake-server'
import type { Doc, Props } from './types'

const props: Props<CodeInputProps> = {
  label: { type: 'string', required: true, text: 'The visible label.' },
  onVerify: { type: '(code) => Promise', required: true, text: 'Runs on the last digit. Rejecting clears the code and asks again. Limit the tries on your server.' },
  length: { type: 'number', default: '6', text: 'How many digits.' },
  hintText: { type: 'string', text: 'The line under the boxes before anything is typed.' },
  pendingText: { type: 'string', default: '"Checking…"', text: 'That line while it checks.' },
  successText: { type: 'string', default: '"Verified"', text: 'That line when the code is right.' },
  errorText: { type: 'string', default: '"That code isn’t right. Try again."', text: 'That line when it is wrong.' },
  name: { type: 'string', text: 'Sends the code with a form.' },
  disabled: { type: 'boolean', default: 'false', text: 'Blocks typing.' },
}

export const doc: Doc = {
  group: 'Forms',
  title: 'Code input',
  icon: 'M3 7h5v10H3zM10 7h5v10h-5zM17 7h4v10h-4',
  text: 'Checks the code on the last digit. The right one here is 123456.',
  waits: 'Boxes press in turn',
  fails: 'Clears and asks again',
  keys: [['0–9', 'Fills the next box'], ['Backspace', 'Clears the last one'], ['Ctrl V', 'Pastes the whole code']],
  code: `<CodeInput
  label="Verification code"
  onVerify={(code) => verify(code)}
/>`,
  Demo: () => <CodeInput label="Verification code" hintText="We sent it to ada@example.com" onVerify={checkCode} />,
  props,
  rest: 'It also takes className.',
  examples: [
    { title: 'Four digits', text: 'For a PIN. Any four digits work here.', code: 'length={4}', Demo: () => <CodeInput label="PIN" length={4} hintText="Any four digits" onVerify={request} className="max-w-60" /> },
    { title: 'Custom text', text: 'You can replace every line under the boxes. The right code is 123456 here too.', code: 'errorText="That code has expired."\nhintText="It lasts ten minutes"', Demo: () => <CodeInput label="Sign-in code" hintText="It lasts ten minutes" pendingText="Signing you in…" errorText="That code has expired." onVerify={checkCode} /> },
  ],
}
