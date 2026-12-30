// Newest first. A new version only when src/components/ui or its hooks change, not for the site.
// Each one is a git tag. An old one stays online as it was, on its own address.
// To release: give the current entry its own `site` and add the new one on top.
export const releases: { version: string; date: string; site?: string; changes: string[] }[] = [
  {
    version: '0.2',
    date: 'December 27, 2026',
    changes: ['Photo orbit, a ring of photos around a headline.'],
  },
  {
    version: '0.1',
    date: 'December 27, 2026',
    site: 'https://v0-1.tilt.sebastianjf.com',
    changes: ['The first release: components with loading, error and undo states, their docs and a full dashboard.'],
  },
]

export const latest = releases[0]!.version
