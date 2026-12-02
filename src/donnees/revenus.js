// Les revenus : ajouter, corriger, annuler (jamais effacer), lister.
import { ajouterVersion, dernieresVersions, historique } from './base.js'

const TYPE = 'revenu'
const LIGNE_TP80 = 110 // Honoraires professionnels (100 % des honoraires, taxes incluses)

export async function ajouterRevenu(contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { ...contenu, statut: 'actif', ligneTP80: LIGNE_TP80 })
  return id
}

export async function corrigerRevenu(id, contenu, raison) {
  await ajouterVersion(TYPE, id, { ...contenu, ligneTP80: LIGNE_TP80, raisonCorrection: raison || null })
}

// Changement simple (annuler, rétablir, « mise de côté faite ») = nouvelle version
export async function modifierRevenu(id, contenuActuel, changements, raison) {
  // eslint-disable-next-line no-unused-vars
  const { id: _id, version, enregistreLe, ...contenu } = contenuActuel
  await ajouterVersion(TYPE, id, { ...contenu, ...changements, raisonCorrection: raison || null })
}

export async function listerRevenus() {
  const liste = await dernieresVersions(TYPE)
  return liste.sort((a, b) => b.date.localeCompare(a.date) || b.enregistreLe.localeCompare(a.enregistreLe))
}

export const historiqueRevenu = (id) => historique(id)
