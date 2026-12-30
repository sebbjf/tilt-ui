// The first page of the docs: what a project needs before its first component.
import { useState } from 'react'
import { agentPrompt, catalog, names } from './catalog'
import { Code, OnThisPage, Section } from './component-page'
import { RunnerTabs, ToolCards } from './logos'
import { buttonClass, Command, CopyButton, Icon, installCommand, runners, Tabs } from './ui'

const sections = ['What you need', 'Set up shadcn', 'Add a component', 'Use it', 'Colours', 'With an agent']

const usage = `import { ActionButton } from '@/components/ui/action-button'

export function SaveButton() {
  return (
    <ActionButton action={() => fetch('/api/save', { method: 'POST' })}>
      Save changes
    </ActionButton>
  )
}`

const colours = `:root {
  --primary: oklch(0.55 0.22 293);
  --primary-foreground: oklch(0.99 0 0);
}`

const link = 'rounded font-medium text-foreground underline underline-offset-4'
const note = 'text-sm leading-6 text-pretty text-muted-foreground'

export function SetupPage() {
  const [project, setProject] = useState('Existing project')
  const [runner, setRunner] = useState('npm')
  const run = (command: string) => command.replace('npx', runners[runner]!)
  const first = names[0]!

  return (
    <div className="mx-auto w-full max-w-[62rem] gap-x-12 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_11rem] lg:pt-6">
      <article className="@container min-w-0">
        <h1 className="text-3xl font-medium tracking-[-0.035em] sm:text-4xl">Setup</h1>
        <p className="mt-3 max-w-[60ch] text-pretty text-muted-foreground">Get your project ready once. After that, each component is one command.</p>

        <Section name="setup" title="What you need">
          <ToolCards />
        </Section>

        <Section name="setup" title="Set up shadcn">
          <p className={note}>Already have a <code className="font-mono text-[0.8125rem] text-foreground">components.json</code>? Skip this step.</p>
          <div className="my-4 flex flex-wrap gap-2">
            <Tabs label="Project" options={['Existing project', 'New project']} value={project} onChange={setProject} />
            <RunnerTabs value={runner} onChange={setRunner} />
          </div>
          <Command text={run(`npx shadcn@latest init${project === 'New project' ? ' -t vite' : ''}`)} />
          <p className={`mt-4 ${note}`}>
            {project === 'New project'
              ? <>This starts one with Vite. For Next.js, use <code className="font-mono text-[0.8125rem] text-foreground">-t next</code>.</>
              : <>With Vite, add Tailwind and the <code className="font-mono text-[0.8125rem] text-foreground">@/</code> alias first. <a href="https://ui.shadcn.com/docs/installation/vite" className={link}>shadcn’s guide</a> has both.</>}
          </p>
        </Section>

        <Section name="setup" title="Add a component">
          <Command text={run(installCommand('action-button'))} />
          <p className={`mt-4 ${note}`}>The file is copied to <code className="font-mono text-[0.8125rem] text-foreground">components/ui</code>, along with any hook or animation it needs. You can edit it.</p>
        </Section>

        <Section name="setup" title="Use it">
          <Code code={usage} />
          <p className={`mt-4 ${note}`}>If the action throws or rejects, the button says so and the next press tries again. <code className="font-mono text-[0.8125rem] text-foreground">fetch</code> does not reject on a 404 or 500, so throw on those yourself.</p>
        </Section>

        <Section name="setup" title="Colours">
          <p className={`mb-4 ${note}`}>Components use your shadcn tokens, so they match your project, dark mode included. Change a token in your main CSS file and they all follow.</p>
          <Code code={colours} />
        </Section>

        <Section name="setup" title="With an agent">
          <p className={`mb-4 ${note}`}>This prompt lists every component and lets your agent install only the ones your project needs.</p>
          <CopyButton text={agentPrompt}>Copy prompt for your agent</CopyButton>
          <p className={`mt-6 mb-4 ${note}`}>Or add the skill. Your agent then knows which component fits each action, and can audit your app for the ones that fail silently.</p>
          <Command text={run('npx skills add sebbjf/tilt-ui')} />
          <p className={`mt-6 mb-4 ${note}`}>For the shadcn MCP server, add the registry to <code className="font-mono text-[0.8125rem] text-foreground">components.json</code>.</p>
          <Code code={`"registries": {\n  "@tilt": "${location.origin}/r/{name}.json"\n}`} />
        </Section>

        <a href={`/${first}`} className={`${buttonClass} mt-14`}>
          Next: {catalog[first]!.title}
          <Icon path="m9 6 6 6-6 6" />
        </a>
      </article>
      <OnThisPage name="setup" sections={sections} />
    </div>
  )
}
