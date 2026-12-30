// What changed in each version, and how to install an older one.
import { latest, releases } from './releases'
import { buttonClass, Command, installCommand } from './ui'

export function ReleasesPage() {
  return (
    <div className="mx-auto max-w-2xl pt-6">
      <h1 className="text-3xl font-medium tracking-[-0.035em] sm:text-4xl">Versions</h1>
      {releases.length > 1 && <p className="mt-3 text-pretty text-muted-foreground">Liked it better before? You can still install the components of an older version.</p>}
      <ol className="mt-10">
        {releases.map(({ version, date, changes }) => (
          <li key={version} className="border-t py-8">
            <h2 className="flex flex-wrap items-baseline gap-x-3 text-xl font-medium tracking-tight">
              v{version}
              <span className="text-sm font-normal text-muted-foreground">{date}{version === latest && ' · Latest'}</span>
            </h2>
            <ul className="mt-3 list-disc pl-5 text-sm leading-7 text-pretty">
              {changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
            {version !== latest && (
              <div className="mt-5 flex flex-col items-start gap-3">
                <a href={`https://github.com/sebbjf/tilt-ui/tree/v${version}.0`} className={`${buttonClass} rounded-full px-5`}>See the v{version} code</a>
                <div className="w-full min-w-0"><Command text={installCommand('all').replace('/r/', `/v${version}/r/`)} /></div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
