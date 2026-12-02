// Fiche client : ALERTES DE SÉCURITÉ en haut, puis le dossier, puis l'historique.
import { Fragment, useEffect, useState } from 'react'
import { historiqueClient } from '../donnees/clients.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { QUESTIONS_SANTE, age } from '../donnees/questionnaire.js'
import BlocAlertes from '../composants/BlocAlertes.jsx'

const ouiNon = (v) => (v === true ? 'Oui' : v === false ? 'Non' : '—')
const dateFr = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

export default function FicheClient({ id, surMettreAJour, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [voirSante, setVoirSante] = useState(false)

  useEffect(() => {
    historiqueClient(id).then(setVersions)
  }, [id])

  if (!versions) return <p className="info centre">Chargement…</p>
  const c = versions.at(-1).contenu
  const alertes = calculerAlertes(c)
  const reponsesOui = QUESTIONS_SANTE.filter((q) => c.sante?.[q.id]?.oui === true)

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Clients</button>
        <span className="titre-page">{c.prenom} {c.nom}</span>
      </header>

      <main className="contenu pile-cartes">
        <p className="info centre">{age(c.dateNaissance)} ans · {c.sexe} · code {c.code}</p>

        <BlocAlertes alertes={alertes} />

        <section className="carte">
          <p className="etiquette">— Avant la séance —</p>
          <dl className="resume">
            <dt>Motif</dt><dd>{c.motif || '—'}</dd>
            <dt>Objectifs</dt><dd>{c.objectifs || '—'}</dd>
            <dt>Zones à éviter</dt><dd>{c.zonesAEviter || 'Aucune'}</dd>
            <dt>Pression</dt><dd>{c.pression || '—'}</dd>
          </dl>
        </section>

        <section className="carte">
          <p className="etiquette">— Santé —</p>
          {reponsesOui.length === 0 ? <p className="info">Aucune réponse « Oui » au questionnaire.</p> : (
            <ul className="liste-simple">
              {reponsesOui.map((q) => <li key={q.id}><strong>{q.texte}</strong>{c.sante[q.id].precision ? ` — ${c.sante[q.id].precision}` : ''}{c.sante[q.id].nombre ? ` — ${c.sante[q.id].nombre} sem.` : ''}</li>)}
            </ul>
          )}
          <button className="lien" onClick={() => setVoirSante(!voirSante)}>{voirSante ? 'Cacher' : 'Voir'} tout le questionnaire</button>
          {voirSante && (
            <dl className="resume">
              {QUESTIONS_SANTE.map((q) => <Fragment key={q.id}><dt>{q.texte}</dt><dd>{ouiNon(c.sante?.[q.id]?.oui)}</dd></Fragment>)}
            </dl>
          )}
          <p className="info">Questionnaire signé le {dateFr(c.questionnaireSigneLe)}</p>
          {c.signatureQuestionnaire && <img className="image-signature" src={c.signatureQuestionnaire} alt="Signature du client" />}
        </section>

        <section className="carte">
          <p className="etiquette">— Coordonnées —</p>
          <dl className="resume">
            <dt>Adresse</dt><dd>{[c.adresse, c.ville, c.codePostal].filter(Boolean).join(', ')}</dd>
            <dt>Téléphone</dt><dd>{c.telephone || '—'}</dd>
            <dt>Courriel</dt><dd>{c.courriel || '—'} {c.consentCourriel === false && '(pas de communications)'}</dd>
            <dt>Date de naissance</dt><dd>{c.dateNaissance}</dd>
            <dt>Occupation</dt><dd>{c.occupation || '—'}</dd>
            <dt>Loisirs</dt><dd>{[c.loisirs, c.loisirsFrequence].filter(Boolean).join(' · ') || '—'}</dd>
            <dt>Référé par</dt><dd>{c.referePar || '—'}</dd>
            <dt>1er massage suédois</dt><dd>{ouiNon(c.premierMassage)}</dd>
            {c.inapte && <><dt>Représentant légal</dt><dd>{c.representant}</dd></>}
            <dt>Dossier ouvert le</dt><dd>{dateFr(c.ouvertLe)}</dd>
          </dl>
        </section>

        <button className="gros-bouton secondaire" onClick={() => surMettreAJour(c)}>✏️ Mettre à jour le dossier</button>

        {versions.length > 1 && (
          <section className="carte historique">
            <p className="etiquette">— Historique des versions —</p>
            <ol>
              {versions.map((v) => (
                <li key={v.version}>
                  <strong>Version {v.version}</strong> · {new Date(v.enregistreLe).toLocaleString('fr-CA')}
                  {v.contenu.raisonCorrection && <em> — « {v.contenu.raisonCorrection} »</em>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  )
}
