import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ProgramaPage from './components/programa/ProgramaPage'
import './index.css'
import { captureUtm } from './lib/utm'

captureUtm()

// 17/12: /programa = venta de la licencia de KUNZERA PC (página aparte, sin el chat de reservas).
const esPrograma = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/programa'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {esPrograma ? <ProgramaPage /> : <App />}
  </React.StrictMode>,
)
