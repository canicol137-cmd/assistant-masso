// Point de départ de l'app : on affiche le composant principal <App /> dans la page.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
// Police Comfortaa (arrondie, comme ton logo), incluse dans l'app pour marcher hors ligne
import '@fontsource/comfortaa/400.css'
import '@fontsource/comfortaa/700.css'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
