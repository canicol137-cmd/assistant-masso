// 🚗 Kilométrage : noter un trajet en 20 secondes, voir le total de l'année et le % d'affaires.
import { useEffect, useState } from 'react'
import { DOMICILE, ajouterDeplacement, enregistrerOdometre, estDomicileTravail, kmHabituels, listerDeplacements, lireOdometres, modifierDeplacement, resumeAnnee } from '../donnees/deplacements.js'
import { lireReglages } from '../donnees/reglages.js'
import { aujourdhui, dateLisible } from '../outils/argent.js'

const RAISONS = ['Clinique → autre lieu de travail', 'Formation', 'Achat de fournitures', 'Rencontre (comptable, banque, clinique)', 'Soin à domicile ou ailleurs']
const nombre = (t) => Number(String(t).replace(',', '.').replace(/\s/g, ''))
const km = (n) => `${Number(n).toLocaleString('fr-CA')} km`

export default function MesDeplacements({ surRetour }) {
  const [liste, setListe] = useState(null)
  const [odometres, setOdometres] = useState([])
  const [reglages, setReglages] = useState(null)
  const [f, setF] = useState({ date: aujourdhui(), depart: DOMICILE, destination: '', km: '', allerRetour: false, raison: '' })
  const [message, setMessage] = useState('')
  const annee = Number(aujourdhui().slice(0, 4))
  const [odo, setOdo] = useState({ debut: '', fin: '' })

  async function recharger() {
    const [l, o] = await Promise.all([listerDeplacements(), lireOdometres()])
    setListe(l)
    setOdometres(o)
    const cette = o.find((x) => x.annee === annee)
    setOdo({ debut: cette?.debutKm ?? '', fin: cette?.finKm ?? '' })
  }
  useEffect(() => {
    recharger()
    lireReglages().then(setReglages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lieuHabituel = reglages?.nomClinique || ''
  const lieux = [...new Set([DOMICILE, lieuHabituel, ...(reglages?.lieuxRdv || []), ...(liste || []).flatMap((x) => [x.depart, x.destination])].filter(Boolean))]
  const personnel = estDomicileTravail(f.depart, f.destination, lieuHabituel)

  // Km repris du même trajet fait avant
  function changerLieu(champs) {
    const n = { ...f, ...champs }
    const habituel = liste ? kmHabituels(liste, n.depart, n.destination) : null
    if (habituel && !f.km) n.km = String(habituel)
    setF(n)
  }

  async function ajouter() {
    setMessage('')
    const k = nombre(f.km)
    if (!f.depart.trim() || !f.destination.trim()) return setMessage('Indique le départ et la destination.')
    if (!(k > 0)) return setMessage('Indique les km (ex. 23).')
    if (!personnel && !f.raison.trim()) return setMessage("Indique la raison d'affaires (obligatoire pour Revenu Québec).")
    await ajouterDeplacement({
      date: f.date, depart: f.depart.trim(), destination: f.destination.trim(),
      km: f.allerRetour ? k * 2 : k, allerRetour: f.allerRetour,
      raison: personnel ? 'Domicile ↔ lieu de travail habituel' : f.raison.trim(), affaires: !personnel,
    })
    setF({ ...f, destination: '', km: '', allerRetour: false, raison: '' })
    setMessage('✅ Trajet noté.')
    recharger()
  }

  async function sauverOdometre() {
    await enregistrerOdometre(annee, odo.debut === '' ? null : nombre(odo.debut), odo.fin === '' ? null : nombre(odo.fin))
    recharger()
  }

  const r = liste ? resumeAnnee(annee, liste, odometres) : null

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Kilométrage</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>🚗 Noter un trajet</h2>
          <label className="champ">Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <datalist id="lieux-km">{lieux.map((l) => <option key={l} value={l} />)}</datalist>
          <label className="champ">Départ<input list="lieux-km" value={f.depart} onChange={(e) => changerLieu({ depart: e.target.value })} /></label>
          <label className="champ">Destination<input list="lieux-km" value={f.destination} placeholder="ex. Thetford Mines" onChange={(e) => changerLieu({ destination: e.target.value })} /></label>
          <div className="navigation">
            <label className="champ">Km (aller)<input inputMode="decimal" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} /></label>
            <label className="case"><input type="checkbox" checked={f.allerRetour} onChange={(e) => setF({ ...f, allerRetour: e.target.checked })} /> Aller-retour (× 2)</label>
          </div>
          {personnel ? (
            <p className="alerte jaune">🏠 Domicile ↔ {lieuHabituel} : trajet <strong>personnel</strong>, pas déductible. Il sera noté comme tel (utile pour le total).</p>
          ) : (
            <>
              <label className="champ">Raison d'affaires
                <input list="raisons-km" value={f.raison} placeholder="ex. Formation" onChange={(e) => setF({ ...f, raison: e.target.value })} />
              </label>
              <datalist id="raisons-km">{RAISONS.map((x) => <option key={x} value={x} />)}</datalist>
            </>
          )}
          {message && <p className={message.startsWith('✅') ? 'info' : 'message'}>{message}</p>}
          <button className="gros-bouton principal" onClick={ajouter}>+ Noter ce trajet</button>
        </section>

        {r && (
          <section className="carte">
            <h2>{annee} en bref</h2>
            <dl className="resume">
              <dt>Km d'affaires</dt><dd><strong>{km(r.kmAffaires)}</strong></dd>
              <dt>Km personnels notés</dt><dd>{km(r.kmPersonnels)}</dd>
              <dt>Km totaux (odomètre)</dt><dd>{r.kmTotaux ? km(r.kmTotaux) : '—'}</dd>
              <dt>% d'usage d'affaires</dt><dd><strong>{r.pctAffaires != null ? `${String(r.pctAffaires).replace('.', ',')} %` : 'entre ton odomètre'}</strong></dd>
            </dl>
            <p className="sous-titre-carte">Odomètre du véhicule</p>
            <div className="navigation">
              <label className="champ">1er janvier<input inputMode="numeric" value={odo.debut} onChange={(e) => setOdo({ ...odo, debut: e.target.value })} /></label>
              <label className="champ">31 décembre<input inputMode="numeric" value={odo.fin} onChange={(e) => setOdo({ ...odo, fin: e.target.value })} /></label>
            </div>
            <button className="gros-bouton secondaire" onClick={sauverOdometre}>Enregistrer l'odomètre</button>
            <p className="info">Le % d'affaires sert à déduire la bonne part de tes frais de véhicule (essence, entretien, assurance) au rapport annuel. Après une première année complète, tu pourras tenir un registre simplifié (3 mois consécutifs par année).</p>
          </section>
        )}

        {liste?.length > 0 && (
          <section className="carte">
            <h2>Trajets</h2>
            <ul className="liste-simple">
              {liste.slice(0, 60).map((x) => (
                <li key={x.id} className={x.statut !== 'actif' ? 'annulee' : ''}>
                  <strong>{dateLisible(x.date)}</strong> · {x.depart} → {x.destination} · {km(x.km)}{x.allerRetour ? ' (aller-retour)' : ''}
                  <br /><small>{x.affaires ? x.raison : '🏠 personnel'}{x.statut !== 'actif' ? ' · annulé' : ''}</small>
                  {' '}
                  <button className="lien" onClick={async () => { await modifierDeplacement(x, { statut: x.statut === 'actif' ? 'annule' : 'actif' }); recharger() }}>
                    {x.statut === 'actif' ? 'Annuler' : 'Rétablir'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
