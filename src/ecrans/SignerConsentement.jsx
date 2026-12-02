// Faire signer UN consentement pour un client existant :
//   type = 'loi25' | 'soin' | 'tiers' (nouvelle transmission) | 'retrait' (retirer une transmission)
import { useEffect, useState } from 'react'
import { historiqueClient, mettreAJourClient } from '../donnees/clients.js'
import { coordonneesCompletes, lireReglages } from '../donnees/reglages.js'
import { consentementSigne, texteLoi25, texteSoin, texteTiers } from '../donnees/consentements.js'
import BlocConsentement from '../composants/BlocConsentement.jsx'
import Signature from '../composants/Signature.jsx'

const TITRES = {
  loi25: 'Consentement — protection des renseignements (Loi 25)',
  soin: 'Consentement au soin en massothérapie',
  tiers: "Transmission d'informations à une tierce partie",
  retrait: 'Retrait du consentement à la transmission',
}

export default function SignerConsentement({ id, type, indexTiers, surTermine, surQuitter }) {
  const [client, setClient] = useState(null)
  const [reglages, setReglages] = useState(null)
  const [signature, setSignature] = useState(null)
  const [tiers, setTiers] = useState({ nom: '', coordonnees: '', mode: 'Courriel', contact: '', personne: '' })
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  useEffect(() => {
    historiqueClient(id).then((v) => setClient(v.at(-1).contenu))
    lireReglages().then(setReglages)
  }, [id])

  if (!client || !reglages) return <p className="info centre">Chargement…</p>
  if (type === 'loi25' && !coordonneesCompletes(reglages))
    return (
      <div className="page"><main className="contenu">
        <p className="message">Entre d'abord tes coordonnées professionnelles dans ⚙️ Réglages (elles font partie du texte).</p>
        <button className="gros-bouton secondaire" onClick={surQuitter}>← Retour</button>
      </main></div>
    )

  const texte = type === 'loi25' ? texteLoi25(reglages) : type === 'soin' ? texteSoin() : texteTiers()
  const majTiers = (champs) => setTiers({ ...tiers, ...champs })

  async function enregistrer() {
    if (!signature) return setErreur('Il manque la signature.')
    if (type === 'tiers' && !tiers.nom.trim()) return setErreur('Indique le nom de la tierce partie.')
    setOccupe(true)
    try {
      // eslint-disable-next-line no-unused-vars
      const { id: _id, version, enregistreLe, ...contenu } = client
      const consentements = { ...(contenu.consentements || {}) }
      let raison
      if (type === 'loi25' || type === 'soin') {
        consentements[type] = consentementSigne(texte, signature)
        raison = `Consentement ${type === 'loi25' ? 'Loi 25' : 'au soin'} signé`
      } else if (type === 'tiers') {
        consentements.tiers = [...(consentements.tiers || []), { ...tiers, ...consentementSigne(texte, signature), retrait: null }]
        raison = `Consentement de transmission à ${tiers.nom} signé`
      } else {
        consentements.tiers = consentements.tiers.map((t, i) => (i === indexTiers ? { ...t, retrait: { signature, date: new Date().toISOString() } } : t))
        raison = `Retrait du consentement de transmission à ${consentements.tiers[indexTiers].nom}`
      }
      await mettreAJourClient(id, { ...contenu, consentements }, raison)
      surTermine()
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
      setOccupe(false)
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">{client.prenom} {client.nom}</span>
      </header>
      <main className="contenu pile-cartes">
        {type === 'retrait' ? (
          <section className="carte">
            <h2>{TITRES.retrait}</h2>
            <p>Par la présente, je retire mon consentement à la transmission d'informations sur ma condition à <strong>{client.consentements.tiers[indexTiers].nom}</strong>.</p>
            <p className="info">Signature du client :</p>
            <Signature valeur={null} surChangement={setSignature} />
          </section>
        ) : (
          <BlocConsentement titre={TITRES[type]} texte={texte} surSignature={setSignature}>
            {type === 'tiers' && (
              <div className="pile-champs">
                <label className="champ">Nom de la tierce partie (assureur, employeur…)<input value={tiers.nom} onChange={(e) => majTiers({ nom: e.target.value })} /></label>
                <label className="champ">Coordonnées<input value={tiers.coordonnees} onChange={(e) => majTiers({ coordonnees: e.target.value })} /></label>
                <div className="champ">
                  Mode de communication
                  <div className="choix">
                    {['Téléphone', 'Courriel'].map((m) => <button key={m} className={tiers.mode === m ? 'choisi' : ''} onClick={() => majTiers({ mode: m })}>{m}</button>)}
                  </div>
                </div>
                <label className="champ">{tiers.mode === 'Courriel' ? 'Courriel' : 'Numéro de téléphone'}<input value={tiers.contact} onChange={(e) => majTiers({ contact: e.target.value })} /></label>
                <label className="champ">Personne-ressource<input value={tiers.personne} onChange={(e) => majTiers({ personne: e.target.value })} /></label>
              </div>
            )}
          </BlocConsentement>
        )}
        <p className="message" role="alert">{erreur}</p>
        <button className="gros-bouton principal" disabled={occupe} onClick={enregistrer}>{occupe ? 'Enregistrement…' : '✅ Enregistrer'}</button>
      </main>
    </div>
  )
}
