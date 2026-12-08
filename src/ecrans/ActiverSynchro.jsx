// Activer la synchronisation (sur le téléphone, une seule fois), en 3 petites étapes :
// 1. Courriel  2. Phrase secrète  3. Confirmer le courriel puis « Terminer »
import { useState } from 'react'
import { activerSurCetAppareil, creerCompte } from '../synchro/compte.js'
import { marquerSynchroActivee, synchroniser } from '../synchro/synchroniser.js'
import { normaliserPhrase, problemePhrase } from '../securite/phrase.js'

const NOMS_ETAPES = ['Courriel', 'Phrase secrète', 'Confirmer']

export default function ActiverSynchro({ surTermine, surQuitter, surDejaCompte }) {
  const [etape, setEtape] = useState(1)
  const [courriel, setCourriel] = useState('')
  const [phrase, setPhrase] = useState('')
  const [phrase2, setPhrase2] = useState('')
  const [notee, setNotee] = useState(false)
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [reussi, setReussi] = useState(false)

  async function etape1() {
    if (!/^\S+@\S+\.\S+$/.test(courriel.trim())) return setErreur('Entre une adresse courriel valide.')
    setErreur('')
    setEtape(2)
  }

  async function etape2() {
    const probleme = problemePhrase(phrase)
    if (probleme) return setErreur(probleme)
    if (normaliserPhrase(phrase) !== normaliserPhrase(phrase2)) return setErreur('Les deux phrases ne sont pas pareilles.')
    if (!notee) return setErreur('Coche la case quand ta phrase est notée en lieu sûr.')
    setErreur('')
    setOccupe(true)
    try {
      const resultat = await creerCompte(courriel, phrase)
      if (resultat === 'connecte') await terminer()
      else setEtape(3)
    } catch (e) {
      setErreur(e.message)
    }
    setOccupe(false)
  }

  async function terminer() {
    setErreur('')
    setOccupe(true)
    try {
      await activerSurCetAppareil(courriel, phrase)
      marquerSynchroActivee()
      await synchroniser()
      setReussi(true)
    } catch (e) {
      setErreur(e.message)
    }
    setOccupe(false)
  }

  if (reussi)
    return (
      <div className="page">
        <main className="contenu">
          <section className="carte-pas">
            <p className="grand-emoji" aria-hidden="true">☁️</p>
            <h2>Synchronisation activée&nbsp;!</h2>
            <p>Tes dépenses sont maintenant sauvegardées en ligne, chiffrées. Prochain petit pas : ouvrir l'app sur ton PC.</p>
            <button className="gros-bouton principal" onClick={surTermine}>Retour à l'accueil</button>
          </section>
        </main>
      </div>
    )

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">Synchronisation</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape} sur 3`}>
        {NOMS_ETAPES.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </div>
        ))}
      </div>

      <main className="contenu">
        {etape === 1 && (
          <section className="carte deja-compte">
            <h2>Tu as déjà activé la synchronisation?</h2>
            <p className="info">(sur ton PC ou sur cet appareil, une autre fois)</p>
            <button className="gros-bouton principal" onClick={surDejaCompte}>🔑 Oui : me connecter avec ma phrase secrète</button>
            <p className="info centre">Sinon, c'est la première fois : continue ci-dessous.</p>
          </section>
        )}
        {etape === 1 && (
          <section className="carte">
            <h2>Ton courriel</h2>
            <p className="info">Il sert seulement à te connecter. Tu recevras un courriel de confirmation.</p>
            <label className="champ">
              Courriel
              <input type="email" autoComplete="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} />
            </label>
          </section>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>Ta phrase secrète</h2>
            <p className="info">
              Au moins 4 mots, faciles à retenir pour toi, mais impossibles à deviner.
              Ex. de forme : « tortue bleue mange 7 bagels » (n'utilise pas celle-là!).
              Les majuscules ne comptent pas.
            </p>
            <p className="info"><strong>Personne ne pourra la récupérer si tu l'oublies</strong> — même pas moi. Note-la dans ton gestionnaire de mots de passe ou sur papier, en lieu sûr.</p>
            <label className="champ">
              Phrase secrète
              <input type="password" autoComplete="new-password" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
            </label>
            <label className="champ">
              Retape-la
              <input type="password" autoComplete="new-password" value={phrase2} onChange={(e) => setPhrase2(e.target.value)} />
            </label>
            <label className="case">
              <input type="checkbox" checked={notee} onChange={(e) => setNotee(e.target.checked)} />
              Ma phrase est notée en lieu sûr
            </label>
          </section>
        )}

        {etape === 3 && (
          <section className="carte">
            <h2>Confirme ton courriel</h2>
            <p className="info">
              1. Ouvre le courriel de <strong>Supabase</strong> envoyé à {courriel.trim()}.<br />
              2. Clique sur le lien de confirmation.<br />
              3. Reviens ici et touche « Terminer ».
            </p>
          </section>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape === 2 && <button className="gros-bouton secondaire" disabled={occupe} onClick={() => setEtape(1)}>← Retour</button>}
          {etape === 1 && <button className="gros-bouton principal" onClick={etape1}>Suivant →</button>}
          {etape === 2 && <button className="gros-bouton principal" disabled={occupe} onClick={etape2}>{occupe ? 'Un instant…' : 'Créer mon compte'}</button>}
          {etape === 3 && <button className="gros-bouton principal" disabled={occupe} onClick={terminer}>{occupe ? 'Un instant…' : '✅ Terminer'}</button>}
        </div>
      </main>
    </div>
  )
}
