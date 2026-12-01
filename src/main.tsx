import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/board.css'
import './styles/app.css'
import App from './App'
import { initInstall } from './lib/install'

initInstall()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
