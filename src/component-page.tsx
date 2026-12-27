// One component at a time: the live demo with its code, then how to install it, what it does when things go wrong, and its props.
import { useEffect, useState, type ReactNode } from 'react'
import { catalog, names } from './catalog'
import type { PropDoc } from './docs/types'
import { RunnerTabs } from './logos'
import { Command, CopyButton, Highlight, Icon, installCommand, outcomes, runners, ServerTabs, Tabs } from './ui'

const square = 'grid size-10 place-items-center rounded-lg border border-input bg-card text-muted-foreground shadow-xs transition-[color,background-color] hover:bg-accent hover:text-foreground pointer-coarse:size-11'
const restart = 'M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5'

/** The page as Markdown, for a note or an agent. */
function markdown(name: string) {
  const { title, text, waits, fails, undone, keys, code, props, api, rest, examples } = catalog[name]!
  const list = (docs: Record<string, PropDoc>) =>
    Object.entries(docs).map(([key, p]) => `- \`${key}\`: \`${p.type}\`${p.required ? ', required' : ''}${p.default ? `, default \`${p.default}\`` : ''}. ${p.text}`).join('\n')
  const fence = (body: string, lang = 'tsx') => `\`\`\`${lang}\n${body}\n\`\`\``
  return [
    `# ${title}`,
    text,
    `## Install\n\n${fence(installCommand(name), 'sh')}`,
    `## Usage\n\n${fence(code)}`,
    `## When it goes wrong\n\n- Waits: ${waits}\n- Fails: ${fails}${undone ? `\n- Undone: ${undone}` : ''}`,
    `## More ways to use it\n\n${examples.map((e) => `### ${e.title}\n\n${e.text}\n\n${fence(e.code)}`).join('\n\n')}`,
    ...(keys ? [`## Keyboard\n\n${keys.map(([key, does]) => `- ${key}: ${does}`).join('\n')}`] : []),
    `## Props\n\n${list(props)}\n\n${rest}`,
    ...Object.entries(api ?? {}).map(([call, docs]) => `### ${call}\n\n${list(docs)}`),
  ].join('\n\n')
}

