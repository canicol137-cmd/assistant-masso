// 🚗 Registre de kilométrage (REFERENCES 1.1 et 1.4) : date, départ, destination, km, raison d'affaires.
// • Domicile ↔ lieu de travail habituel (clinique) : PAS déductible (trajet personnel).
// • Entre lieux d'affaires (clinique → Thetford, formation, achats…) : déductible.
// • Relevés d'odomètre (début et fin d'année) → % d'usage d'affaires du véhicule (TP-80, partie 6).
// Écritures chiffrées, jamais effacées (une correction = nouvelle version; annuler = statut).
import { ajouterVersion, dernieresVersions } from './base.js'

const TYPE = 'deplacement'
const TYPE_ODO = 'odometre'
export const DOMICILE = 'Domicile'

const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Domicile ↔ lieu de travail habituel = trajet personnel
export function estDomicileTravail(depart, destination, lieuHabituel) {
  const d = simple(depart), a = simple(destination), h = simple(lieuHabituel), dom = simple(DOMICILE)
  const autre = d === dom ? a : a === dom ? d : null
  if (!autre || !h) return false
  return autre.includes(h) || h.includes(autre)
}

export async function ajouterDeplacement(contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { ...contenu, statut: 'actif' })
  return id
}

export async function modifierDeplacement(actuel, changements) {
  // eslint-disable-next-line no-unused-vars
  const { id, version, enregistreLe, ...contenu } = actuel
  await ajouterVersion(TYPE, id, { ...contenu, ...changements })
}

export async function listerDeplacements() {
  const l = await dernieresVersions(TYPE)
  return l.sort((a, b) => b.date.localeCompare(a.date) || b.enregistreLe.localeCompare(a.enregistreLe))
}

// Km habituels pour un trajet déjà fait (aller dans un sens ou l'autre)
export function kmHabituels(deplacements, depart, destination) {
  const d = simple(depart), a = simple(destination)
  const pareil = deplacements.find((x) => x.statut === 'actif' &&
    ((simple(x.depart) === d && simple(x.destination) === a) || (simple(x.depart) === a && simple(x.destination) === d)))
  return pareil?.km ?? null
}

// Relevés d'odomètre : { annee, debutKm, finKm } (un par année, id fixe par année)
export async function enregistrerOdometre(annee, debutKm, finKm) {
  await ajouterVersion(TYPE_ODO, `odometre-${annee}`, { annee, debutKm, finKm })
}
export async function lireOdometres() {
  return dernieresVersions(TYPE_ODO)
}

// Résumé d'une année : km d'affaires, km personnels notés, km totaux (odomètre), % d'affaires
export function resumeAnnee(annee, deplacements, odometres) {
  const l = deplacements.filter((x) => x.statut === 'actif' && x.date.startsWith(String(annee)))
  const kmAffaires = l.filter((x) => x.affaires).reduce((s, x) => s + (Number(x.km) || 0), 0)
  const kmPersonnels = l.filter((x) => !x.affaires).reduce((s, x) => s + (Number(x.km) || 0), 0)
  const o = odometres.find((x) => x.annee === annee)
  const kmTotaux = o && o.finKm > o.debutKm ? o.finKm - o.debutKm : null
  return {
    annee, nbTrajets: l.length, kmAffaires, kmPersonnels, odometre: o ?? null, kmTotaux,
    pctAffaires: kmTotaux ? Math.round((kmAffaires / kmTotaux) * 1000) / 10 : null,
  }
}
