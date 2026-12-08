// 🔑 Se reconnecter à la synchronisation (connexion en ligne perdue).
// Tes données sur cet appareil ne bougent pas : on rétablit seulement la connexion.
import { useState } from 'react'
import { courrielSynchro, reconnecter } from '../synchro/compte.js'
import { synchroniser } from '../synchro/synchroniser.js'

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
          <label className="champ">Courriel<input type="email" autoComplete="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} /></label>
          <label className="champ">Phrase secrète<input type="password" autoComplete="current-password" value={phrase} onChange={(e) => setPhrase(e.target.value)} /></label>
          <p className="message" role="alert">{erreur}</p>
          <button className="gros-bouton principal" disabled={occupe || !phrase} onClick={valider}>{occupe ? 'Connexion…' : 'Me connecter'}</button>
        </section>
      </main>
    </div>
  )
}
