// 📄 Importer de Medexa → dossier dans ton app. Un ou plusieurs PDF à la fois :
// la FICHE CLIENT (identité) et/ou le QUESTIONNAIRE de santé (2 formats).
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
    const fichiers = [...(e.target.files || [])]
    if (!fichiers.length) return
    setMessage(''); setDossier(null); setAnalyse(null)
    try {
      const lus = []
      for (const f of fichiers) {
        try { lus.push(analyserMedexa(await textePdf(f))) } catch { throw new Error(`« ${f.name} » ne ressemble pas à une fiche ou à un questionnaire Medexa.`) }
      }
      // La fiche client (C) a priorité pour l'identité; le questionnaire complète ce qui manque
      lus.sort((x, y) => (x.format === 'C' ? -1 : 0) - (y.format === 'C' ? -1 : 0))
      const identification = {}
      for (const l of lus) for (const [k, v] of Object.entries(l.identification)) if (v && !identification[k]) identification[k] = v
      const avertissements = []
      const ddn = new Set(lus.flatMap((l) => [l.identification.dateNaissance, l.identification.ddnEcrite]).filter(Boolean))
      if (ddn.size > 1) avertissements.push(`Dates de naissance différentes selon les documents (${[...ddn].join(' et ')}) : j'ai gardé ${identification.dateNaissance}. Vérifie avec le client.`)
      const noms = new Set(lus.map((l) => simple(`${l.identification.prenom} ${l.identification.nom}`)))
      if (noms.size > 1) throw new Error('Ces documents ne semblent pas être pour le même client. Importe-les un à la fois.')
      const questionnaire = lus.find((l) => l.texteSante)
      const a = {
        identification, avertissements, texteSante: questionnaire?.texteSante ?? null,
        documents: lus.map((l) => (l.format === 'C' ? 'Fiche client' : 'Questionnaire de santé')),
      }
      setAnalyse(a)
      const { prenom, nom, dateNaissance } = a.identification
      const tous = await listerClients()
      setExistant(tous.find((c) => simple(c.nom) === simple(nom) && (simple(c.prenom) === simple(prenom) || (dateNaissance && c.dateNaissance === dateNaissance))) ?? null)
    } catch (err) {
      setMessage(err.message)
    }
  }

  function dossierDeBase(i) {
    // eslint-disable-next-line no-unused-vars
    const { ddnEcrite, ...identite } = i
    return {
      ...identite,
      sexe: i.sexe ?? null, consentCourriel: null, premierMassage: null, zonesAEviter: null, pression: null, inapte: false,
      sante: {}, origine: 'Importé de Medexa (à compléter au prochain rendez-vous)', importeMedexaLe: new Date().toISOString(),
    }
  }

  async function classer() {
    setEtat('en-cours'); setMessage('')
    try {
      const { resultat: r, coutCents } = await demanderIA('medexa', {
        partieSanteMedexa: analyse.texteSante,
        mesQuestionsDeSante: QUESTIONS_SANTE.map((q) => ({ id: q.id, texte: q.texte, details: (q.details || []).map((d) => ({ id: d.id, texte: d.texte })) })),
      })
      setDossier({
        ...dossierDeBase(analyse.identification),
        premierMassage: r.premierMassage === 'oui' ? true : r.premierMassage === 'non' ? false : null,
        referePar: r.referePar || undefined,
        loisirsListe: r.loisirs?.length ? r.loisirs.map((l) => ({ nom: l.nom, frequence: l.frequence || '' })) : undefined,
        motif: r.motif, objectifs: r.objectifs, sante: santeDepuisIA(r.sante), notesMedexa: r.resumeDouleur,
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
          <p className="info">Dans Medexa, télécharge la <strong>fiche client</strong> et/ou le <strong>questionnaire de santé</strong> (PDF), puis choisis-les ici (tu peux en choisir plusieurs).</p>
          <label className="gros-bouton secondaire">
            📄 Choisir le ou les PDF
            <input type="file" accept="application/pdf" multiple hidden onChange={choisirFichier} />
          </label>
        </section>

        {i && (
          <section className="carte">
            <h2>2. {i.prenom} {i.nom}</h2>
            <p>{i.dateNaissance ? `${age(i.dateNaissance)} ans` : 'Date de naissance introuvable'}{i.ville ? ` · ${i.ville}` : ''}</p>
            <p className="info">Lu : {analyse.documents.join(' + ')}</p>
            {analyse.avertissements.map((t) => <p key={t} className="alerte jaune">⚠️ {t}</p>)}
            {existant && <p className="alerte jaune">Ce client est déjà dans ton app : son dossier sera <strong>complété</strong> (rien de ce que tu as déjà ne sera remplacé).</p>}
            <p className="info">🔒 Nom, adresse, téléphone, courriel et date de naissance restent sur ton appareil. Seule la partie santé, sans nom, est envoyée à l'IA pour la classer dans ton questionnaire.</p>
            {!dossier && !analyse.texteSante && (
              <>
                <p className="info">Pas de questionnaire de santé : le dossier sera créé avec l'identité seulement, et toute la santé sera « à confirmer ».</p>
                <button className="gros-bouton principal" onClick={() => setDossier(dossierDeBase(analyse.identification))}>Continuer</button>
              </>
            )}
            {!dossier && analyse.texteSante && (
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
