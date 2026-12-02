// Assistant « + Client » (ouverture de dossier) en 6 petites étapes :
// 1. Identité  2. Coordonnées  3. Santé (1/2)  4. Santé (2/2)  5. Motif  6. Vérifier + signature
// Sert aussi à METTRE À JOUR un dossier (props « id » et « initial »).
// Contenu minimal exigé par le RMPQ (art. 9.1.1) : nom, sexe, date de naissance, adresse,
// questionnaire de santé, et notes sur le représentant légal si le client est inapte à consentir.
import { useState } from 'react'
import { PRESSIONS, SANTE_PARTIE_1, SANTE_PARTIE_2, SEXES, age } from '../donnees/questionnaire.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { ajouterClient, mettreAJourClient } from '../donnees/clients.js'
import Signature from '../composants/Signature.jsx'
import BlocAlertes from '../composants/BlocAlertes.jsx'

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
  const [etape, setEtape] = useState(1)
  const [c, setC] = useState(() => initial ? { ...initial } : { sante: {}, premierMassage: null, consentCourriel: null, inapte: false })
  const [signature, setSignature] = useState(null) // nouvelle signature du questionnaire
  const [raison, setRaison] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  const maj = (champs) => setC((x) => ({ ...x, ...champs }))
  const majSante = (qid, rep) => setC((x) => ({ ...x, sante: { ...x.sante, [qid]: rep } }))
  const ans = age(c.dateNaissance)

  function verifierEtape(n) {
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
    for (let n = 1; n <= 6; n++) {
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
      if (miseAJour) await mettreAJourClient(id, contenu, raison.trim())
      else await ajouterClient(contenu)
      surTermine()
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
      setOccupe(false)
    }
  }

  const alertes = etape === 6 ? calculerAlertes({ ...c, signatureQuestionnaire: signature || c.signatureQuestionnaire }) : []

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">{miseAJour ? 'Mettre à jour le dossier' : 'Nouveau client'}</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape} sur 6`}>
        {NOMS_ETAPES.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </div>
        ))}
      </div>

      <main className="contenu">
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
            <div className="ligne-deux">
              <Champ libelle="Loisirs / sports" valeur={c.loisirs} surChangement={(v) => maj({ loisirs: v })} />
              <Champ libelle="Fréquence" placeholder="ex. 3×/sem." valeur={c.loisirsFrequence} surChangement={(v) => maj({ loisirsFrequence: v })} />
            </div>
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
              {miseAJour && (
                <label className="champ">
                  Qu'est-ce qui change? (gardé dans l'historique)
                  <input placeholder="ex. nouvelle allergie" value={raison} onChange={(e) => setRaison(e.target.value)} />
                </label>
              )}
            </section>
          </>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape > 1 && <button className="gros-bouton secondaire" onClick={() => { setErreur(''); setEtape(etape - 1) }}>← Retour</button>}
          {etape < 6
            ? <button className="gros-bouton principal" onClick={suivant}>Suivant →</button>
            : <button className="gros-bouton principal" disabled={occupe} onClick={enregistrer}>{occupe ? 'Enregistrement…' : '✅ Enregistrer'}</button>}
        </div>
      </main>
    </div>
  )
}
