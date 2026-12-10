// « Mes rencontres » : les résumés Wispr Flow (Revenu Québec, clinique, comptable, formation…)
// gardés pour toujours ici, puisque Wispr les efface après 30 jours.
// Comme le reste : chiffré, synchronisé, versions ajoutées (on n'efface jamais).
import { ajouterVersion, dernieresVersions, historique } from './base.js'
import { listerClients } from './clients.js'

const TYPE = 'rencontre'
export const CATEGORIES_RENCONTRE = ['Finances', 'Clinique', 'Formation', 'Autre']
export const JOURS_RAPPEL = 21 // rappel après 3 semaines sans importation

export async function ajouterRencontre({ titre, date, categorie, texte }) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { titre: titre.trim(), date, categorie, texte, importeLe: new Date().toISOString() })
  return id
}

export async function modifierRencontre(id, contenu) {
  await ajouterVersion(TYPE, id, { ...contenu, modifieLe: new Date().toISOString() })
}

export async function listerRencontres() {
  const liste = await dernieresVersions(TYPE)
  return liste.sort((a, b) => b.date.localeCompare(a.date) || b.importeLe.localeCompare(a.importeLe))
}

export const historiqueRencontre = (id) => historique(id)

// Date de la dernière importation (ou null s'il n'y en a jamais eu)
export async function derniereImportation() {
  const liste = await dernieresVersions(TYPE)
  return liste.map((r) => r.importeLe).sort().at(-1) ?? null
}

// Sans accents ni majuscules, pour comparer
const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Ces notes ne doivent PAS contenir de renseignements de clients.
// Cherche le nom de famille (ou prénom + nom) de tes clients dans le texte.
export async function clientsMentionnes(texte) {
  const t = ' ' + simple(texte).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' '
  const trouves = []
  for (const c of await listerClients()) {
    const nom = simple(c.nom).trim()
    const complet = simple(`${c.prenom} ${c.nom}`).trim()
    if ((nom.length >= 3 && t.includes(` ${nom} `)) || (complet.includes(' ') && t.includes(` ${complet} `)))
      trouves.push(`${c.prenom} ${c.nom}`.trim())
  }
  return [...new Set(trouves)]
}
