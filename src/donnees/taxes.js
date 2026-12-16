// TPS/TVQ trimestrielles — MÉTHODE RÉGULIÈRE (taxes perçues − CTI/RTI).
// ⚠️ La méthode (régulière ou rapide) est à confirmer dans ton dossier Revenu Québec (REFERENCES 1.3 et 6).
// Les déclarations produites sont gardées comme écritures chiffrées (jamais effacées).
import { ajouterVersion, dernieresVersions } from './base.js'

const TYPE = 'declarationTaxes'
export const METHODE = 'régulière'

const MOIS_COURTS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const iso = (a, m, j) => `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`
const finDuMois = (a, m) => new Date(a, m, 0).getDate() // m de 1 à 12

// Trimestre civil : { id: '2026-T3', debut, fin, nom, echeance }
// Échéance : un mois après la fin du trimestre (à confirmer dans ton dossier en ligne).
export function trimestre(annee, numero) {
  const m1 = (numero - 1) * 3 + 1
  const m3 = m1 + 2
  const debut = iso(annee, m1, 1)
  const fin = iso(annee, m3, finDuMois(annee, m3))
  const [aE, mE] = m3 === 12 ? [annee + 1, 1] : [annee, m3 + 1]
  return {
    id: `${annee}-T${numero}`, annee, numero, debut, fin,
    nom: `${MOIS_COURTS[m1 - 1]} à ${MOIS_COURTS[m3 - 1]} ${annee}`,
    echeance: iso(aE, mE, finDuMois(aE, mE)),
  }
}

export function trimestreDe(dateIso) {
  const [a, m] = dateIso.split('-').map(Number)
  return trimestre(a, Math.ceil(m / 3))
}

export function trimestrePrecedent(t) {
  return t.numero === 1 ? trimestre(t.annee - 1, 4) : trimestre(t.annee, t.numero - 1)
}

// Les trimestres terminés depuis ta 1re déclaration (juillet 2026), du plus récent au plus ancien
export function trimestresTermines(aujourdhuiIso, premier = trimestre(2026, 3)) {
  const liste = []
  let t = trimestrePrecedent(trimestreDe(aujourdhuiIso))
  while (t.debut >= premier.debut) {
    liste.push(t)
    t = trimestrePrecedent(t)
  }
  return liste
}

const dans = (t) => (d) => d >= t.debut && d <= t.fin

// Les chiffres du trimestre. rapportClinique (facultatif) = { fraisCents, tpsCents, tvqCents } du rapport de la clinique :
// s'il est entré, il remplace le calcul de l'app pour les taxes payées sur la location.
export function calculerTrimestre(t, revenus, depenses, rapportClinique = null) {
  const rev = revenus.filter((r) => r.statut === 'actif' && dans(t)(r.date))
  const dep = depenses.filter((d) => d.statut === 'active' && dans(t)(d.date))
  const somme = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0)

  const ventesCents = somme(rev, (r) => r.avantTaxesCents) // ventes avant taxes
  const tpsPercueCents = somme(rev, (r) => r.tpsCents)
  const tvqPercueCents = somme(rev, (r) => r.tvqCents)

  // Taxes payées sur la location de la clinique : calcul de l'app, ou rapport de la clinique
  const cliniqueApp = { fraisCents: somme(rev, (r) => r.fraisCents), tpsCents: somme(rev, (r) => r.tpsFraisCents), tvqCents: somme(rev, (r) => r.tvqFraisCents) }
  const clinique = rapportClinique ?? cliniqueApp

  const ctiDepensesCents = somme(dep, (d) => d.tpsCents)
  const rtiDepensesCents = somme(dep, (d) => d.tvqCents)
  const ctiCents = clinique.tpsCents + ctiDepensesCents
  const rtiCents = clinique.tvqCents + rtiDepensesCents

  return {
    trimestre: t, methode: METHODE,
    nbRevenus: rev.length, nbClients: somme(rev, (r) => r.nbClients), nbDepenses: dep.length,
    recusManquants: dep.filter((d) => d.recuManquant).length,
    ventesCents, tpsPercueCents, tvqPercueCents,
    cliniqueApp, clinique, sourceClinique: rapportClinique ? 'rapport de la clinique' : "calcul de l'app",
    ctiDepensesCents, rtiDepensesCents, ctiCents, rtiCents,
    tpsNetteCents: tpsPercueCents - ctiCents,
    tvqNetteCents: tvqPercueCents - rtiCents,
    totalCents: tpsPercueCents - ctiCents + tvqPercueCents - rtiCents,
    // Ce que l'app t'a fait mettre de côté pour les taxes (pour comparer)
    misDeCoteTaxesCents: somme(rev, (r) => r.miseDeCote?.taxesCents),
  }
}

export async function listerDeclarations() {
  return dernieresVersions(TYPE)
}

export async function marquerProduite(t, chiffres, rapportClinique) {
  await ajouterVersion(TYPE, t.id, {
    trimestre: t.id, nom: t.nom, produiteLe: new Date().toISOString(), rapportClinique,
    montants: {
      ventesCents: chiffres.ventesCents, tpsPercueCents: chiffres.tpsPercueCents, ctiCents: chiffres.ctiCents, tpsNetteCents: chiffres.tpsNetteCents,
      tvqPercueCents: chiffres.tvqPercueCents, rtiCents: chiffres.rtiCents, tvqNetteCents: chiffres.tvqNetteCents, totalCents: chiffres.totalCents,
    },
    methode: METHODE,
  })
}

// Déclaration produite AVANT l'app (ou ailleurs) : notée sans montants
export async function marquerDejaProduite(t) {
  await ajouterVersion(TYPE, t.id, { trimestre: t.id, nom: t.nom, produiteLe: new Date().toISOString(), avantLApp: true, montants: null, methode: METHODE })
}

// Prochaine déclaration à faire (la plus ancienne non produite), ou null
export async function declarationAFaire(aujourdhuiIso) {
  const faites = new Set((await listerDeclarations()).map((d) => d.trimestre))
  return trimestresTermines(aujourdhuiIso).filter((t) => !faites.has(t.id)).at(-1) ?? null
}
