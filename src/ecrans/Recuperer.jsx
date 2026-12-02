// Ouvrir tes données avec ta phrase secrète :
// - sur un NOUVEL appareil (ton PC);
// - ou si tu as OUBLIÉ ton NIP.
// Ensuite, l'app te demande de choisir un NIP pour cet appareil.
import { useState } from 'react'
import { recupererAvecPhrase } from '../synchro/compte.js'

export default function Recuperer({ surReussi, surQuitter }) {
  const [courriel, setCourriel] = useState('')
  const [phrase, setPhrase] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function connecter() {
    setErreur('')
    setOccupe(true)
    try {
      await recupererAvecPhrase(courriel, phrase)
      surReussi()
    } catch (e) {
      setErreur(e.message)
      setOccupe(false)
    }
  }

  return (
    <main className="ecran-nip">
      <img className="logo-nip" src="logo.png" alt="C-A Nicol Massothérapie" />
      <p className="sous-titre">— Retrouver mes données —</p>
      <section className="carte gauche">
        <label className="champ">
          Courriel
          <input type="email" autoComplete="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} />
        </label>
        <label className="champ">
          Phrase secrète
          <input type="password" autoComplete="current-password" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
        </label>
      </section>
      <p className="message" role="alert">{erreur}</p>
      <div className="navigation">
        <button className="gros-bouton secondaire" disabled={occupe} onClick={surQuitter}>← Retour</button>
        <button className="gros-bouton principal" disabled={occupe} onClick={connecter}>{occupe ? 'Un instant…' : 'Continuer'}</button>
      </div>
    </main>
  )
}
