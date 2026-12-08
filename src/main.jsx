// Point de départ de l'app.
// Deux cas :
//  • l'adresse contient « ?questionnaire=… » → c'est un CLIENT qui remplit son questionnaire :
//    on affiche SEULEMENT la page publique (on ne charge rien de tes données ni de ton coffre);
//  • sinon → c'est toi : l'Assistant Masso complet (NIP, dossiers, finances…).
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Police Comfortaa (arrondie, comme ton logo), incluse dans l'app pour marcher hors ligne
import '@fontsource/comfortaa/400.css'
import '@fontsource/comfortaa/700.css'
import './styles.css'
import { idDansAdresse } from './outils/lienCourt.js'

const racine = createRoot(document.getElementById('root'))
const idQuestionnaire = idDansAdresse(window.location.search)

if (idQuestionnaire) {
  const { default: QuestionnaireClient } = await import('./questionnaire/QuestionnaireClient.jsx')
  racine.render(<StrictMode><QuestionnaireClient idInvitation={idQuestionnaire} /></StrictMode>)
} else {
  const { default: App } = await import('./App.jsx')
  racine.render(<StrictMode><App /></StrictMode>)
}