function PropList({ props }: { props: Record<string, PropDoc> }) {
  return (
    <dl className="divide-y border-y">
      {Object.entries(props).map(([key, prop]) => (
        <div key={key} className="grid gap-x-6 gap-y-1 py-3.5 @xl:grid-cols-[9rem_1fr]">
          <dt className="font-mono text-[0.8125rem] leading-6 font-medium">
            {key}
            {prop.required && <span className="block font-sans text-xs leading-4 font-normal text-muted-foreground">Required</span>}
          </dt>
          <dd className="min-w-0 text-sm leading-6">
            <p className="text-pretty">{prop.text}</p>
            <p className="font-mono text-xs leading-5 wrap-anywhere text-muted-foreground">
              {prop.type}
              {prop.default && ` = ${prop.default}`}
            </p>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Code on its dark sheet. A `long` one starts folded. */
export function Code({ code, long = false, className = 'rounded-xl' }: { code: string; long?: boolean; className?: string }) {
  const [open, setOpen] = useState(!long)
  return (
    <div className={`relative overflow-hidden bg-[oklch(0.18_0.005_286)] ${className}`}>
      <CopyButton text={() => code} className="absolute top-2.5 right-2.5 z-10 min-h-8 border-white/10 bg-[oklch(0.27_0.005_286)] px-3 py-1 text-white hover:bg-[oklch(0.32_0.005_286)] data-[status=error]:text-white">Copy</CopyButton>
      <pre tabIndex={0} className={`overflow-auto p-5 max-sm:pt-15 font-mono text-[0.8125rem] leading-relaxed text-[oklch(0.95_0_0)] ${open ? 'max-h-[36rem]' : 'max-h-44 overflow-hidden mask-b-from-20%'}`}>
        <Highlight code={code} />
      </pre>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="absolute bottom-4 left-1/2 h-9 -translate-x-1/2 rounded-lg bg-[oklch(0.27_0.005_286)] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.32_0.005_286)] pointer-coarse:h-11">
          View code
        </button>
      )}
    </div>
  )
}

type Css = { [key: string]: string | Css }
type RegistryItem = { files: { path: string; content: string }[]; cssVars?: { theme: Record<string, string> }; css?: Css }

const rules = (css: Css, indent = ''): string =>
  Object.entries(css).map(([key, value]) => (typeof value === 'string' ? `${indent}${key}: ${value};` : `${indent}${key} {\n${rules(value, `${indent}  `)}\n${indent}}`)).join('\n')

/** The same files the command installs, to copy by hand. */
function Manual({ name }: { name: string }) {
  const [item, setItem] = useState<RegistryItem | 'failed'>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/r/${name}.json`, { signal: controller.signal })
      .then((response) => response.json())
      .then(setItem, () => controller.signal.aborted || setItem('failed'))
    return () => controller.abort()
  }, [name, attempt])

  if (!item) return <p role="status" className="min-h-44 text-sm text-muted-foreground">Loading the files…</p>
  if (item === 'failed') {
    return (
      <p role="alert" className="text-sm">
        Couldn’t load the files.{' '}
        <button type="button" onClick={() => { setItem(undefined); setAttempt(attempt + 1) }} className="rounded font-medium underline underline-offset-4">Retry</button>
      </p>
    )
  }
  const css = [
    item.cssVars && rules({ '@theme': Object.fromEntries(Object.entries(item.cssVars.theme).map(([key, value]) => [`--${key}`, value])) }),
    item.css && rules(item.css),
  ].filter(Boolean).join('\n\n')
  const steps = [...item.files.map(({ path, content }) => ({ path, content })), ...(css ? [{ path: 'your main CSS file', content: css }] : [])]
  return (
    <ol className="space-y-6">
      {steps.map(({ path, content }) => (
        <li key={path}>
          <p className="mb-2.5 text-sm text-muted-foreground">Copy this into <code className="font-mono text-[0.8125rem] text-foreground">{path}</code></p>
          <Code code={content} long={content.length > 500} />
        </li>
      ))}
    </ol>
  )
}

function Installation({ name }: { name: string }) {
  const [way, setWay] = useState('Command')
  const [runner, setRunner] = useState('npm')
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Tabs label="Way to install" options={['Command', 'By hand']} value={way} onChange={setWay} />
        {way === 'Command' && <RunnerTabs value={runner} onChange={setRunner} />}
      </div>
      {way === 'Command' ? <Command text={installCommand(name).replace('npx', runners[runner]!)} /> : <Manual name={name} />}
    </>
  )
}

/** Where the reader is, among the sections of the page. */
export function OnThisPage({ name, sections }: { name: string; sections: string[] }) {
  const [current, setCurrent] = useState(sections[0]!)
  useEffect(() => {
    const read = () => {
      const passed = sections.filter((title) => document.getElementById(anchor(name, title))!.getBoundingClientRect().top < innerHeight * 0.2)
      const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2
      setCurrent(atEnd ? sections.at(-1)! : (passed.at(-1) ?? sections[0]!))
    }
    read()
    addEventListener('scroll', read, { passive: true })
    return () => removeEventListener('scroll', read)
  }, [name, sections])
  return (
    <nav aria-label="On this page" className="sticky top-12 hidden self-start text-sm @4xl:block">
      <p className="mb-2 pl-4 font-medium">On this page</p>
      <ul className="relative border-l">
        {/* One mark that slides. Every row is as tall as it is, so its place is a number of rows. */}
        <li aria-hidden="true" style={{ translate: `0 ${sections.indexOf(current) * 100}%` }} className="absolute top-0 -left-px flex h-8 w-0.5 py-1.5 motion-safe:transition-[translate] motion-safe:duration-500 motion-safe:ease-in-out">
          <span className="w-full rounded-full bg-primary" />
        </li>
        {sections.map((title) => (
          <li key={title}>
            <a
              href={`#${anchor(name, title)}`}
              aria-current={title === current || undefined}
              className="block h-8 truncate rounded-r pl-4 leading-8 text-muted-foreground transition-colors duration-300 hover:text-foreground aria-[current]:text-foreground"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** `undo-list/props`: the part before the slash is the component, so a section can be linked. */
const anchor = (name: string, title: string) => `${name}/${title.toLowerCase().replaceAll(' ', '-')}`

export function Section({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  const id = anchor(name, title)
  return (
    <section id={id} aria-label={title} className="mt-14">
      <h2 className="mb-5 text-xl font-medium tracking-[-0.02em]">
        <a href={`#${id}`} className="group rounded">
          {title}
          <span aria-hidden="true" className="ml-2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">#</span>
        </a>
      </h2>
      {children}
    </section>
  )
}

const withKeys = ['When it goes wrong', 'Installation', 'More ways to use it', 'Keyboard', 'Props']
const withoutKeys = withKeys.filter((title) => title !== 'Keyboard')

export function ComponentPage({ name }: { name: string }) {
  const { group, title, text, waits, fails, undone, keys, code, Demo, offline, examples, props, api, rest } = catalog[name]!
  const [round, setRound] = useState(0)
  const at = names.indexOf(name)
  const previous = names[(at + names.length - 1) % names.length]!
  const next = names[(at + 1) % names.length]!
  const moments = [
    { label: 'Waits', value: waits, path: outcomes.waiting },
    { label: 'Fails', value: fails, path: outcomes.failed },
    ...(undone ? [{ label: 'Undone', value: undone, path: outcomes.undone }] : []),
  ]

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-[62rem] flex-1 gap-x-12 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_11rem] lg:pt-6">
        <article key={name} className="@container min-w-0">
          {/* The buttons sit by the title, and under the text on a phone. */}
          <header className="grid items-center gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto]">
            <p className="text-sm text-muted-foreground sm:col-span-2">{group}</p>
            <h1 className="mt-1 text-3xl font-medium tracking-[-0.035em] sm:text-4xl">{title}</h1>
            <div className="flex gap-2 max-sm:order-last max-sm:mt-5">
              <CopyButton text={() => markdown(name)}>Copy page</CopyButton>
              <a href={`/${previous}`} aria-label={`Previous: ${catalog[previous]!.title}`} title={catalog[previous]!.title} className={square}><Icon path="m15 6-6 6 6 6" /></a>
              <a href={`/${next}`} aria-label={`Next: ${catalog[next]!.title}`} title={catalog[next]!.title} className={square}><Icon path="m9 6 6 6-6 6" /></a>
            </div>
            <p className="mt-3 max-w-[60ch] sm:col-span-2 text-pretty text-muted-foreground">{text}</p>
          </header>

          {/* The demo and the code that makes it, as one piece. */}
          <div className="mt-7 rounded-3xl bg-panel p-1.5">
            <section aria-label="Demo" className="relative grid min-h-96 content-center px-3 pt-18 pb-12 sm:min-h-112 sm:px-8">
              {!offline && <div className="absolute top-2 left-2"><ServerTabs /></div>}
              <button type="button" aria-label="Restart the demo" title="Restart the demo" onClick={() => setRound(round + 1)} className="group absolute top-2 right-2 grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-card hover:text-foreground pointer-coarse:size-11">
                <Icon path={restart} className="motion-safe:transition-[rotate] motion-safe:duration-500 motion-safe:ease-spring group-hover:rotate-45 group-active:rotate-180" />
              </button>
              <div key={round} className="mx-auto w-full max-w-md min-w-0"><Demo /></div>
            </section>
            <Code code={code} className="rounded-[1.125rem]" />
          </div>

          <Section name={name} title="When it goes wrong">
            <dl className={`grid gap-3 ${undone ? '@lg:grid-cols-3' : '@lg:grid-cols-2'}`}>
              {moments.map(({ label, value, path }) => (
                <div key={label} className="rounded-2xl bg-panel p-4 text-sm">
                  <dt className="flex items-center gap-2 text-muted-foreground"><Icon path={path} />{label}</dt>
                  <dd className="mt-2 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section name={name} title="Installation"><Installation name={name} /></Section>

          <Section name={name} title="More ways to use it">
            <div className="space-y-3">
              {examples.map(({ title, text, code, Demo }) => (
                <div key={title} className="rounded-3xl bg-panel p-1.5">
                  <div className="px-3.5 pt-3.5 sm:px-5 sm:pt-4.5">
                    <h3 className="text-sm font-medium">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-pretty text-muted-foreground">{text}</p>
                    <div className="mx-auto max-w-md py-10"><Demo /></div>
                  </div>
                  <Code code={code} className="rounded-[1.125rem]" />
                </div>
              ))}
            </div>
          </Section>

          {keys && (
            <Section name={name} title="Keyboard">
              <dl className="divide-y border-y text-sm">
                {keys.map(([key, does]) => (
                  <div key={key} className="flex items-baseline justify-between gap-4 py-3">
                    <dt><kbd className="rounded-md border bg-card px-1.5 py-0.5 font-sans text-xs font-medium whitespace-nowrap shadow-xs">{key}</kbd></dt>
                    <dd className="text-right">{does}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          <Section name={name} title="Props">
            <PropList props={props} />
            <p className="py-3.5 text-sm text-muted-foreground">{rest}</p>
            {Object.entries(api ?? {}).map(([call, docs]) => (
              <div key={call} className="mt-6">
                <h3 className="mb-3 font-mono text-sm font-medium">{call}</h3>
                <PropList props={docs} />
              </div>
            ))}
          </Section>
        </article>
        <OnThisPage name={name} sections={keys ? withKeys : withoutKeys} />
      </div>
    </div>
  )
}
