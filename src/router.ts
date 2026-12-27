// Which page is open, from the path. Real paths, so every page has its own address for people and search engines.
import { useSyncExternalStore } from 'react'

const onRoute = (listener: () => void) => {
  addEventListener('popstate', listener)
  return () => removeEventListener('popstate', listener)
}
const path = () => location.pathname.slice(1)

export const useRoute = () => useSyncExternalStore(onRoute, path, path).split('/')

export function navigate(to: string) {
  history.pushState(null, '', to)
  dispatchEvent(new PopStateEvent('popstate'))
}

/** Plain links to another page change it without loading again. Also turns old `/#undo-list` links into `/undo-list`. */
export function startRouter(isPage: (name: string) => boolean) {
  const old = location.hash.slice(1)
  const [first = '', section] = old.split('/')
  if (location.pathname === '/' && isPage(first)) history.replaceState(null, '', first === 'dashboard' || !section ? `/${old}` : `/${first}#${old}`)

  addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest('a')
    const href = link?.getAttribute('href')
    if (!link || !href?.startsWith('/') || href.startsWith('//') || href.startsWith('/r/') || link.target || link.hasAttribute('download')) return
    event.preventDefault()
    navigate(href)
  })
}
