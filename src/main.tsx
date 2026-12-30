import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { catalog } from './catalog'
import { startRouter } from './router'

startRouter((name) => Object.hasOwn(catalog, name) || ['setup', 'components', 'examples', 'dashboard'].includes(name))

// The build leaves each page already written in the HTML, for crawlers and the first paint. This draws it again, live.
// ponytail: draws over instead of hydrating, so a mismatch cannot happen. Hydrate if the redraw ever shows.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
