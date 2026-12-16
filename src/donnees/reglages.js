// Réglages des finances (tarif, % de la clinique, % pour l'impôt).
// Ils sont rangés comme une écriture chiffrée : ils se synchronisent donc
// entre ton téléphone et ton PC, et chaque changement garde un historique.
import { ajouterVersion, dernieresVersions } from './base.js'
import { ANCIEN_TEXTE_NADO, INFOS_LIEUX_PAR_DEFAUT } from './infosLieux.js'

const TYPE = 'reglages'
const ID = '00000000-0000-4000-8000-000000000001' // toujours le même identifiant

export const REGLAGES_PAR_DEFAUT = {
  tarifCents: 9500, // 95 $ taxes incluses
  pctFraisClinique: 30, // % retenu par la clinique (hors taxes)
  pctImpot: null, // à choisir au 1er revenu
  pctReserveEntreprise: 25, // % gardé dans le compte d'entreprise (après taxes et impôt)
  objectifClientsSemaine: 5, // ton objectif : moyenne de 5 clients par semaine
  // Coordonnées professionnelles (consentements, PDF Medexa). Gardées ici, chiffrées,
  // plutôt que dans le code public.
  nomTherapeute: '',
  numeroMembre: '',
  nomClinique: '',
  courrielPro: '',
  telephonePro: '',
  infosLieux: INFOS_LIEUX_PAR_DEFAUT, // texte ajouté au courriel selon le lieu du rendez-vous
  // Tes ajouts aux listes de la note de séance (nouvelles techniques apprises, etc.)
  manoeuvresPerso: [],
  outilsPerso: [],
  conseilsPerso: [],
  produitsConnus: [], // huiles et produits déjà utilisés (pour aller plus vite)
  huilesEssentiellesConnues: [],
  descriptionsConnues: {}, // { Effleurage: ['en éventail, superficiel', …], … }
}

export const coordonneesCompletes = (r) =>
  Boolean(r.nomTherapeute && r.numeroMembre && r.nomClinique && (r.courrielPro || r.telephonePro))

export async function lireReglages() {
  const [r] = await dernieresVersions(TYPE)
  // eslint-disable-next-line no-unused-vars
  const { id, version, enregistreLe, ...valeurs } = r || {}
  const r2 = { ...REGLAGES_PAR_DEFAUT, ...valeurs }
  // Texte de Nado révisé : si tu avais encore l'ancien texte (non modifié), on prend le nouveau
  const infosLieux = (r2.infosLieux || []).map((x) => (x.texte?.trim() === ANCIEN_TEXTE_NADO.trim() ? { ...x, texte: INFOS_LIEUX_PAR_DEFAUT[0].texte } : x))
  return { ...r2, infosLieux, courrielPro: nettoyerCourriel(r2.courrielPro) }
}

// Faute de frappe fréquente au téléphone : « nom,famille@gmail,com » → « nom.famille@gmail.com »
export const nettoyerCourriel = (c) => (c || '').trim().replace(/\s+/g, '').replace(/,/g, '.').toLowerCase()

export async function enregistrerReglages(changements) {
  const actuels = await lireReglages()
  await ajouterVersion(TYPE, ID, { ...actuels, ...changements })
}
