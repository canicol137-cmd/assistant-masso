// Assistant « + Client » (ouverture de dossier) en 6 petites étapes :
// 1. Identité  2. Coordonnées  3. Santé (1/2)  4. Santé (2/2)  5. Motif  6. Vérifier + signature
// Sert aussi à METTRE À JOUR un dossier (props « id » et « initial »).
// Contenu minimal exigé par le RMPQ (art. 9.1.1) : nom, sexe, date de naissance, adresse,
// questionnaire de santé, et notes sur le représentant légal si le client est inapte à consentir.
import { useEffect, useState } from 'react'
import { PRESSIONS, SANTE_PARTIE_1, SANTE_PARTIE_2, SEXES, age } from '../donnees/questionnaire.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { ajouterClient, mettreAJourClient } from '../donnees/clients.js'
import Signature from '../composants/Signature.jsx'
import EditeurLoisirs from '../composants/EditeurLoisirs.jsx'
import BlocAlertes from '../composants/BlocAlertes.jsx'
import BlocConsentement from '../composants/BlocConsentement.jsx'
import { coordonneesCompletes, lireReglages } from '../donnees/reglages.js'
import { consentementSigne, texteLoi25, texteSoin } from '../donnees/consentements.js'

const NOMS_ETAPES = ['Identité', 'Contact', 'Santé 1', 'Santé 2', 'Motif', 'Signer']

// Une question de santé : Oui / Non + précisions si Oui
function QuestionSante({ q, reponse = {}, surChangement }) {
  const changer = (champs) => surChangement({ ...reponse, ...champs })
  return (
    <div className={'question-sante' + (reponse.oui === true ? ' oui' : '')}>
      <p>{q.texte}</p>
      <div className="choix petit">
        <button className={reponse.oui === false ? 'choisi' : ''} onClick={() => changer({ oui: false })}>Non</button>
        <button className={reponse.oui === true ? 'choisi' : ''} onClick={() => changer({ oui: true })}>Oui</button>
      </div>
      {reponse.oui === true && (
        <div className="precisions">
          {q.details?.map((d) => (
            <label key={d.id} className="case">
              <input type="checkbox" checked={reponse.details?.[d.id] === true}
                onChange={(e) => changer({ details: { ...reponse.details, [d.id]: e.target.checked } })} />
              {d.texte}
            </label>
          ))}
          {q.precision && (
            <label className="champ">
              {q.precision}
              <input value={reponse.precision ?? ''} onChange={(e) => changer({ precision: e.target.value })} />
            </label>
          )}
          {q.nombre && (
            <label className="champ">
              {q.nombre}
              <input inputMode="numeric" value={reponse.nombre ?? ''} onChange={(e) => changer({ nombre: e.target.value })} />
            </label>
          )}
        </div>
      )}
    </div>
  )
}

// Petit champ texte réutilisable
function Champ({ libelle, valeur, surChangement, ...autres }) {
  return (
    <label className="champ">
      {libelle}
      <input value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} {...autres} />
    </label>
  )
}

