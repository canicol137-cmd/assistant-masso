// ⚡ Brief avant la séance : en 30 secondes, où en est le client et quoi faire aujourd'hui.
// L'IA reçoit le dossier PSEUDONYMISÉ et les 3 dernières séances (sans les dictées).
import { useState } from 'react'
import { demanderIA, donneesSeance, portraitClient } from '../synchro/ia.js'
import { formaterCout } from '../donnees/usageIA.js'
import CoutEstime from './CoutEstime.jsx'

function Liste({ titre, items }) {
  if (!items?.length) return null
  return (
    <>
      <p className="sous-titre-carte">{titre}</p>
      <ul className="liste-simple">{items.map((t) => <li key={t}>{t}</li>)}</ul>
    </>
  )
}

export default function BriefSeance({ client, seances }) {
  const [brief, setBrief] = useState(null)
  const [etat, setEtat] = useState('')
  const [message, setMessage] = useState('')

  async function preparer() {
    setEtat('en-cours')
    setMessage('')
    try {
      const dernieres = seances.slice(0, 3).map((s) => {
        // eslint-disable-next-line no-unused-vars
        const { dicteeDuMassotherapeute, ...reste } = donneesSeance(client, s)
        return reste
      })
      const { resultat, coutCents } = await demanderIA('brief', { client: portraitClient(client), dernieresSeances: dernieres, planSoin: client.planSoin || null })
      setBrief(resultat)
      setMessage(`💲 ${formaterCout(coutCents)} (US)`)
      setEtat('')
    } catch (e) {
      setMessage(e.message)
      setEtat('erreur')
    }
  }

  return (
    <section className="carte carte-ia">
      {!brief ? (
        <button className="gros-bouton principal" disabled={etat === 'en-cours'} onClick={preparer}>
          {etat === 'en-cours' ? 'Préparation du brief…' : '⚡ Brief avant la séance'}
        </button>
      ) : null}
      {!brief && <CoutEstime tache="brief" />}
      {!brief ? null : (
        <>
          <p className="etiquette">— ⚡ Brief avant la séance —</p>
          <p>{brief.resume}</p>
          <Liste titre="À surveiller aujourd'hui" items={brief.aSurveiller} />
          <Liste titre="Déroulement suggéré" items={brief.deroulementSuggere} />
          <Liste titre="Questions à poser en début de séance" items={brief.questionsAPoser} />
          {client.code && <p className="info">Aucun nom n'a été envoyé (code {client.code}).</p>}
        </>
      )}
      {message && <p className={etat === 'erreur' ? 'message' : 'info'}>{message}</p>}
    </section>
  )
}
