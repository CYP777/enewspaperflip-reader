import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/kanit/200.css'
import '@fontsource/kanit/400.css'
import '@fontsource/prompt/200.css'
import '@fontsource/prompt/400.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
