// 🔎 Me renseigner : une maladie, un médicament, une chirurgie, un sport… pour ADAPTER un soin.
// Seule ta question est envoyée (aucune donnée de client). Les règles de tes références AMS
// et les alertes de la fiche restent prioritaires; l'IA peut se tromper.
import { useState } from 'react'
import { demanderIA } from '../synchro/ia.js'
import { formaterCout } from '../donnees/usageIA.js'
import CoutEstime from '../composants/CoutEstime.jsx'

export default function MeRenseigner({ surRetour }) {
  const [question, setQuestion] = useState('')
  const [reponse, setReponse] = useState(null)
  const [etat, setEtat] = useState('')
  const [message, setMessage] = useState('')
  const [cout, setCout] = useState(null)

  async function chercher() {
    if (question.trim().length < 3) return
    setEtat('en-cours')
    setMessage('')
    try {
      const { resultat, coutCents } = await demanderIA('renseigner', { sujet: question.trim() })
      setReponse(resultat)
      setCout(coutCents)
      setEtat('')
    } catch (e) {
      setMessage(e.message)
      setEtat('erreur')
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Me renseigner</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>🔎 Sur quoi?</h2>
          <label className="champ">
            Maladie, médicament, chirurgie, condition ou sport
            <input placeholder="ex. lévothyroxine, prothèse de hanche, hernie discale, hockey" value={question}
              onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && chercher()} />
          </label>
          <p className="info">⚠️ N'écris pas le nom du client. Seule cette question est envoyée.</p>
          <button className="gros-bouton principal" disabled={etat === 'en-cours'} onClick={chercher}>{etat === 'en-cours' ? 'Recherche…' : 'Me renseigner'}</button>
          <CoutEstime tache="renseigner" />
          {message && <p className="message">{message}</p>}
        </section>

        {reponse && (
          <section className="carte carte-ia">
            {cout !== null && <p className="cout-ia">💲 Coût de cette recherche : {formaterCout(cout)} (US)</p>}
            <p>{reponse.enBref}</p>
            {reponse.contreIndications?.length > 0 && <><p className="sous-titre-carte">Contre-indications</p><ul className="liste-simple">{reponse.contreIndications.map((t) => <li key={t}>{t}</li>)}</ul></>}
            {reponse.precautions?.length > 0 && <><p className="sous-titre-carte">Précautions pour le soin</p><ul className="liste-simple">{reponse.precautions.map((t) => <li key={t}>{t}</li>)}</ul></>}
            <p className="sous-titre-carte">Quand référer</p>
            <p>{reponse.quandReferer}</p>
            <p className="alerte jaune">À vérifier : {reponse.aVerifier}</p>
            <p className="info">Information générale produite par une IA : elle peut se tromper. Tes cours AMS, les alertes de la fiche et l'avis du médecin du client ont priorité.</p>
          </section>
        )}
      </main>
    </div>
  )
}
