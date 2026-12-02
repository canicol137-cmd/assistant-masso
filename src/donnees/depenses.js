// Les dépenses : ajouter, corriger, annuler (jamais effacer), lister.
import { ajouterVersion, dernieresVersions, historique } from './base.js'
import { ligneFinale } from './categories.js'

const TYPE = 'depense'

// Crée une nouvelle dépense. Retourne son identifiant.
export async function ajouterDepense(contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { ...contenu, statut: 'active', ligneTP80: ligneFinale(contenu) })
  return id
}

// Corrige une dépense : ajoute une version, l'ancienne reste dans l'historique
export async function corrigerDepense(id, contenu, raison) {
  await ajouterVersion(TYPE, id, { ...contenu, ligneTP80: ligneFinale(contenu), raisonCorrection: raison || null })
}

// Annule ou rétablit (c'est aussi une nouvelle version, comme un trait sur une erreur au papier)
export async function changerStatut(id, contenuActuel, statut, raison) {
  // On retire les infos techniques de la liste (id, n° de version, moment) avant de réenregistrer
  // eslint-disable-next-line no-unused-vars
  const { id: _id, version, enregistreLe, ...contenu } = contenuActuel
  await ajouterVersion(TYPE, id, { ...contenu, statut, raisonCorrection: raison || null })
}

// Toutes les dépenses (version actuelle), de la plus récente à la plus ancienne
export async function listerDepenses() {
  const liste = await dernieresVersions(TYPE)
  return liste.sort((a, b) => b.date.localeCompare(a.date) || b.enregistreLe.localeCompare(a.enregistreLe))
}

export const historiqueDepense = (id) => historique(id)

// Suggestion de catégorie : même fournisseur qu'avant, sinon la plus utilisée
export function suggererCategorie(depenses, fournisseur) {
  const nom = (fournisseur || '').trim().toLowerCase()
  if (nom) {
    const meme = depenses.find((d) => (d.fournisseur || '').trim().toLowerCase() === nom)
    if (meme) return meme.categorieId
  }
  const compte = {}
  for (const d of depenses) compte[d.categorieId] = (compte[d.categorieId] || 0) + 1
  return Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] || 'fournitures'
}
