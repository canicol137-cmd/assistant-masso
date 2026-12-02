// Calculs des revenus. Tout est en CENTS.
// Les taux de taxes viennent du fichier de paramètres daté (jamais codés ici).
import parametres from '../donnees/parametres_fiscaux_2026.json'
import { taxesIncluses } from './argent.js'

const { tps: TAUX_TPS, tvq: TAUX_TVQ } = parametres.taxes

// Revenu de la CLINIQUE à partir des rendez-vous.
// lignes = [{ tarifCents: 9500, nombre: 3 }, …]  (tarifs taxes incluses)
// Exemple pour 1 rendez-vous à 95 $ :
//   honoraires 95,00 = 82,63 avant taxes + TPS 4,13 + TVQ 8,24
//   frais de location 30 % de 82,63 = 24,79 + TPS 1,24 + TVQ 2,47 = 28,50
//   virement attendu = 95,00 − 28,50 = 66,50
export function calculerRevenuClinique(lignes, pctFrais) {
  const nbClients = lignes.reduce((s, l) => s + l.nombre, 0)
  const honorairesCents = lignes.reduce((s, l) => s + l.tarifCents * l.nombre, 0)
  const { avantTaxesCents, tpsCents, tvqCents } = taxesIncluses(honorairesCents)
  const fraisCents = Math.round((avantTaxesCents * pctFrais) / 100)
  const tpsFraisCents = Math.round(fraisCents * TAUX_TPS)
  const tvqFraisCents = Math.round(fraisCents * TAUX_TVQ)
  const netAttenduCents = honorairesCents - fraisCents - tpsFraisCents - tvqFraisCents
  return { nbClients, honorairesCents, avantTaxesCents, tpsCents, tvqCents, fraisCents, tpsFraisCents, tvqFraisCents, netAttenduCents }
}

// Revenu AILLEURS (ex. Thetford) : tu encaisses toi-même, pas de 30 %.
export function calculerRevenuAutre(montantCents, avecTaxes) {
  const t = avecTaxes ? taxesIncluses(montantCents) : { avantTaxesCents: montantCents, tpsCents: 0, tvqCents: 0 }
  return { honorairesCents: montantCents, ...t, fraisCents: 0, tpsFraisCents: 0, tvqFraisCents: 0, netAttenduCents: montantCents }
}

// Combien virer dans « Taxes et impôts masso » pour ce revenu :
// - les taxes perçues, moins celles payées sur les frais de la clinique (CTI/RTI);
// - + le % choisi pour l'impôt, la RRQ et le RQAP, calculé sur le profit
//   (honoraires avant taxes − frais de location).
export function calculerMiseDeCote(r, pctImpot) {
  const taxesCents = r.tpsCents + r.tvqCents - r.tpsFraisCents - r.tvqFraisCents
  const profitCents = r.avantTaxesCents - r.fraisCents
  const impotCents = Math.round((profitCents * (pctImpot || 0)) / 100)
  return { taxesCents, impotCents, pctImpot, totalCents: taxesCents + impotCents }
}
