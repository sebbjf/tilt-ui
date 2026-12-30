// One command installs every component, or one prompt has your agent do it.
import { useState } from 'react'
import { installAllPrompt, names } from './catalog'
import { AgentLogos, RunnerTabs, ToolLogos } from './logos'
import { Command, CopyButton, installCommand, runners } from './ui'

export function Install() {
  const [runner, setRunner] = useState('npm')
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
      <RunnerTabs value={runner} onChange={setRunner} />
      <div className="w-full min-w-0">
        <Command text={installCommand('all').replace('npx', runners[runner]!)} />
      </div>
      <p className="text-sm text-muted-foreground">All {names.length} components. You need:</p>
      <ToolLogos />
      <div className="mt-6 flex w-full flex-col items-center gap-4 rounded-3xl bg-panel p-5 sm:p-6">
        <p className="text-sm font-medium">Or let your agent install it.</p>
        <CopyButton text={installAllPrompt} className="h-10 rounded-full px-5">Copy prompt for your agent</CopyButton>
        <AgentLogos />
      </div>
    </div>
  )
}
