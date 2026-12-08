// Petit texte sous un bouton IA : combien la demande coûtera environ, AVANT de toucher.
import { useEffect, useState } from 'react'
import { estimerCout, formaterCout } from '../donnees/usageIA.js'
import { PRIX } from '../synchro/ia.js'

export default function CoutEstime({ tache }) {
  const [e, setE] = useState(null)
  useEffect(() => {
    estimerCout(tache, PRIX).then(setE).catch(() => {})
  }, [tache])
  if (!e) return null
  return (
    <p className="cout-estime">
      💲 Environ {formaterCout(e.cents)} (US) par demande
      {e.nombre ? ` — moyenne de tes ${e.nombre} dernière${e.nombre > 1 ? 's' : ''}` : ' — estimation'}
    </p>
  )
}
