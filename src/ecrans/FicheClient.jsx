// Fiche client : ALERTES DE SÉCURITÉ en haut, puis le dossier, puis l'historique.
import { Fragment, useEffect, useState } from 'react'
import { historiqueClient } from '../donnees/clients.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { QUESTIONS_SANTE, age } from '../donnees/questionnaire.js'
import BlocAlertes from '../composants/BlocAlertes.jsx'
import VisionneusePdf from '../composants/VisionneusePdf.jsx'
import BriefSeance from '../composants/BriefSeance.jsx'
import { aConfirmer } from '../donnees/aConfirmer.js'
import { seancesDuClient } from '../donnees/seances.js'
import { lireReglages } from '../donnees/reglages.js'

const ouiNon = (v) => (v === true ? 'Oui' : v === false ? 'Non' : '—')
const dateFr = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

export default function FicheClient({ id, surPlanSoin, surRenseigner, surEnvoyerQuestionnaire, surMettreAJour, surSigner, surNouvelleSeance, surOuvrirSeance, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [voirSante, setVoirSante] = useState(false)
  const [pdfOuvert, setPdfOuvert] = useState(null) // PDF affiché dans la visionneuse
  const [texteVu, setTexteVu] = useState(null) // consentement dont on affiche le texte signé

  const [seances, setSeances] = useState([])

  useEffect(() => {
    historiqueClient(id).then(setVersions)
    seancesDuClient(id).then(setSeances)
  }, [id])

  if (!versions) return <p className="info centre">Chargement…</p>
  const c = versions.at(-1).contenu

  // Portabilité (Loi 25) : le dossier complet du client dans un format structuré (JSON), à lui remettre de façon sécuritaire
  function exporterDossier() {
    // eslint-disable-next-line no-unused-vars
    const { signatureQuestionnaire, ...dossier } = c
    const donnees = { exporteLe: new Date().toISOString(), dossier, seances }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' }))
    a.download = `${(c.nom || 'client').toUpperCase()}_${c.prenom || ''}_dossier.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const alertes = calculerAlertes(c)
  const reponsesOui = QUESTIONS_SANTE.filter((q) => c.sante?.[q.id]?.oui === true)

  // Questionnaire en PDF : le voir dans l'app, ou le télécharger pour Medexa
  async function pdfQuestionnaireClient(action) {
    const [{ pdfQuestionnaire }, reglages] = await Promise.all([import('../outils/pdf.js'), lireReglages()])
    const pdf = await pdfQuestionnaire(c, reglages)
    if (action === 'voir') setPdfOuvert(pdf)
    else pdf.telecharger()
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Clients</button>
        <span className="titre-page">{c.prenom} {c.nom}</span>
      </header>

      <main className="contenu pile-cartes">
        <p className="info centre">{age(c.dateNaissance)} ans · {c.sexe} · code {c.code}</p>

        <BlocAlertes alertes={alertes} />

        {aConfirmer(c).length > 0 && (
          <section className="carte rappel">
            <p className="etiquette">— ❓ À confirmer au prochain rendez-vous —</p>
            <ul className="liste-simple">{aConfirmer(c).map((t) => <li key={t}>{t}</li>)}</ul>
            <button className="lien" onClick={() => surMettreAJour(c)}>✏️ Compléter le dossier</button>
          </section>
        )}
        {c.notesMedexa && (
          <section className="carte">
            <p className="etiquette">— Évaluation de la douleur (Medexa) —</p>
            <p>{c.notesMedexa}</p>
          </section>
        )}

        {seances.find((x) => x.aSeRappeler?.trim()) && (
          <section className="carte rappel">
            <p className="etiquette">— 💬 À se rappeler —</p>
            <p>{seances.find((x) => x.aSeRappeler?.trim()).aSeRappeler}</p>
          </section>
        )}
        {seances[0]?.prochainRdv?.quoi && (
          <p className="info centre">Prévu la dernière fois : <strong>{seances[0].prochainRdv.quoi}</strong></p>
        )}

        <BriefSeance client={c} seances={seances} />
        <button className="gros-bouton principal" onClick={surNouvelleSeance}>📝 Nouvelle séance</button>
        <div className="navigation">
          <button className="gros-bouton secondaire" onClick={surPlanSoin}>🧭 Plan de soin</button>
          <button className="gros-bouton secondaire" onClick={surRenseigner}>🔎 Me renseigner</button>
        </div>
        {c.planSoin && (
          <section className="carte">
            <p className="etiquette">— {c.planSoin.typePlan} —</p>
            <p><strong>Fréquence :</strong> {c.planSoin.frequence}</p>
            {c.planSoin.objectifs?.length > 0 && <ul className="liste-simple">{c.planSoin.objectifs.map((o) => <li key={o}>{o}</li>)}</ul>}
          </section>
        )}

        {seances.length > 0 && (
          <section className="carte">
            <p className="etiquette">— Séances ({seances.length}) —</p>
            <ul className="liste-seances">
              {seances.map((x) => (
                <li key={x.id}>
                  <button className="ligne-seance" onClick={() => surOuvrirSeance(x.id)}>
                    <span>{x.statut === 'validee' ? '🔒' : '📝'} {new Date(x.date + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' })} · {x.raison || '—'}{x.statut !== 'validee' ? ' · à finir' : ''}</span>
                    <small>stress {x.avant.stress ?? '—'}→{x.apres.stress ?? '—'} · inconfort {x.avant.inconfort ?? '—'}→{x.apres.inconfort ?? '—'}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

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
          <div className="navigation">
            <button className="gros-bouton secondaire" onClick={() => pdfQuestionnaireClient('voir')}>👁️ Voir le questionnaire PDF</button>
            <button className="gros-bouton secondaire" onClick={() => pdfQuestionnaireClient('telecharger')}>⬇️ Télécharger</button>
          </div>
        </section>

        <section className="carte">
          <p className="etiquette">— Coordonnées —</p>
          <dl className="resume">
            <dt>Adresse</dt><dd>{[c.adresse, c.ville, c.codePostal].filter(Boolean).join(', ')}</dd>
            <dt>Téléphone</dt><dd>{c.telephone || '—'}</dd>
            <dt>Courriel</dt><dd>{c.courriel || '—'} {c.consentCourriel === false && '(pas de communications)'}</dd>
            <dt>Date de naissance</dt><dd>{c.dateNaissance}</dd>
            <dt>Occupation</dt><dd>{c.occupation || '—'}</dd>
            <dt>Loisirs</dt><dd>{c.loisirsListe?.length ? c.loisirsListe.map((l) => `${l.nom}${l.frequence ? ` (${l.frequence.toLowerCase()})` : ''}`).join(', ') : [c.loisirs, c.loisirsFrequence].filter(Boolean).join(' · ') || '—'}</dd>
            <dt>Référé par</dt><dd>{c.referePar || '—'}</dd>
            <dt>1er massage suédois</dt><dd>{ouiNon(c.premierMassage)}</dd>
            {c.inapte && <><dt>Représentant légal</dt><dd>{c.representant}</dd></>}
            <dt>Dossier ouvert le</dt><dd>{dateFr(c.ouvertLe)}</dd>
          </dl>
        </section>

        <section className="carte">
          <p className="etiquette">— Consentements —</p>
          {[['loi25', 'Protection des renseignements (Loi 25)'], ['soin', 'Soin en massothérapie']].map(([type, nom]) => (
            <div key={type} className="ligne-consentement">
              <span>{c.consentements?.[type] ? '✅' : '⚠️'} {nom}</span>
              {c.consentements?.[type]
                ? <button className="lien" onClick={() => setTexteVu(texteVu === type ? null : type)}>signé le {dateFr(c.consentements[type].signeLe)}</button>
                : <button className="gros-bouton principal petit" onClick={() => surSigner(type)}>Faire signer</button>}
              {texteVu === type && (
                <div className="texte-consentement">
                  {c.consentements[type].texte.split('\n').map((l, i) => (l.trim() ? <p key={i}>{l}</p> : null))}
                  <img className="image-signature" src={c.consentements[type].signature} alt="Signature" />
                  <p className="info">Version {c.consentements[type].version}</p>
                </div>
              )}
            </div>
          ))}
          <p className="info">Transmission à une tierce partie (seulement si le client le demande) :</p>
          {(c.consentements?.tiers || []).map((t, i) => (
            <div key={i} className="ligne-consentement">
              <span>{t.retrait ? '🚫' : '✅'} {t.nom} — {t.mode}{t.contact ? ` : ${t.contact}` : ''}</span>
              <span className="info">signé le {dateFr(t.signeLe)}{t.retrait && ` · retiré le ${dateFr(t.retrait.date)}`}</span>
              {!t.retrait && <button className="lien" onClick={() => surSigner('retrait', i)}>Retirer ce consentement</button>}
            </div>
          ))}
          <button className="gros-bouton secondaire" onClick={() => surSigner('tiers')}>+ Transmission à un tiers</button>
        </section>

        <div className="navigation">
          <button className="gros-bouton secondaire" onClick={() => surMettreAJour(c)}>✏️ Mettre à jour le dossier</button>
          <button className="lien centre" onClick={exporterDossier}>📦 Exporter son dossier (portabilité, Loi 25)</button>
          <button className="gros-bouton secondaire" onClick={() => surEnvoyerQuestionnaire(c)}>📨 Envoyer le questionnaire</button>
        </div>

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
        {pdfOuvert && <VisionneusePdf pdf={pdfOuvert} surFermer={() => setPdfOuvert(null)} />}
      </main>
    </div>
  )
}
