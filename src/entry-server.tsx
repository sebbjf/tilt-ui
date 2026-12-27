// Run once at build time by scripts/prerender.mjs.
import { prerender } from 'react-dom/static'
import App from './App'

export { names } from './catalog'
export { meta } from './seo'

export async function render(url: string) {
  globalThis.location = new URL(url) as unknown as Location
  const { prelude } = await prerender(<App />)
  return new Response(prelude).text()
}
