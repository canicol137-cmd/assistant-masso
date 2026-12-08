// Page PUBLIQUE que ton client ouvre avec le lien reçu par texto ou courriel.
// Aucun compte, aucun NIP. Il n'a accès à RIEN d'autre que ce formulaire.
// Ordre (Loi 25) : 1) consentement à la collecte AVANT tout renseignement,
// puis le questionnaire, puis le consentement au soin et les signatures.
// Les réponses sont chiffrées sur SON téléphone avec ta clé publique, puis envoyées.
import { useEffect, useState } from 'react'
import { creerClientPublic } from '../synchro/config.js'

const supabase = creerClientPublic() // connexion séparée : ne touche jamais la session du massothérapeute
import { chiffrerPourTherapeute } from './chiffrementClient.js'
import { PRESSIONS, SANTE_PARTIE_1, SANTE_PARTIE_2, SEXES, age } from '../donnees/questionnaire.js'
import QuestionSante from '../composants/QuestionSante.jsx'
import EditeurLoisirs from '../composants/EditeurLoisirs.jsx'
import ChampAdresse from '../composants/ChampAdresse.jsx'
import BlocConsentement from '../composants/BlocConsentement.jsx'
import Signature from '../composants/Signature.jsx'

const ETAPES = ['Consentement', 'Identité', 'Coordonnées', 'Santé 1', 'Santé 2', 'Motif', 'Signatures']

function Champ({ libelle, valeur, surChangement, ...autres }) {
  return (
    <label className="champ">
      {libelle}
      <input value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} {...autres} />
    </label>
  )
}

function OuiNon({ libelle, valeur, surChangement }) {
  return (
    <div className="champ">
      {libelle}
      <div className="choix">
        <button className={valeur === false ? 'choisi' : ''} onClick={() => surChangement(false)}>Non</button>
        <button className={valeur === true ? 'choisi' : ''} onClick={() => surChangement(true)}>Oui</button>
      </div>
    </div>
  )
}

