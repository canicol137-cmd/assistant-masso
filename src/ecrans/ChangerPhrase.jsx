// 🔑 Changer (ou remplacer une phrase oubliée) — sur un appareil déjà déverrouillé par ton NIP.
import { useState } from 'react'
import { changerPhrase, courrielSynchro, envoyerCourrielRecuperation, synchroActive } from '../synchro/compte.js'
import { normaliserPhrase, problemePhrase } from '../securite/phrase.js'
import ChampPhrase from '../composants/ChampPhrase.jsx'

export default function ChangerPhrase({ surRetour }) {
  const [phrase, setPhrase] = useState('')
  const [phrase2, setPhrase2] = useState('')
  const [notee, setNotee] = useState(false)
  const [erreur, setErreur] = useState('')
  const [sansSession, setSansSession] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [fait, setFait] = useState(false)
  const [courrielEnvoye, setCourrielEnvoye] = useState('')

  async function valider() {
    const p = problemePhrase(phrase)
    if (p) return setErreur(p)
    if (normaliserPhrase(phrase) !== normaliserPhrase(phrase2)) return setErreur('Les deux phrases ne sont pas pareilles.')
    if (!notee) return setErreur('Coche la case quand ta nouvelle phrase est notée en lieu sûr.')
    setErreur('')
    setOccupe(true)
    try {
      await changerPhrase(phrase)
      setFait(true)
    } catch (e) {
      setErreur(e.message)
      setSansSession(Boolean(e.sansSession))
    }
    setOccupe(false)
  }

  async function recuperation() {
    setOccupe(true)
    try {
      setCourrielEnvoye(await envoyerCourrielRecuperation())
    } catch (e) {
      setErreur(e.message)
    }
    setOccupe(false)
  }

  if (!synchroActive())
    return (
      <div className="page"><main className="contenu">
        <p className="message">La synchronisation n'est pas active sur cet appareil. Fais ce changement depuis l'appareil où elle fonctionne (ton PC).</p>
        <button className="gros-bouton secondaire" onClick={surRetour}>← Retour</button>
      </main></div>
    )

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Réglages</button>
        <span className="titre-page">Phrase secrète</span>
      </header>
      <main className="contenu pile-cartes">
        {fait ? (
          <section className="carte-pas">
            <p className="grand-emoji" aria-hidden="true">✅</p>
            <h2>Nouvelle phrase secrète active</h2>
            <p>Sur ton autre appareil : <strong>☁️ Synchronisation : activer ou me connecter → 🔑 Oui : me connecter</strong>, avec ta nouvelle phrase. Tes données n'ont pas changé.</p>
            <button className="gros-bouton principal" onClick={surRetour}>Terminé</button>
          </section>
        ) : (
          <section className="carte">
            <h2>🔑 Choisir une nouvelle phrase secrète</h2>
            <p className="info">
              Pour <strong>{courrielSynchro()}</strong>. Tes données ne changent pas : seule la « serrure » change.
              L'ancienne phrase ne fonctionnera plus.
            </p>
            <ChampPhrase libelle="Nouvelle phrase secrète (au moins 4 mots)" valeur={phrase} surChangement={setPhrase} autoComplete="new-password" />
            <ChampPhrase libelle="Retape-la" valeur={phrase2} surChangement={setPhrase2} autoComplete="new-password" />
            <label className="case">
              <input type="checkbox" checked={notee} onChange={(e) => setNotee(e.target.checked)} />
              Ma nouvelle phrase est notée en lieu sûr (gestionnaire de mots de passe ou papier)
            </label>
            <p className="message" role="alert">{erreur}</p>
            <button className="gros-bouton principal" disabled={occupe} onClick={valider}>{occupe ? 'Un instant…' : 'Enregistrer la nouvelle phrase'}</button>

            {sansSession && (
              <div className="question">
                <p><strong>Rétablir la connexion de cet appareil</strong></p>
                {courrielEnvoye ? (
                  <p className="info">
                    📧 Courriel envoyé à {courrielEnvoye}. Ouvre-le <strong>sur cet appareil</strong> et clique sur le lien :
                    l'app se rouvrira, connectée. Reviens ensuite ici (⚙️ Réglages → Changer ma phrase secrète) et recommence.
                  </p>
                ) : (
                  <button className="gros-bouton secondaire" disabled={occupe} onClick={recuperation}>📧 M'envoyer le courriel de récupération</button>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
