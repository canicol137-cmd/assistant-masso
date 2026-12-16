// ⚙️ Réglages : finances (synchronisées) + délai de verrouillage (propre à l'appareil).
import { useEffect, useState } from 'react'
import { CHOIX_VERROUILLAGE, choisirDelaiVerrouillage, delaiVerrouillageMinutes } from '../parametres.js'
import { demarrerSession } from '../securite/session.js'
import { enregistrerReglages, lireReglages } from '../donnees/reglages.js'
import { aujourdhui, enCents, versChamp } from '../outils/argent.js'
import { courrielSynchro } from '../synchro/compte.js'
import { formaterCout, resumeMois } from '../donnees/usageIA.js'
import { creerSauvegarde, derniereSauvegarde, restaurerSauvegarde } from '../donnees/sauvegarde.js'
import { ANNEES_CONSERVATION, dossiersEchus, finsDeConservation, prochaineEcheance } from '../donnees/conservation.js'
import { listerClients } from '../donnees/clients.js'
import { toutesLesSeances } from '../donnees/seances.js'

export default function Reglages({ surRetour, surChangerPhrase, surRegistres, surDocuments }) {
  const [delai, setDelai] = useState(delaiVerrouillageMinutes())
  const [tarif, setTarif] = useState('')
  const [pctFrais, setPctFrais] = useState('')
  const [pctImpot, setPctImpot] = useState('')
  const [pctReserve, setPctReserve] = useState('')
  const [message, setMessage] = useState('')
  const [coord, setCoord] = useState(null) // coordonnées professionnelles
  const [messageCoord, setMessageCoord] = useState('')
  const [ia, setIa] = useState(null) // coût de l'IA ce mois-ci
  const [infosLieux, setInfosLieux] = useState([]) // texte ajouté au courriel selon le lieu
  const [messageLieux, setMessageLieux] = useState('')
  const [messageSauvegarde, setMessageSauvegarde] = useState('')
  const [fins, setFins] = useState(null) // fin de conservation de chaque dossier
  const [occupeSauvegarde, setOccupeSauvegarde] = useState(false)

  useEffect(() => {
    resumeMois().then(setIa)
    Promise.all([listerClients(), toutesLesSeances()]).then(([c, s]) => setFins(finsDeConservation(c, s)))
    lireReglages().then((r) => {
      setTarif(versChamp(r.tarifCents))
      setPctFrais(String(r.pctFraisClinique))
      setPctImpot(r.pctImpot == null ? '' : String(r.pctImpot))
      setPctReserve(String(r.pctReserveEntreprise))
      setInfosLieux(r.infosLieux || [])
      setCoord({ nomTherapeute: r.nomTherapeute, numeroMembre: r.numeroMembre, nomClinique: r.nomClinique, courrielPro: r.courrielPro, telephonePro: r.telephonePro })
    })
  }, [])

  async function enregistrerCoord() {
    const propre = Object.fromEntries(Object.entries(coord).map(([k, v]) => [k, (v || '').trim()]))
    await enregistrerReglages(propre)
    setMessageCoord('✅ Enregistré (et synchronisé avec ton autre appareil).')
  }
  const champCoord = (cle, libelle, type = 'text') => (
    <label className="champ">
      {libelle}
      <input type={type} value={coord?.[cle] ?? ''} onChange={(e) => setCoord({ ...coord, [cle]: e.target.value })} />
    </label>
  )

  async function enregistrerLieux() {
    await enregistrerReglages({ infosLieux: infosLieux.filter((i) => i.lieu.trim()).map((i) => ({ lieu: i.lieu.trim(), texte: i.texte })) })
    setMessageLieux('✅ Enregistré.')
  }
  const majLieu = (n, champs) => setInfosLieux(infosLieux.map((i, j) => (j === n ? { ...i, ...champs } : i)))

  async function sauvegarder() {
    setOccupeSauvegarde(true)
    try {
      const r = await creerSauvegarde()
      setMessageSauvegarde(`✅ ${r.nom} téléchargé (${r.nbVersions} écritures, ${r.nbPhotos} photos, ${Math.round(r.taille / 1024)} Ko). Range-le dans un endroit sûr (ex. Google Drive).`)
    } catch (e) {
      setMessageSauvegarde(e.message)
    }
    setOccupeSauvegarde(false)
  }
  async function restaurer(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setOccupeSauvegarde(true)
    try {
      const r = await restaurerSauvegarde(f)
      setMessageSauvegarde(`✅ Restauration terminée : ${r.ajoutees} écriture${r.ajoutees > 1 ? 's' : ''} manquante${r.ajoutees > 1 ? 's' : ''} ajoutée${r.ajoutees > 1 ? 's' : ''} (sauvegarde du ${r.creeLe.slice(0, 10)}). Rien n'a été effacé.`)
    } catch (err) {
      setMessageSauvegarde(err.message)
    }
    setOccupeSauvegarde(false)
    e.target.value = ''
  }

  async function choisir(minutes) {
    choisirDelaiVerrouillage(minutes)
    setDelai(minutes)
    await demarrerSession() // applique le nouveau délai tout de suite
  }

  async function enregistrerFinances() {
    const tarifCents = enCents(tarif)
    const frais = Number(pctFrais.replace(',', '.'))
    const impot = pctImpot === '' ? null : Number(pctImpot.replace(',', '.'))
    const reserve = Number(pctReserve.replace(',', '.'))
    if (!tarifCents) return setMessage('Vérifie le tarif.')
    if (!(frais >= 0 && frais <= 100)) return setMessage('Le % de la clinique doit être entre 0 et 100.')
    if (impot !== null && !(impot >= 0 && impot <= 100)) return setMessage("Le % pour l'impôt doit être entre 0 et 100.")
    if (!(pctReserve.trim() !== '' && reserve >= 0 && reserve <= 100)) return setMessage("Le % de réserve d'entreprise doit être entre 0 et 100.")
    await enregistrerReglages({ tarifCents, pctFraisClinique: frais, pctImpot: impot, pctReserveEntreprise: reserve })
    setMessage('✅ Enregistré (et synchronisé avec ton autre appareil).')
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Réglages</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>Coordonnées professionnelles</h2>
          <p className="info">Utilisées dans les consentements et le PDF Medexa.</p>
          {champCoord('nomTherapeute', 'Ton nom complet')}
          {champCoord('numeroMembre', 'Numéro de membre RMPQ')}
          {champCoord('nomClinique', 'Nom de la clinique')}
          {champCoord('courrielPro', 'Courriel professionnel', 'email')}
          {champCoord('telephonePro', 'Téléphone professionnel', 'tel')}
          <button className="gros-bouton principal" onClick={enregistrerCoord}>Enregistrer</button>
          {messageCoord && <p className="info">{messageCoord}</p>}
        </section>

        <section className="carte">
          <h2>📍 Infos par lieu de rendez-vous</h2>
          <p className="info">Ce texte s'ajoute automatiquement au courriel du questionnaire quand tu choisis ce lieu (accès, stationnement, réservation en ligne…). Écris {'{therapeute}'} pour ton nom comme dans Medexa.</p>
          {infosLieux.map((i, n) => (
            <div key={n} className="bloc-categorie">
              <label className="champ">Lieu<input value={i.lieu} onChange={(e) => majLieu(n, { lieu: e.target.value })} /></label>
              <label className="champ">Texte ajouté au courriel<textarea rows={8} value={i.texte} onChange={(e) => majLieu(n, { texte: e.target.value })} /></label>
              <button className="lien" onClick={() => setInfosLieux(infosLieux.filter((_, j) => j !== n))}>Retirer ce lieu</button>
            </div>
          ))}
          <button className="gros-bouton secondaire" onClick={() => setInfosLieux([...infosLieux, { lieu: '', texte: '' }])}>+ Ajouter un lieu</button>
          <button className="gros-bouton principal" onClick={enregistrerLieux}>Enregistrer</button>
          {messageLieux && <p className="info">{messageLieux}</p>}
        </section>

        <section className="carte">
          <h2>Finances</h2>
          <label className="champ">
            Tarif habituel d'un rendez-vous (taxes incluses)
            <input inputMode="decimal" value={tarif} onChange={(e) => setTarif(e.target.value)} />
          </label>
          <label className="champ">
            % retenu par la clinique (sur le montant avant taxes)
            <input inputMode="decimal" value={pctFrais} onChange={(e) => setPctFrais(e.target.value)} />
          </label>
          <label className="champ">
            % à mettre de côté pour l'impôt, la RRQ et le RQAP
            <input inputMode="decimal" placeholder="%" value={pctImpot} onChange={(e) => setPctImpot(e.target.value)} />
          </label>
          <p className="info">Ce % est une estimation prudente, à valider avec un comptable (il dépend aussi de ton revenu d'entraîneur).</p>
          <label className="champ">
            % gardé en réserve dans le compte d'entreprise
            <input inputMode="decimal" placeholder="%" value={pctReserve} onChange={(e) => setPctReserve(e.target.value)} />
          </label>
          <p className="info">Calculé sur ce qui reste du virement après les taxes et l'impôt. Sert à payer tes dépenses (huiles, formation, marketing…). Le reste est ton salaire.</p>
          <button className="gros-bouton principal" onClick={enregistrerFinances}>Enregistrer</button>
          {message && <p className="info">{message}</p>}
        </section>

        <section className="carte">
          <h2>✨ Intelligence artificielle</h2>
          {ia && (
            <div className="tuiles">
              <div className="tuile"><span className="valeur">{ia.demandes}</span><span className="libelle">demandes ce mois-ci</span></div>
              <div className="tuile"><span className="valeur">{formaterCout(ia.coutCents)}</span><span className="libelle">coût ce mois-ci ($ US)</span></div>
              <div className="tuile"><span className="valeur">{ia.demandes ? formaterCout(ia.coutCents / ia.demandes) : '—'}</span><span className="libelle">par demande</span></div>
            </div>
          )}
          <p className="info">Modèle : Claude Haiku 5.5 (le plus économique). Ta facture officielle est dans console.anthropic.com → Billing.</p>
        </section>

        <section className="carte">
          <h2>Synchronisation</h2>
          {courrielSynchro()
            ? <p className="info">Compte de synchronisation : <strong className="courriel-compte">{courrielSynchro()}</strong><br />Utilise <strong>exactement</strong> ce courriel pour connecter un autre appareil.</p>
            : <p className="info">La synchronisation n'est pas active sur cet appareil.</p>}
          <p className="info">Phrase secrète oubliée ou à remplacer? Fais-le depuis un appareil déjà déverrouillé (ton PC, par exemple).</p>
          <button className="gros-bouton secondaire" onClick={surChangerPhrase}>🔑 Changer ma phrase secrète</button>
        </section>

        <section className="carte">
          <h2>🔐 Loi 25</h2>
          <p className="info">Responsable de la protection des renseignements personnels : <strong>{coord?.nomTherapeute || 'toi'}</strong> (travailleur autonome).</p>
          <button className="gros-bouton secondaire" onClick={surRegistres}>📒 Registres : incidents, plaintes, demandes d'accès</button>
          <button className="gros-bouton secondaire" onClick={surDocuments}>📚 Documents : guide de l'app et EFVP</button>
          <p className="sous-titre-carte">Conservation des dossiers</p>
          <p className="info">{ANNEES_CONSERVATION} ans après le dernier soin (règle de l'AMS; le RMPQ exige au moins 5 ans). L'app ne détruit rien d'elle-même : elle te prévient.</p>
          {fins && (dossiersEchus(fins, aujourdhui()).length
            ? <p className="alerte jaune">{dossiersEchus(fins, aujourdhui()).length} dossier(s) arrivé(s) à échéance : {dossiersEchus(fins, aujourdhui()).map((f) => f.nom).join(', ')}.</p>
            : <p className="info">Aucun dossier à échéance. Prochaine échéance : {prochaineEcheance(fins) ?? '—'}.</p>)}
        </section>

        <section className="carte">
          <h2>💾 Sauvegarde</h2>
          <p className="info">Une copie de TOUTES tes données, encore chiffrées (illisibles sans ta clé). Garde-la hors de l'app, par exemple dans Google Drive. {derniereSauvegarde() ? `Dernière sur cet appareil : ${derniereSauvegarde().slice(0, 10)}.` : "Aucune sauvegarde faite sur cet appareil."}</p>
          <button className="gros-bouton principal" disabled={occupeSauvegarde} onClick={sauvegarder}>⬇️ Télécharger une sauvegarde chiffrée</button>
          <label className="gros-bouton secondaire">
            ⬆️ Restaurer depuis un fichier
            <input type="file" accept="application/json,.json" hidden onChange={restaurer} />
          </label>
          <p className="info">Restaurer ajoute seulement ce qui manque : rien n'est effacé ni remplacé.</p>
          {messageSauvegarde && <p className={messageSauvegarde.startsWith('✅') ? 'info' : 'message'}>{messageSauvegarde}</p>}
        </section>

        <section className="carte">
          <h2>Verrouiller l'app après…</h2>
          <p className="info">… ce temps sans y toucher. Même si tu fermes l'app, tu pourras la rouvrir sans NIP pendant ce délai.</p>
          <div className="liste-choix">
            {CHOIX_VERROUILLAGE.map((c) => (
              <button key={c.minutes} className={'gros-bouton ' + (c.minutes === delai ? 'principal' : 'secondaire')} onClick={() => choisir(c.minutes)}>
                {c.minutes === delai && '✓ '}{c.texte}
              </button>
            ))}
          </div>
          <p className="info">🔒 Le bouton cadenas de l'accueil verrouille toujours tout de suite. Garde aussi un verrouillage sur ton téléphone et ton PC.</p>
        </section>
      </main>
    </div>
  )
}
