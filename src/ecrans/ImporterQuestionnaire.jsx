// 📥 Questionnaires reçus en ligne : tu vérifies, puis le dossier se crée (ou se met à jour) en un toucher.
import { useEffect, useState } from 'react'
import { marquerImportee, reponseVersDossier, reponsesEnAttente } from '../synchro/questionnaires.js'
import { ajouterClient, historiqueClient, mettreAJourClient } from '../donnees/clients.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { age } from '../donnees/questionnaire.js'
import BlocAlertes from '../composants/BlocAlertes.jsx'

const dateFr = (iso) => new Date(iso).toLocaleString('fr-CA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

export default function ImporterQuestionnaire({ surOuvrirClient, surRetour }) {
  const [liste, setListe] = useState(null)
  const [occupe, setOccupe] = useState(null)
  const [erreur, setErreur] = useState('')

  const charger = () => reponsesEnAttente().then(setListe)
  useEffect(() => {
    charger()
  }, [])

  async function importer(item) {
    setOccupe(item.id)
    setErreur('')
    try {
      const contenu = reponseVersDossier(item.reponse)
      let idClient = item.invitation?.clientId
      if (idClient) {
        // Mise à jour d'un dossier existant : on garde le code, l'ouverture, les autres consentements, etc.
        const actuel = (await historiqueClient(idClient)).at(-1).contenu
        await mettreAJourClient(idClient, {
          ...actuel, ...contenu,
          consentements: { ...actuel.consentements, ...contenu.consentements },
        }, 'Questionnaire mis à jour en ligne par le client')
      } else {
        idClient = await ajouterClient(contenu)
      }
      await marquerImportee(item.id)
      surOuvrirClient(idClient)
    } catch (e) {
      setErreur("L'importation n'a pas marché : " + e.message)
      setOccupe(null)
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Questionnaires reçus</span>
      </header>
      <main className="contenu pile-cartes">
        {liste === null && <p className="info centre">Réception et déchiffrement…</p>}
        {liste?.length === 0 && <p className="info centre">Aucun questionnaire en attente.</p>}
        <p className="message" role="alert">{erreur}</p>
        {liste?.map((item) => {
          if (item.erreur) return <section key={item.id} className="carte"><p className="message">Questionnaire reçu le {dateFr(item.recuLe)} illisible : {item.erreur}</p></section>
          const r = item.reponse
          const dossier = reponseVersDossier(r)
          const majClient = Boolean(item.invitation?.clientId)
          return (
            <section key={item.id} className="carte">
              <h2>{r.prenom} {r.nom}</h2>
              <p className="info">
                {age(r.dateNaissance)} ans · reçu le {dateFr(item.recuLe)}
                {r.inapte && ` · rempli par ${r.representant}`}
              </p>
              <dl className="resume">
                <dt>Motif</dt><dd>{r.motif}</dd>
                <dt>Consentements</dt><dd>✅ Loi 25 · ✅ Soin · ✅ Questionnaire signé</dd>
              </dl>
              <BlocAlertes alertes={calculerAlertes(dossier)} />
              <button className="gros-bouton principal" disabled={occupe === item.id} onClick={() => importer(item)}>
                {occupe === item.id ? 'Importation…' : majClient ? '✅ Mettre à jour son dossier' : '✅ Créer le dossier'}
              </button>
            </section>
          )
        })}
      </main>
    </div>
  )
}
