// Runs after the build. Writes one HTML file per page with its own title and description, plus robots.txt, llms.txt and the sitemap.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const { meta, names, render } = await import('../dist-ssr/entry-server.js')

// The public address. A fork sets SITE_URL to its own.
const site = (process.env.SITE_URL || 'https://tilt.sebastianjf.com').replace(/\/$/, '')

const template = readFileSync('dist/index.html', 'utf8')
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
const pages = ['', 'setup', 'components', 'examples', 'releases', 'dashboard', 'dashboard/orders', 'dashboard/tasks', 'dashboard/status', ...names]
// The dashboard sections share one description, so only the first is offered to search engines.
const indexed = pages.filter((page) => !page.startsWith('dashboard/'))

function html(page, body) {
  const { title, description } = meta(page)
  const main = page.split('/')[0]
  const tags = [
    `<meta name="description" content="${escape(description)}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="canonical" href="${site}/${main === 'dashboard' ? main : page}" />`,
    `<meta property="og:url" content="${site}/${page}" />`,
    `<meta property="og:image" content="${site}/og.png" />`,
  ]
  if (!page) {
    const data = { '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: 'Tilt UI', description, programmingLanguage: 'TypeScript', runtimePlatform: 'React', license: 'https://opensource.org/licenses/MIT', codeRepository: 'https://github.com/sebbjf/tilt-ui', url: site }
    tags.push(`<script type="application/ld+json">${JSON.stringify(data)}</script>`)
  }
  // Functions, so a `$` in the text is not read as a pattern.
  return template
    .replace(/<title>.*<\/title>/, () => `<title>${escape(title)}</title>\n    ${tags.join('\n    ')}`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)
}

for (const page of pages) {
  const file = `dist/${page || 'index'}.html`
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html(page, await render(`${site}/${page}`)))
}
writeFileSync('dist/404.html', html('', '').replace('<title>', '<meta name="robots" content="noindex" />\n    <title>'))

writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`)
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed.map((page) => `  <url><loc>${site}/${page}</loc></url>`).join('\n')}\n</urlset>\n`)
writeFileSync('dist/llms.txt', `# Tilt UI\n\n> ${meta('').description}\n\nInstall one with \`npx shadcn@latest add ${site}/r/<name>.json\`.\n\n## Components\n\n${names.map((name) => `- [${name}](${site}/${name}): ${meta(name).description}`).join('\n')}\n`)

// The index the shadcn CLI and its MCP server read to list what there is. No source in it: that is in each item.
const items = names.map((name) => {
  const { files } = JSON.parse(readFileSync(`dist/r/${name}.json`, 'utf8'))
  return { name, type: 'registry:ui', title: meta(name).title.split(':')[0], description: meta(name).description, files: files.map(({ path, type }) => ({ path, type })) }
})
writeFileSync('dist/r/registry.json', JSON.stringify({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'tilt', homepage: site, items }, null, 2))

rmSync('dist-ssr', { recursive: true, force: true })
console.log(`Prerendered ${pages.length} pages.`)
