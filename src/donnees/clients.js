// Les dossiers clients (renseignements de santé : tout est chiffré).
// Comme le reste : on ajoute des versions, on n'efface jamais (RMPQ 9.1, conservation 10 ans).
import { ajouterVersion, dernieresVersions, historique } from './base.js'

const TYPE = 'client'

// Code pseudonyme (ex. « C-7K3P ») : servira à parler à l'IA sans jamais donner le nom.
function nouveauCode() {
  const lettres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sans 0/O ni 1/I (moins de confusion)
  const hasard = crypto.getRandomValues(new Uint8Array(4))
  return 'C-' + [...hasard].map((n) => lettres[n % lettres.length]).join('')
}

export async function ajouterClient(contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { ...contenu, code: nouveauCode(), statut: 'actif', ouvertLe: new Date().toISOString() })
  return id
}

export async function mettreAJourClient(id, contenu, raison) {
  await ajouterVersion(TYPE, id, { ...contenu, raisonCorrection: raison || null })
}

export async function listerClients() {
  const liste = await dernieresVersions(TYPE)
  return liste.sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))
}

export const historiqueClient = (id) => historique(id)
