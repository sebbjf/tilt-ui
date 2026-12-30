// What changed in each version, and where to find the older ones.
import { releases } from './releases'
import { buttonClass, Command, installCommand } from './ui'

export function ReleasesPage() {
  return (
    <div className="mx-auto max-w-2xl pt-6">
      <h1 className="text-3xl font-medium tracking-[-0.035em] sm:text-4xl">Versions</h1>
      <p className="mt-3 text-pretty text-muted-foreground">Liked it better before? Older versions stay online, and you can still install from them.</p>
      <ol className="mt-10">
        {releases.map(({ version, date, site, changes }) => (
          <li key={version} className="border-t py-8">
            <h2 className="flex flex-wrap items-baseline gap-x-3 text-xl font-medium tracking-tight">
              v{version}
              <span className="text-sm font-normal text-muted-foreground">{date}{!site && ' · Latest'}</span>
            </h2>
            <ul className="mt-3 list-disc pl-5 text-sm leading-7 text-pretty">
              {changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
            {site && (
              <div className="mt-5 flex flex-col items-start gap-3">
                <a href={site} className={`${buttonClass} rounded-full px-5`}>Open v{version}</a>
                <div className="w-full min-w-0"><Command text={installCommand('all').replace(/https?:\/\/[^/]+(?=\/r\/)/, site)} /></div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
