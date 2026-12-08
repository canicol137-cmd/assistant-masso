// 🔑 Se reconnecter à la synchronisation (connexion en ligne perdue).
// Tes données sur cet appareil ne bougent pas : on rétablit seulement la connexion.
import { useState } from 'react'
import { courrielSynchro, reconnecter } from '../synchro/compte.js'
import { synchroniser } from '../synchro/synchroniser.js'
import ChampPhrase from '../composants/ChampPhrase.jsx'

export default function Reconnecter({ surTermine, surRetour }) {
  const [courriel, setCourriel] = useState(courrielSynchro() || '')
  const [phrase, setPhrase] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function valider() {
    setErreur('')
    setOccupe(true)
    try {
      await reconnecter(courriel, phrase)
      await synchroniser()
      surTermine()
    } catch (e) {
      setErreur(e.message)
      setOccupe(false)
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Me connecter</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>🔑 Connexion à la synchronisation</h2>
          <p className="info">Entre le courriel et la phrase secrète de ta synchronisation. Tes données sur cet appareil ne changent pas : on rétablit seulement la connexion avec ton compte en ligne.</p>
          <label className="champ">Courriel du compte de synchronisation<input type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={courriel} onChange={(e) => setCourriel(e.target.value)} /></label>
          <p className="info">⚠️ Le courriel doit être <strong>exactement</strong> celui affiché sur ton PC dans ⚙️ Réglages → Synchronisation (un point ou une lettre de différence suffit à refuser la connexion).</p>
          <ChampPhrase libelle="Phrase secrète" valeur={phrase} surChangement={setPhrase} />
          <p className="info">Touche 👁️ pour vérifier ce que tu as tapé. Les majuscules ne comptent pas, mais les accents oui.</p>
          <p className="message" role="alert">{erreur}</p>
          <button className="gros-bouton principal" disabled={occupe || !phrase} onClick={valider}>{occupe ? 'Connexion…' : 'Me connecter'}</button>
        </section>
      </main>
    </div>
  )
}
