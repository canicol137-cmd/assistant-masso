// Composant principal : décide quoi afficher (NIP ou accueil)
// et verrouille l'app automatiquement après quelques minutes d'inactivité.
import { useEffect, useRef, useState } from 'react'
import EcranNip from './EcranNip.jsx'
import Accueil from './Accueil.jsx'
import { nipExiste } from './nip.js'
import { MINUTES_AVANT_VERROUILLAGE } from './parametres.js'

export default function App() {
  const [deverrouille, setDeverrouille] = useState(false)
  const [nipChoisi, setNipChoisi] = useState(nipExiste())
  const derniereActivite = useRef(Date.now())

  // Verrouillage automatique
  useEffect(() => {
    if (!deverrouille) return

    // Chaque toucher ou touche du clavier = « je suis encore là »
    const noterActivite = () => (derniereActivite.current = Date.now())
    window.addEventListener('pointerdown', noterActivite)
    window.addEventListener('keydown', noterActivite)

    // Vérifie si trop de temps a passé (aussi quand on revient dans l'app)
    const verifier = () => {
      const delai = MINUTES_AVANT_VERROUILLAGE * 60 * 1000
      if (Date.now() - derniereActivite.current > delai) setDeverrouille(false)
    }
    const minuterie = setInterval(verifier, 10000)
    document.addEventListener('visibilitychange', verifier)

    return () => {
      window.removeEventListener('pointerdown', noterActivite)
      window.removeEventListener('keydown', noterActivite)
      clearInterval(minuterie)
      document.removeEventListener('visibilitychange', verifier)
    }
  }, [deverrouille])

  function ouvrir() {
    derniereActivite.current = Date.now()
    setNipChoisi(true)
    setDeverrouille(true)
  }

  if (!deverrouille) {
    return <EcranNip mode={nipChoisi ? 'deverrouiller' : 'creer'} surSucces={ouvrir} />
  }
  return <Accueil surVerrouiller={() => setDeverrouille(false)} />
}
