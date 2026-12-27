// Every component, from its file in docs/. A new file there shows up by itself.
import { groups, type Doc } from './docs/types'
import { installCommand } from './ui'

const files = import.meta.glob<Doc>('./docs/*.tsx', { eager: true, import: 'doc' })

export const catalog: Record<string, Doc> = Object.fromEntries(Object.entries(files).map(([path, doc]) => [path.slice('./docs/'.length, -'.tsx'.length), doc]))

/** The names under each heading, from A to Z. A heading with nothing under it is left out. */
export const grouped = Object.entries(groups).map(([title, text]) => ({
  title,
  text,
  names: Object.keys(catalog).filter((name) => catalog[name]!.group === title).sort(),
})).filter((group) => group.names.length)

export const names = grouped.flatMap((group) => group.names)

const about = 'They are React components for actions that can wait, fail or be undone.\nThe project needs React, Tailwind 4 and shadcn (a components.json).'

const rules = `- Read each installed file in components/ui before using it: its props are typed there. Do not guess them.
- Pass the project's real requests. They must throw or reject on failure, and fetch does not do that on a 404 or 500.
- Keep the project's own tokens and copy.
- Finish with the project's typecheck or build, then say what you replaced.`

/** For an agent that picks what the project needs: one line per component is enough to choose. */
export const agentPrompt = () => `Add Tilt UI components to this project. ${about}

Look through the project's buttons, lists, inputs, feedback and charts first. Install only what replaces or completes something there, all in one command:
${installCommand('<name>')}

Components, by <name>:
${grouped.map((group) => `${group.title}\n${group.names.map((name) => `- ${name}: ${catalog[name]!.text.split('. ')[0]!.replace(/\.$/, '')}`).join('\n')}`).join('\n')}

Then:
${rules}`

/** For an agent that installs the lot. */
export const installAllPrompt = () => `Add every Tilt UI component to this project. ${about} Run:
${installCommand('all')}

Then use them where they replace the project's own buttons, lists and inputs:
${rules}`

/** At the top of the landing, in this order. Each needs a `dare`. */
export const featured = ['photo-folder', 'nest-switch', 'prompt-box', 'hold-button', 'status-pill', 'file-queue']