export default function QuestionnaireClient({ idInvitation }) {
  const [invitation, setInvitation] = useState(undefined) // undefined = chargement, null = lien invalide
  const [etape, setEtape] = useState(1)
  const [c, setC] = useState({ sante: {}, loisirsListe: [], consentCourriel: null, premierMassage: null, pourUneAutrePersonne: false })
  const [sig, setSig] = useState({ loi25: null, soin: null, questionnaire: null })
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState('') // '' | 'en-cours' | 'fait'

  useEffect(() => {
    supabase.rpc('lire_invitation', { p_id: idInvitation }).then(({ data, error }) => {
      setInvitation(!error && data?.length ? data[0] : null)
    })
  }, [idInvitation])

  const maj = (champs) => setC((x) => ({ ...x, ...champs }))
  const ans = age(c.dateNaissance)
  const infos = invitation?.infos

  function verifier(n) {
    if (n === 1 && !sig.loi25) return 'Veuillez signer le consentement pour continuer.'
    if (n === 2) {
      if (!c.prenom?.trim() || !c.nom?.trim()) return 'Le prénom et le nom sont obligatoires.'
      if (!c.dateNaissance) return 'La date de naissance est obligatoire.'
      if (!c.sexe) return 'Veuillez indiquer votre sexe.'
      if (c.pourUneAutrePersonne && !c.representant?.trim()) return 'Indiquez votre nom et votre lien avec la personne.'
    }
    if (n === 3 && !c.adresse?.trim()) return "L'adresse est obligatoire."
    if (n === 4 || n === 5) {
      const manque = (n === 4 ? SANTE_PARTIE_1 : SANTE_PARTIE_2).find((q) => c.sante[q.id]?.oui !== true && c.sante[q.id]?.oui !== false)
      if (manque) return `Veuillez répondre à : « ${manque.texte} ».`
    }
    if (n === 6 && !c.motif?.trim()) return 'Indiquez la raison de votre consultation.'
    if (n === 7) {
      if (!sig.questionnaire) return 'Veuillez signer pour confirmer vos renseignements de santé.'
      if (!sig.soin) return 'Veuillez signer le consentement au soin.'
    }
    return ''
  }

  function suivant() {
    const p = verifier(etape)
    if (p) return setErreur(p)
    setErreur('')
    setEtape(etape + 1)
    window.scrollTo(0, 0)
  }

  async function envoyer() {
    for (let n = 1; n <= 7; n++) {
      const p = verifier(n)
      if (p) {
        setEtape(n)
        return setErreur(p)
      }
    }
    setEnvoi('en-cours')
    setErreur('')
    try {
      const maintenant = new Date().toISOString()
      const reponse = {
        ...c,
        loisirsListe: c.loisirsListe.filter((l) => l.nom.trim()),
        inapte: c.pourUneAutrePersonne,
        signatures: sig,
        signeLe: maintenant,
        consentementsTextes: { loi25: infos.texteLoi25, soin: infos.texteSoin, version: infos.version },
      }
      const chiffre = await chiffrerPourTherapeute(reponse, invitation.cle_publique)
      const { data, error } = await supabase.rpc('envoyer_reponse', { p_id: idInvitation, p_cle_id: invitation.cle_id, ...Object.fromEntries(Object.entries(chiffre).map(([k, v]) => ['p_' + k, v])) })
      if (error) throw error
      if (!data) throw new Error("Ce lien n'est plus valide (déjà utilisé ou expiré).")
      setEnvoi('fait')
      window.scrollTo(0, 0)
    } catch (e) {
      setErreur("L'envoi n'a pas fonctionné : " + (e.message || 'vérifiez votre connexion Internet') + ' Réessayez.')
      setEnvoi('')
    }
  }

  // ----- Écrans -----
  const entete = (
    <header className="entete">
      <img className="logo-entete" src="logo-blanc.png" alt={infos?.nomTherapeute || 'Massothérapie'} />
    </header>
  )

  if (invitation === undefined) return <div className="accueil">{entete}<p className="info centre">Chargement…</p></div>
  if (invitation === null)
    return (
      <div className="accueil">{entete}
        <main className="contenu">
          <section className="carte-pas">
            <h2>Ce lien n'est plus valide</h2>
            <p>Il a peut-être déjà été utilisé, ou il est expiré. Communiquez avec votre massothérapeute pour en recevoir un nouveau.</p>
          </section>
        </main>
      </div>
    )
  if (envoi === 'fait')
    return (
      <div className="accueil">{entete}
        <main className="contenu">
          <section className="carte-pas">
            <p className="grand-emoji" aria-hidden="true">✅</p>
            <h2>Merci {c.prenom}!</h2>
            <p>Votre questionnaire a été envoyé de façon sécuritaire à {infos.nomTherapeute}. Vous pouvez fermer cette page.</p>
          </section>
        </main>
      </div>
    )

  return (
    <div className="accueil questionnaire-public">
      {entete}
      <div className="progression" aria-label={`Étape ${etape} sur 7`}>
        {ETAPES.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}>
            <span className="trait" />
          </div>
        ))}
      </div>

      <main className="contenu pile-cartes">
        {etape === 1 && (
          <>
            <section className="carte">
              <h2>Questionnaire de santé</h2>
              <p className="info">
                {infos.nomTherapeute}, massothérapeute ({infos.nomClinique}), vous demande de remplir ce questionnaire avant votre rendez-vous.
                Cela prend environ 5 minutes. Vos réponses sont chiffrées : seul votre massothérapeute pourra les lire.
              </p>
            </section>
            <BlocConsentement titre="1. Protection de vos renseignements" texte={infos.texteLoi25} surSignature={(v) => setSig({ ...sig, loi25: v })}>
              <p className="info">Veuillez lire et signer avant de commencer.</p>
            </BlocConsentement>
          </>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>Identité</h2>
            <label className="case">
              <input type="checkbox" checked={c.pourUneAutrePersonne} onChange={(e) => maj({ pourUneAutrePersonne: e.target.checked })} />
              Je remplis pour une autre personne (enfant ou personne inapte)
            </label>
            {c.pourUneAutrePersonne && <Champ libelle="Votre nom et votre lien avec la personne" valeur={c.representant} surChangement={(v) => maj({ representant: v })} />}
            <Champ libelle="Prénom" valeur={c.prenom} surChangement={(v) => maj({ prenom: v })} autoComplete="given-name" />
            <Champ libelle="Nom" valeur={c.nom} surChangement={(v) => maj({ nom: v })} autoComplete="family-name" />
            <Champ libelle="Date de naissance" type="date" valeur={c.dateNaissance} surChangement={(v) => maj({ dateNaissance: v })} />
            {ans !== null && <p className="info">{ans} ans</p>}
            <div className="champ">
              Sexe
              <div className="choix trois">
                {SEXES.map((x) => <button key={x} className={c.sexe === x ? 'choisi' : ''} onClick={() => maj({ sexe: x })}>{x}</button>)}
              </div>
            </div>
          </section>
        )}

        {etape === 3 && (
          <section className="carte">
            <h2>Coordonnées et habitudes</h2>
            <ChampAdresse valeur={c.adresse} surChangement={(v) => maj({ adresse: v })} surChoix={(a) => maj(a)} />
            <div className="ligne-deux">
              <Champ libelle="Ville" valeur={c.ville} surChangement={(v) => maj({ ville: v })} autoComplete="address-level2" />
              <Champ libelle="Code postal" valeur={c.codePostal} surChangement={(v) => maj({ codePostal: v.toUpperCase() })} autoComplete="postal-code" />
            </div>
            <Champ libelle="Téléphone" type="tel" valeur={c.telephone} surChangement={(v) => maj({ telephone: v })} autoComplete="tel" />
            <Champ libelle="Courriel" type="email" valeur={c.courriel} surChangement={(v) => maj({ courriel: v })} autoComplete="email" />
            <OuiNon libelle="Acceptez-vous de recevoir des communications par courriel?" valeur={c.consentCourriel} surChangement={(v) => maj({ consentCourriel: v })} />
            <Champ libelle="Occupation" valeur={c.occupation} surChangement={(v) => maj({ occupation: v })} />
            <EditeurLoisirs liste={c.loisirsListe} surChangement={(l) => maj({ loisirsListe: l })} />
            <Champ libelle="Qui vous a référé?" valeur={c.referePar} surChangement={(v) => maj({ referePar: v })} />
            <OuiNon libelle="Est-ce votre premier massage suédois?" valeur={c.premierMassage} surChangement={(v) => maj({ premierMassage: v })} />
          </section>
        )}

        {(etape === 4 || etape === 5) && (
          <section className="carte">
            <h2>Votre santé ({etape === 4 ? '1' : '2'}/2)</h2>
            {(etape === 4 ? SANTE_PARTIE_1 : SANTE_PARTIE_2).map((q) => (
              <QuestionSante key={q.id} q={q} reponse={c.sante[q.id]} surChangement={(r) => maj({ sante: { ...c.sante, [q.id]: r } })} />
            ))}
          </section>
        )}

        {etape === 6 && (
          <section className="carte">
            <h2>Votre consultation</h2>
            <label className="champ">
              Raison de la consultation
              <textarea rows={3} value={c.motif ?? ''} onChange={(e) => maj({ motif: e.target.value })} />
            </label>
            <label className="champ">
              Vos objectifs
              <textarea rows={3} value={c.objectifs ?? ''} onChange={(e) => maj({ objectifs: e.target.value })} />
            </label>
            <Champ libelle="Zones à ne pas masser" valeur={c.zonesAEviter} surChangement={(v) => maj({ zonesAEviter: v })} />
            <div className="champ">
              Pression désirée
              <div className="choix trois">
                {PRESSIONS.map((p) => <button key={p} className={c.pression === p ? 'choisi' : ''} onClick={() => maj({ pression: p })}>{p}</button>)}
              </div>
            </div>
          </section>
        )}

        {etape === 7 && (
          <>
            <section className="carte">
              <h2>Vos renseignements de santé</h2>
              <p className="info">Je confirme que les renseignements de santé fournis sont exacts.</p>
              <Signature valeur={null} surChangement={(v) => setSig({ ...sig, questionnaire: v })} />
            </section>
            <BlocConsentement titre="2. Consentement au soin" texte={infos.texteSoin} surSignature={(v) => setSig({ ...sig, soin: v })} />
          </>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape > 1 && <button className="gros-bouton secondaire" onClick={() => { setErreur(''); setEtape(etape - 1); window.scrollTo(0, 0) }}>← Retour</button>}
          {etape < 7
            ? <button className="gros-bouton principal" onClick={suivant}>Suivant →</button>
            : <button className="gros-bouton principal" disabled={envoi === 'en-cours'} onClick={envoyer}>{envoi === 'en-cours' ? 'Envoi sécurisé…' : '✅ Envoyer'}</button>}
        </div>
        <p className="info centre">🔒 Envoi chiffré · {infos.nomTherapeute} · {[infos.courrielPro, infos.telephonePro].filter(Boolean).join(' · ')}</p>
      </main>
    </div>
  )
}
