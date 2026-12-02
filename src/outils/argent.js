// Outils pour l'argent. On calcule toujours en CENTS (nombres entiers)
// pour éviter les erreurs d'arrondi des ordinateurs (ex. 0,1 + 0,2).
import parametres from '../donnees/parametres_fiscaux_2026.json'

// « 12,34 » ou « 12.34 » ou « 12 » → 1234. Retourne null si ce n'est pas un montant.
export function enCents(texte) {
  if (texte === null || texte === undefined) return null
  const propre = String(texte).replace(/\s|\$/g, '').replace(',', '.')
  if (!/^\d+(\.\d{0,2})?$/.test(propre)) return null
  return Math.round(parseFloat(propre) * 100)
}

// 1234 → « 12,34 $ »
export function enDollars(cents) {
  return new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format((cents || 0) / 100)
}

// 1234 → « 12,34 » (pour remplir un champ)
export const versChamp = (cents) => ((cents || 0) / 100).toFixed(2).replace('.', ',')

// À partir d'un total TAXES INCLUSES, retrouve la TPS et la TVQ.
// Ex. 95,00 $ → avant taxes 82,63 $ + TPS 4,13 $ + TVQ 8,24 $
export function taxesIncluses(totalCents) {
  const { tps, tvq } = parametres.taxes
  const avant = totalCents / (1 + tps + tvq)
  const tpsCents = Math.round(avant * tps)
  const tvqCents = Math.round(avant * tvq)
  return { avantTaxesCents: totalCents - tpsCents - tvqCents, tpsCents, tvqCents }
}

// Date d'aujourd'hui au format AAAA-MM-JJ (heure locale)
export const aujourdhui = () => new Date().toLocaleDateString('en-CA')

// « 2026-12-02 » → « 2 déc. 2026 »
export const dateLisible = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' })
