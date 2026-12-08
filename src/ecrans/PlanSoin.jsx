// 🧭 Plan de soin (étape 7 du protocole MOST), proposé par l'IA à partir du dossier pseudonymisé
// et de l'historique des séances. Tu le relis, puis tu l'enregistres dans le dossier.
import { useEffect, useState } from 'react'
import { historiqueClient, mettreAJourClient } from '../donnees/clients.js'
import { seancesDuClient } from '../donnees/seances.js'
import { demanderIA, donneesSeance, portraitClient } from '../synchro/ia.js'
import { formaterCout } from '../donnees/usageIA.js'
import CoutEstime from '../composants/CoutEstime.jsx'

function Liste({ titre, items }) {
  if (!items?.length) return null
  return (
    <>
      <p className="sous-titre-carte">{titre}</p>
      <ul className="liste-simple">{items.map((t) => <li key={t}>{t}</li>)}</ul>
    </>
  )
}

export default function PlanSoin({ id, surRetour }) {
  const [client, setClient] = useState(null)
  const [plan, setPlan] = useState(null)
  const [etat, setEtat] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    historiqueClient(id).then((v) => {
      const c = v.at(-1).contenu
      setClient(c)
      setPlan(c.planSoin ?? null)
    })
  }, [id])

  async function proposer() {
    setEtat('en-cours')
    setMessage('')
    try {
      const seances = (await seancesDuClient(id)).slice(0, 6) // les 6 dernières suffisent
      const { resultat, coutCents } = await demanderIA('plan', {
        client: portraitClient(client),
        historique: seances.map((s) => donneesSeance(client, s)).map(({ dicteeDuMassotherapeute, ...reste }) => reste), // sans les dictées
      })
      setPlan({ ...resultat, proposeLe: new Date().toISOString(), enregistre: false })
      setMessage(`✅ Plan proposé · 💲 coût de cette demande : ${formaterCout(coutCents)} (US)`)
      setEtat('')
    } catch (e) {
      setMessage(e.message)
      setEtat('erreur')
    }
  }

  async function enregistrer() {
    // eslint-disable-next-line no-unused-vars
    const { id: _i, version, enregistreLe, ...contenu } = client
    await mettreAJourClient(id, { ...contenu, planSoin: { ...plan, enregistre: true } }, 'Plan de soin mis à jour')
    surRetour()
  }

  if (!client) return <p className="info centre">Chargement…</p>
  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Plan de soin</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte carte-ia">
          <h2>🧭 {client.prenom} {client.nom}</h2>
          <p className="info">L'IA propose un plan (protocole MOST, étape 7) à partir du motif, des objectifs, des scores et des dernières séances. Aucun nom n'est envoyé (code {client.code}).</p>
          <button className="gros-bouton principal" disabled={etat === 'en-cours'} onClick={proposer}>
            {etat === 'en-cours' ? 'Réflexion…' : plan ? '✨ Proposer un nouveau plan' : '✨ Proposer un plan de soin'}
          </button>
          <CoutEstime tache="plan" />
          {message && <p className={etat === 'erreur' ? 'message' : 'cout-ia'}>{message}</p>}
        </section>

        {plan && (
          <section className="carte">
            <p className="etiquette">— {plan.typePlan} {plan.enregistre ? '(enregistré)' : '(proposition)'} —</p>
            <Liste titre="Objectifs" items={plan.objectifs} />
            <p className="sous-titre-carte">Fréquence</p>
            <p>{plan.frequence}</p>
            <Liste titre="Techniques et outils prévus" items={plan.techniques} />
            <Liste titre="Zones à vérifier par la palpation (selon les loisirs)" items={plan.zonesAVerifier} />
            <Liste titre="Conseils à la maison" items={plan.conseilsMaison} />
            <p className="sous-titre-carte">Réévaluation / référence</p>
            <p>{plan.reevaluation}</p>
            {!plan.enregistre && <button className="gros-bouton principal" onClick={enregistrer}>✅ Enregistrer dans le dossier</button>}
          </section>
        )}
      </main>
    </div>
  )
}
