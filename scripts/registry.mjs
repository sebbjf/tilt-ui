// Builds public/r/<name>.json so `npx shadcn add <site>/r/<name>.json` works. Runs before dev and build.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const spring = read('src/index.css').match(/--ease-spring: (linear\([^)]*\))/)[1]
const success = read('src/index.css').match(/--color-success: (.*);/)[1]

rmSync('public/r', { recursive: true, force: true })
mkdirSync('public/r', { recursive: true })
// all.json is every component in one, so one command installs the lot.
const all = { $schema: 'https://ui.shadcn.com/schema/registry-item.json', name: 'all', type: 'registry:ui', files: [], cssVars: { theme: {} }, css: {} }
for (const file of readdirSync('src/components/ui')) {
  const name = file.replace('.tsx', '')
  const content = read(`src/components/ui/${file}`)
  const hooksIn = (text) => [...text.matchAll(/@\/hooks\/([\w-]+)/g)].map((m) => m[1])
  // A hook can use another one.
  const hooks = [...new Set(hooksIn(content).flatMap((h) => [h, ...hooksIn(read(`src/hooks/${h}.ts`))]))]
  const item = {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name,
    type: 'registry:ui',
    files: [
      { path: `components/ui/${file}`, type: 'registry:ui', content },
      ...hooks.map((h) => ({ path: `hooks/${h}.ts`, type: 'registry:hook', content: read(`src/hooks/${h}.ts`) })),
    ],
  }
  const theme = {}
  if (content.includes('ease-spring')) theme['ease-spring'] = spring
  // Not one of the colours shadcn comes with.
  if (content.includes('text-success')) theme['color-success'] = success
  if (content.includes('undo-countdown')) theme['animate-undo-countdown'] = 'undo-countdown 5s linear forwards'
  if (Object.keys(theme).length) item.cssVars = { theme }
  // Tailwind only emits these keyframes because the animate variable above uses them.
  if (content.includes('undo-countdown')) item.css = { '@keyframes undo-countdown': { to: { scale: '0 1' } } }
  writeFileSync(`public/r/${name}.json`, JSON.stringify(item, null, 2))
  all.files.push(...item.files.filter((f) => !all.files.some((other) => other.path === f.path)))
  Object.assign(all.cssVars.theme, theme)
  Object.assign(all.css, item.css)
}
writeFileSync('public/r/all.json', JSON.stringify(all, null, 2))