export default function AssistantClient({ id, initial, surTermine, surQuitter }) {
  const miseAJour = Boolean(id)
  // Nouveau client : on commence à l'étape 0 = consentement Loi 25 (AVANT de recueillir quoi que ce soit)
  const premiere = miseAJour ? 1 : 0
  const [etape, setEtape] = useState(premiere)
  const [reglages, setReglages] = useState(null)
  const [sigLoi25, setSigLoi25] = useState(null)
  const [sigSoin, setSigSoin] = useState(null)
  const [c, setC] = useState(() => initial ? { ...initial } : { sante: {}, premierMassage: null, consentCourriel: null, inapte: false })
  const [signature, setSignature] = useState(null) // nouvelle signature du questionnaire
  const [raison, setRaison] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  const maj = (champs) => setC((x) => ({ ...x, ...champs }))
  const majSante = (qid, rep) => setC((x) => ({ ...x, sante: { ...x.sante, [qid]: rep } }))
  const ans = age(c.dateNaissance)
  const soinManquant = !c.consentements?.soin

  useEffect(() => {
    lireReglages().then(setReglages)
  }, [])

  function verifierEtape(n) {
    if (n === 0) {
      if (!reglages || !coordonneesCompletes(reglages)) return "Entre d'abord tes coordonnées professionnelles dans ⚙️ Réglages."
      if (!sigLoi25) return 'Le client doit signer le consentement avant que tu recueilles ses renseignements.'
    }
    if (n === 1) {
      if (!c.prenom?.trim() || !c.nom?.trim()) return 'Le prénom et le nom sont obligatoires.'
      if (!c.dateNaissance) return 'La date de naissance est obligatoire (RMPQ).'
      if (!c.sexe) return 'Le sexe est obligatoire (RMPQ).'
    }
    if (n === 2 && !c.adresse?.trim()) return "L'adresse est obligatoire (RMPQ)."
    if (n === 3 || n === 4) {
      const qs = n === 3 ? SANTE_PARTIE_1 : SANTE_PARTIE_2
      const manque = qs.find((q) => c.sante[q.id]?.oui !== true && c.sante[q.id]?.oui !== false)
      if (manque) return `Réponds à : « ${manque.texte} ».`
    }
    if (n === 5) {
      if (!c.motif?.trim()) return 'Le motif de consultation est obligatoire.'
      if (c.inapte && !c.representant?.trim()) return 'Indique le représentant légal qui consent pour le client.'
    }
    if (n === 6 && !miseAJour && !signature) return 'Le client doit signer le questionnaire.'
    if (n === 6 && !miseAJour && soinManquant && !sigSoin) return 'Le client doit signer le consentement au soin.'
    return ''
  }

  function suivant() {
    const p = verifierEtape(etape)
    if (p) return setErreur(p)
    setErreur('')
    setEtape(etape + 1)
    window.scrollTo(0, 0)
  }

  async function enregistrer() {
    for (let n = premiere; n <= 6; n++) {
      const p = verifierEtape(n)
      if (p) {
        setEtape(n)
        return setErreur(p)
      }
    }
    setOccupe(true)
    try {
      // eslint-disable-next-line no-unused-vars
      const { id: _id, version, enregistreLe, ...contenu } = c
      if (signature) {
        contenu.signatureQuestionnaire = signature
        contenu.questionnaireSigneLe = new Date().toISOString()
      }
      // Loisirs : on garde seulement les lignes remplies (l'ancien format texte est remplacé)
      if (contenu.loisirsListe) {
        contenu.loisirsListe = contenu.loisirsListe.filter((l) => l.nom.trim())
        delete contenu.loisirs
        delete contenu.loisirsFrequence
      }
      // Consentements : on garde le texte EXACT signé
      const consentements = { ...(contenu.consentements || {}) }
      if (sigLoi25) consentements.loi25 = consentementSigne(texteLoi25(reglages), sigLoi25)
      if (sigSoin) consentements.soin = consentementSigne(texteSoin(), sigSoin)
      contenu.consentements = consentements
      if (miseAJour) await mettreAJourClient(id, contenu, raison.trim())
      else await ajouterClient(contenu)
      surTermine()
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
      setOccupe(false)
    }
  }

  const alertes = etape === 6 ? calculerAlertes({ ...c, signatureQuestionnaire: signature || c.signatureQuestionnaire, consentements: { ...c.consentements, ...(sigLoi25 && { loi25: true }), ...(sigSoin && { soin: true }) } }) : []

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">{miseAJour ? 'Mettre à jour le dossier' : 'Nouveau client'}</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape - premiere + 1} sur ${7 - premiere}`}>
        {(miseAJour ? NOMS_ETAPES : ['Accord', ...NOMS_ETAPES]).map((nom, i) => (
          <div key={nom} className={'pas' + (i + premiere <= etape ? ' fait' : '')}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </div>
        ))}
      </div>

      <main className="contenu">
        {etape === 0 && reglages && !coordonneesCompletes(reglages) && (
          <section className="carte">
            <h2>Une info avant de commencer</h2>
            <p className="info">Le consentement contient ton nom, ton numéro de membre, la clinique et tes coordonnées. Entre-les une fois dans ⚙️ Réglages → Coordonnées professionnelles.</p>
          </section>
        )}
        {etape === 0 && reglages && coordonneesCompletes(reglages) && (
          <BlocConsentement titre="Consentement — protection des renseignements (Loi 25)" texte={texteLoi25(reglages)} surSignature={setSigLoi25}>
            <p className="info">À faire lire et signer AVANT de remplir le dossier.</p>
          </BlocConsentement>
        )}

        {etape === 1 && (
          <section className="carte">
            <h2>Identité</h2>
            <Champ libelle="Prénom" valeur={c.prenom} surChangement={(v) => maj({ prenom: v })} autoComplete="off" />
            <Champ libelle="Nom" valeur={c.nom} surChangement={(v) => maj({ nom: v })} autoComplete="off" />
            <Champ libelle="Date de naissance" type="date" valeur={c.dateNaissance} surChangement={(v) => maj({ dateNaissance: v })} />
            {ans !== null && <p className="info">{ans} ans{ans < 18 && ' — client mineur'}</p>}
            <div className="champ">
              Sexe
              <div className="choix trois">
                {SEXES.map((s) => <button key={s} className={c.sexe === s ? 'choisi' : ''} onClick={() => maj({ sexe: s })}>{s}</button>)}
              </div>
            </div>
          </section>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>Coordonnées et habitudes</h2>
            <Champ libelle="Adresse" valeur={c.adresse} surChangement={(v) => maj({ adresse: v })} autoComplete="off" />
            <div className="ligne-deux">
              <Champ libelle="Ville" valeur={c.ville} surChangement={(v) => maj({ ville: v })} />
              <Champ libelle="Code postal" valeur={c.codePostal} surChangement={(v) => maj({ codePostal: v.toUpperCase() })} />
            </div>
            <Champ libelle="Téléphone" type="tel" valeur={c.telephone} surChangement={(v) => maj({ telephone: v })} />
            <Champ libelle="Courriel" type="email" valeur={c.courriel} surChangement={(v) => maj({ courriel: v })} />
            <div className="champ">
              Consent à recevoir des communications par courriel?
              <div className="choix">
                <button className={c.consentCourriel === false ? 'choisi' : ''} onClick={() => maj({ consentCourriel: false })}>Non</button>
                <button className={c.consentCourriel === true ? 'choisi' : ''} onClick={() => maj({ consentCourriel: true })}>Oui</button>
              </div>
            </div>
            <Champ libelle="Occupation" valeur={c.occupation} surChangement={(v) => maj({ occupation: v })} />
            <EditeurLoisirs liste={c.loisirsListe ?? (c.loisirs ? [{ nom: c.loisirs, frequence: c.loisirsFrequence || '' }] : [])}
              surChangement={(l) => maj({ loisirsListe: l })} />
            <Champ libelle="Référé par" valeur={c.referePar} surChangement={(v) => maj({ referePar: v })} />
            <div className="champ">
              Premier massage suédois?
              <div className="choix">
                <button className={c.premierMassage === false ? 'choisi' : ''} onClick={() => maj({ premierMassage: false })}>Non</button>
                <button className={c.premierMassage === true ? 'choisi' : ''} onClick={() => maj({ premierMassage: true })}>Oui</button>
              </div>
            </div>
          </section>
        )}

        {(etape === 3 || etape === 4) && (
          <section className="carte">
            <h2>État de santé ({etape === 3 ? '1' : '2'}/2)</h2>
            {(etape === 3 ? SANTE_PARTIE_1 : SANTE_PARTIE_2).map((q) => (
              <QuestionSante key={q.id} q={q} reponse={c.sante[q.id]} surChangement={(r) => majSante(q.id, r)} />
            ))}
          </section>
        )}

        {etape === 5 && (
          <section className="carte">
            <h2>Motif et préférences</h2>
            <label className="champ">
              Motif de consultation
              <textarea rows={3} value={c.motif ?? ''} onChange={(e) => maj({ motif: e.target.value })} />
            </label>
            <label className="champ">
              Objectifs du client
              <textarea rows={3} value={c.objectifs ?? ''} onChange={(e) => maj({ objectifs: e.target.value })} />
            </label>
            <Champ libelle="Zones à ne pas masser" valeur={c.zonesAEviter} surChangement={(v) => maj({ zonesAEviter: v })} />
            <div className="champ">
              Pression désirée
              <div className="choix trois">
                {PRESSIONS.map((p) => <button key={p} className={c.pression === p ? 'choisi' : ''} onClick={() => maj({ pression: p })}>{p}</button>)}
              </div>
            </div>
            <label className="case">
              <input type="checkbox" checked={c.surchargePonderale === true} onChange={(e) => maj({ surchargePonderale: e.target.checked })} />
              Installation : surcharge pondérale (précautions en procubitus)
            </label>
            <label className="case">
              <input type="checkbox" checked={c.inapte === true} onChange={(e) => maj({ inapte: e.target.checked })} />
              Le client est inapte à consentir (un représentant légal consent pour lui)
            </label>
            {c.inapte && <Champ libelle="Représentant légal (nom et lien)" valeur={c.representant} surChangement={(v) => maj({ representant: v })} />}
          </section>
        )}

        {etape === 6 && (
          <>
            <BlocAlertes alertes={alertes} />
            <section className="carte">
              <h2>Signature du questionnaire</h2>
              <p className="info">
                {c.prenom} {c.nom} confirme que les renseignements de santé sont exacts
                {miseAJour ? ' (signer seulement si le client a revu le questionnaire avec toi)' : ''}.
              </p>
              <Signature valeur={null} surChangement={setSignature} />
            </section>
            {soinManquant && (
              <BlocConsentement titre="Consentement au soin en massothérapie" texte={texteSoin()} surSignature={setSigSoin} />
            )}
            {miseAJour && (
              <section className="carte">
                <label className="champ">
                  Qu'est-ce qui change? (gardé dans l'historique)
                  <input placeholder="ex. nouvelle allergie" value={raison} onChange={(e) => setRaison(e.target.value)} />
                </label>
              </section>
            )}
          </>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape > premiere && <button className="gros-bouton secondaire" onClick={() => { setErreur(''); setEtape(etape - 1) }}>← Retour</button>}
          {etape < 6
            ? <button className="gros-bouton principal" onClick={suivant}>Suivant →</button>
            : <button className="gros-bouton principal" disabled={occupe} onClick={enregistrer}>{occupe ? 'Enregistrement…' : '✅ Enregistrer'}</button>}
        </div>
      </main>
    </div>
  )
}
