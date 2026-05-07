import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@bryntum/gantt/stockholm-dark.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
