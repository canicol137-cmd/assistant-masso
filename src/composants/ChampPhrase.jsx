// Champ pour la phrase secrète :
//  • bouton 👁️ pour VOIR ce qu'on a tapé (utile sur téléphone);
//  • correction automatique et majuscule automatique du clavier DÉSACTIVÉES
//    (sinon le clavier peut changer un mot sans qu'on le voie).
import { useState } from 'react'

export default function ChampPhrase({ libelle, valeur, surChangement, autoComplete = 'current-password' }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="champ">
      {libelle}
      <span className="champ-phrase">
        <input
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={valeur}
          onChange={(e) => surChangement(e.target.value)}
        />
        <button type="button" className="oeil" aria-label={visible ? 'Cacher la phrase' : 'Voir la phrase'} onClick={() => setVisible(!visible)}>
          {visible ? '🙈' : '👁️'}
        </button>
      </span>
    </label>
  )
}
