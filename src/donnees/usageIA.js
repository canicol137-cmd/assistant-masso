// Suivi du coût de l'IA : chaque demande est notée (tâche, jetons, coût) — chiffré et synchronisé,
// pour voir le total du mois sur tous tes appareils. (Ta facture officielle reste dans console.anthropic.com.)
import { ajouterVersion, dernieresVersions } from './base.js'

const TYPE = 'usageIA'

export async function noterUsage({ tache, coutCents, usage, modele }) {
  await ajouterVersion(TYPE, crypto.randomUUID(), {
    date: new Date().toISOString(),
    tache,
    modele,
    coutCents,
    entree: usage?.input_tokens ?? 0,
    sortie: usage?.output_tokens ?? 0,
  })
}

// Total d'un mois (par défaut : le mois en cours)
export async function resumeMois(mois = new Date().toISOString().slice(0, 7)) {
  const tout = (await dernieresVersions(TYPE)).filter((u) => u.date.startsWith(mois))
  return {
    demandes: tout.length,
    coutCents: tout.reduce((s, u) => s + (u.coutCents || 0), 0),
    parTache: tout.reduce((acc, u) => ({ ...acc, [u.tache]: (acc[u.tache] || 0) + 1 }), {}),
  }
}

// « 0,08 ¢ » ou « moins de 0,01 ¢ » ou « 1,25 $ »
export function formaterCout(cents) {
  if (!cents) return '0 ¢'
  if (cents < 0.01) return 'moins de 0,01 ¢'
  if (cents < 100) return `${cents.toFixed(2).replace('.', ',')} ¢`
  return `${(cents / 100).toFixed(2).replace('.', ',')} $`
}

// Coût ESTIMÉ d'une demande, AVANT de toucher le bouton :
// la moyenne de tes 10 dernières demandes du même type; sinon une estimation selon la taille habituelle.
const TAILLE_HABITUELLE = { // jetons envoyés / reçus
  brief: [4000, 700], medexa: [4500, 1500], cases: [5000, 1200], conseils: [3500, 400], note: [4500, 1200], plan: [4500, 900], renseigner: [3200, 700],
}
export async function estimerCout(tache, prix) {
  const passees = (await dernieresVersions(TYPE)).filter((u) => u.tache === tache && u.coutCents > 0)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  if (passees.length) return { cents: passees.reduce((s, u) => s + u.coutCents, 0) / passees.length, nombre: passees.length }
  const [entree, sortie] = TAILLE_HABITUELLE[tache] ?? [4000, 1000]
  return { cents: ((entree * prix.entree + sortie * prix.sortie) / 1e6) * 100, nombre: 0 }
}
