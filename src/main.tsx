import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AuthProvider } from './lib/auth'
import './index.css'
import { loadSettings } from './lib/settings'
import { initClickTracking } from './lib/track'

loadSettings()
initClickTracking()
// Réglages admin à jour dès qu'on revient sur l'app
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadSettings(true) })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
)
