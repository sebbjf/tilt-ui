// Newest first. A new version only when src/components/ui or its hooks change, not for the site.
// Each one is a git tag. An old one keeps its components installable from public/v<version>/r.
// To release: before changing them, run `npm run registry` and copy public/r there. Then add the new one on top.
export const releases: { version: string; date: string; changes: string[] }[] = [
  {
    version: '0.3',
    date: 'December 30, 2026',
    changes: ['Metric card brings its number in digit by digit.', 'Photo orbit hides its hint where it would run into the pause button.'],
  },
  {
    version: '0.2',
    date: 'December 27, 2026',
    changes: ['Photo orbit, a ring of photos around a headline.'],
  },
  {
    version: '0.1',
    date: 'December 27, 2026',
    changes: ['The first release: components with loading, error and undo states, their docs and a full dashboard.'],
  },
]

export const latest = releases[0]!.version
