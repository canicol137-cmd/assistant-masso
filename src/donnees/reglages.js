// Réglages des finances (tarif, % de la clinique, % pour l'impôt).
// Ils sont rangés comme une écriture chiffrée : ils se synchronisent donc
// entre ton téléphone et ton PC, et chaque changement garde un historique.
import { ajouterVersion, dernieresVersions } from './base.js'

const TYPE = 'reglages'
const ID = '00000000-0000-4000-8000-000000000001' // toujours le même identifiant

export const REGLAGES_PAR_DEFAUT = {
  tarifCents: 9500, // 95 $ taxes incluses
  pctFraisClinique: 30, // % retenu par la clinique (hors taxes)
  pctImpot: null, // à choisir au 1er revenu
  objectifClientsSemaine: 5, // ton objectif : moyenne de 5 clients par semaine
}

export async function lireReglages() {
  const [r] = await dernieresVersions(TYPE)
  // eslint-disable-next-line no-unused-vars
  const { id, version, enregistreLe, ...valeurs } = r || {}
  return { ...REGLAGES_PAR_DEFAUT, ...valeurs }
}

export async function enregistrerReglages(changements) {
  const actuels = await lireReglages()
  await ajouterVersion(TYPE, ID, { ...actuels, ...changements })
}
