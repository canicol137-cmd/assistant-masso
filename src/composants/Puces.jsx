// Gros boutons à cocher (« puces ») + possibilité d'ajouter un choix à la liste.
import { useState } from 'react'

export default function Puces({ choix, choisis = [], surChangement, surAjoutChoix, texteAjout = '+ Autre' }) {
  const [ajout, setAjout] = useState(null) // texte en cours d'ajout, ou null

  const basculer = (c) => surChangement(choisis.includes(c) ? choisis.filter((x) => x !== c) : [...choisis, c])

  function confirmerAjout() {
    const t = (ajout || '').trim()
    if (t) {
      if (!choix.includes(t)) surAjoutChoix?.(t)
      if (!choisis.includes(t)) surChangement([...choisis, t])
    }
    setAjout(null)
  }

  // On affiche aussi les choix cochés qui ne sont plus dans la liste (ex. anciennes notes)
  const tous = [...choix, ...choisis.filter((c) => !choix.includes(c))]

  return (
    <div className="puces">
      {tous.map((c) => (
        <button key={c} className={'puce' + (choisis.includes(c) ? ' choisie' : '')} onClick={() => basculer(c)}>
          {choisis.includes(c) ? '✓ ' : ''}{c}
        </button>
      ))}
      {ajout === null ? (
        <button className="puce ajout" onClick={() => setAjout('')}>{texteAjout}</button>
      ) : (
        <span className="ajout-puce">
          <input autoFocus value={ajout} onChange={(e) => setAjout(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && confirmerAjout()} />
          <button className="puce choisie" onClick={confirmerAjout}>OK</button>
        </span>
      )}
    </div>
  )
}
