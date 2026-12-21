import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/jetbrains-mono'
import Root from './Root'
import './styles.css'

createRoot(document.getElementById('root')!).render(<Root />)
