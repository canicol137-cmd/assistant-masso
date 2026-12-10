// 📄 Importer un questionnaire Medexa (PDF téléchargé de Medexa) → dossier dans ton app.
// L'identification est lue sur ton appareil; seule la partie santé, sans nom, va à l'IA.
// Ce qui manque par rapport à TON questionnaire devient « À confirmer au prochain rendez-vous ».
import { useState } from 'react'
import { analyserMedexa, textePdf } from '../outils/medexa.js'
import { demanderIA } from '../synchro/ia.js'
import { QUESTIONS_SANTE, age } from '../donnees/questionnaire.js'
import { ajouterClient, listerClients, mettreAJourClient } from '../donnees/clients.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { aConfirmer } from '../donnees/aConfirmer.js'
import { formaterCout } from '../donnees/usageIA.js'
import BlocAlertes from '../composants/BlocAlertes.jsx'
import CoutEstime from '../composants/CoutEstime.jsx'

const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Réponses de l'IA → mes cases (seulement les ids qui existent; « inconnu » = laissé vide)
function santeDepuisIA(liste) {
  const sante = {}
  for (const r of liste || []) {
    const q = QUESTIONS_SANTE.find((x) => x.id === r.id)
    if (!q || r.reponse === 'inconnu') continue
    if (r.reponse === 'non') sante[q.id] = { oui: false }
    else {
      const details = Object.fromEntries((r.details || []).filter((d) => q.details?.some((x) => x.id === d)).map((d) => [d, true]))
      sante[q.id] = { oui: true, details, precision: r.precision || '' }
    }
  }
  return sante
}

export default function ImporterMedexa({ surRetour, surOuvrirClient }) {
  const [analyse, setAnalyse] = useState(null) // { identification, texteSante }
  const [dossier, setDossier] = useState(null) // le dossier proposé
  const [existant, setExistant] = useState(null) // client déjà dans l'app
  const [etat, setEtat] = useState('')
  const [message, setMessage] = useState('')

  async function choisirFichier(e) {
    const fichier = e.target.files?.[0]
    if (!fichier) return
    setMessage(''); setDossier(null); setAnalyse(null)
    try {
      const a = analyserMedexa(await textePdf(fichier))
      setAnalyse(a)
      const { prenom, nom, dateNaissance } = a.identification
      const tous = await listerClients()
      setExistant(tous.find((c) => simple(c.nom) === simple(nom) && (simple(c.prenom) === simple(prenom) || (dateNaissance && c.dateNaissance === dateNaissance))) ?? null)
    } catch (err) {
      setMessage(err.message)
    }
  }

  async function classer() {
    setEtat('en-cours'); setMessage('')
    try {
      const { resultat: r, coutCents } = await demanderIA('medexa', {
        partieSanteMedexa: analyse.texteSante,
        mesQuestionsDeSante: QUESTIONS_SANTE.map((q) => ({ id: q.id, texte: q.texte, details: (q.details || []).map((d) => ({ id: d.id, texte: d.texte })) })),
      })
      const i = analyse.identification
      setDossier({
        ...i,
        sexe: i.sexe ?? null, consentCourriel: null,
        premierMassage: r.premierMassage === 'oui' ? true : r.premierMassage === 'non' ? false : null,
        referePar: r.referePar || undefined, zonesAEviter: null, pression: null, inapte: false,
        loisirsListe: r.loisirs?.length ? r.loisirs.map((l) => ({ nom: l.nom, frequence: l.frequence || '' })) : undefined,
        motif: r.motif, objectifs: r.objectifs, sante: santeDepuisIA(r.sante), notesMedexa: r.resumeDouleur,
        origine: 'Questionnaire Medexa importé (à compléter au prochain rendez-vous)',
        importeMedexaLe: new Date().toISOString(),
      })
      setMessage(`💲 ${formaterCout(coutCents)} (US)`)
      setEtat('')
    } catch (err) {
      setMessage(err.message); setEtat('erreur')
    }
  }

  async function enregistrer() {
    setEtat('enregistrement')
    if (existant) {
      // On complète SEULEMENT ce qui est vide dans ton dossier : rien de ce que tu as déjà n'est remplacé
      // eslint-disable-next-line no-unused-vars
      const { id, version, enregistreLe, ...actuel } = existant
      const complete = { ...actuel, sante: { ...dossier.sante, ...actuel.sante } }
      for (const [k, v] of Object.entries(dossier)) if (k !== 'sante' && (complete[k] == null || complete[k] === '') && v != null && v !== '') complete[k] = v
      await mettreAJourClient(existant.id, complete, 'Complété avec le questionnaire Medexa')
      surOuvrirClient(existant.id)
    } else {
      surOuvrirClient(await ajouterClient(dossier))
    }
  }

  const i = analyse?.identification
  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Questionnaire Medexa</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>1. Le PDF de Medexa</h2>
          <p className="info">Dans Medexa, télécharge le questionnaire de santé du client (PDF), puis choisis-le ici.</p>
          <label className="gros-bouton secondaire">
            📄 Choisir le PDF
            <input type="file" accept="application/pdf" hidden onChange={choisirFichier} />
          </label>
        </section>

        {i && (
          <section className="carte">
            <h2>2. {i.prenom} {i.nom}</h2>
            <p>{i.dateNaissance ? `${age(i.dateNaissance)} ans` : 'Date de naissance introuvable'}{i.ville ? ` · ${i.ville}` : ''}</p>
            {existant && <p className="alerte jaune">Ce client est déjà dans ton app : son dossier sera <strong>complété</strong> (rien de ce que tu as déjà ne sera remplacé).</p>}
            <p className="info">🔒 Nom, adresse, téléphone, courriel et date de naissance restent sur ton appareil. Seule la partie santé, sans nom, est envoyée à l'IA pour la classer dans ton questionnaire.</p>
            {!dossier && (
              <>
                <button className="gros-bouton principal" disabled={etat === 'en-cours'} onClick={classer}>
                  {etat === 'en-cours' ? 'Classement…' : '✨ Classer dans mon questionnaire'}
                </button>
                <CoutEstime tache="medexa" />
              </>
            )}
          </section>
        )}

        {message && <p className={etat === 'erreur' || !dossier ? 'message' : 'cout-ia'}>{message}</p>}

        {dossier && (
          <>
            <BlocAlertes alertes={calculerAlertes(dossier)} />
            {dossier.motif && <section className="carte"><p className="sous-titre-carte">Motif</p><p>{dossier.motif}</p></section>}
            {dossier.notesMedexa && <section className="carte"><p className="sous-titre-carte">Évaluation de la douleur (Medexa)</p><p>{dossier.notesMedexa}</p></section>}
            <section className="carte rappel">
              <p className="sous-titre-carte">❓ À confirmer au prochain rendez-vous</p>
              <ul className="liste-simple">{aConfirmer(existant ? { ...dossier, ...existant, sante: { ...dossier.sante, ...existant.sante } } : dossier).map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
            <button className="gros-bouton principal" disabled={etat === 'enregistrement'} onClick={enregistrer}>
              {existant ? '✅ Compléter son dossier' : '✅ Créer le dossier'}
            </button>
          </>
        )}
      </main>
    </div>
  )
}
