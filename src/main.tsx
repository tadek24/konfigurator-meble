import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sofia-sans/wght.css'
import '@fontsource-variable/sofia-sans-semi-condensed/wght.css'
import './style.css'
import { App } from './ui/App'
import { projektZLinku, wczytaj } from './store'

projektZLinku().then((p) => { if (p) { wczytaj(p); history.replaceState(null, '', location.pathname) } })
createRoot(document.getElementById('root')!).render(<App />)
