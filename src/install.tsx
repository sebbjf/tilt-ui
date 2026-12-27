// One command installs every component, or one prompt has your agent do it.
import { useState } from 'react'
import { names } from './catalog'
import { AgentLogos, RunnerTabs, ToolLogos } from './logos'
import { Command, CopyButton, installCommand, runners } from './ui'

const prompt = () => `Add every Tilt UI component to this project. They are React components for actions that can wait, fail or be undone.
The project needs React, Tailwind 4 and shadcn. Run:
${installCommand('all')}
Then replace the matching buttons, lists and inputs, and keep the project's own tokens and copy.`

export function Install() {
  const [runner, setRunner] = useState('npm')
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4">
      <RunnerTabs value={runner} onChange={setRunner} />
      <div className="w-full min-w-0">
        <Command text={installCommand('all').replace('npx', runners[runner]!)} />
      </div>
      <p className="text-sm text-muted-foreground">All {names.length} components. You need:</p>
      <ToolLogos />
      <div className="mt-6 flex w-full flex-col items-center gap-4 rounded-3xl bg-panel p-5 sm:p-6">
        <p className="text-sm font-medium">Or let your agent install it.</p>
        <CopyButton text={prompt} className="h-10 rounded-full px-5">Copy prompt for your agent</CopyButton>
        <AgentLogos />
      </div>
    </div>
  )
}
