// 🔐 Registres Loi 25 (REFERENCES, section 5) : incidents de confidentialité, plaintes,
// demandes d'accès et de rectification. Chiffrés, synchronisés, jamais effacés (corriger = nouvelle version).
import { ajouterVersion, dernieresVersions } from './base.js'

const TYPE = 'registreLoi25'

export const REGISTRES = {
  incident: {
    titre: 'Incidents de confidentialité',
    icone: '🚨',
    aide: "Accès, utilisation ou communication non autorisés d'un renseignement personnel, ou perte (ex. téléphone perdu, courriel au mauvais destinataire). Si le risque de préjudice est sérieux : aviser la Commission d'accès à l'information et la personne concernée.",
    champs: [
      { cle: 'dateIncident', libelle: "Date de l'incident", type: 'date' },
      { cle: 'dateConnaissance', libelle: "Date où tu l'as su", type: 'date' },
      { cle: 'description', libelle: "Ce qui s'est passé", type: 'texte' },
      { cle: 'renseignements', libelle: 'Renseignements touchés', type: 'texte' },
      { cle: 'personnes', libelle: 'Nombre de personnes touchées', type: 'ligne' },
      { cle: 'risqueSerieux', libelle: 'Risque de préjudice sérieux?', type: 'ouiNon' },
      { cle: 'mesures', libelle: 'Mesures prises pour diminuer le risque', type: 'texte' },
      { cle: 'caiAviseeLe', libelle: "Commission d'accès à l'information avisée le", type: 'date' },
      { cle: 'personnesAviseesLe', libelle: 'Personnes concernées avisées le', type: 'date' },
    ],
  },
  plainte: {
    titre: 'Plaintes',
    icone: '🗣️',
    aide: 'Toute plainte sur la façon dont tu protèges les renseignements personnels.',
    champs: [
      { cle: 'dateRecue', libelle: 'Reçue le', type: 'date' },
      { cle: 'de', libelle: 'De qui', type: 'ligne' },
      { cle: 'objet', libelle: 'Objet de la plainte', type: 'texte' },
      { cle: 'reponse', libelle: 'Réponse ou suite donnée', type: 'texte' },
      { cle: 'dateReponse', libelle: 'Répondu le', type: 'date' },
    ],
  },
  demande: {
    titre: "Demandes d'accès et de rectification",
    icone: '📂',
    aide: "Un client demande à voir son dossier, à le corriger, ou à recevoir ses renseignements (portabilité : bouton « Exporter son dossier » dans sa fiche).",
    champs: [
      { cle: 'dateRecue', libelle: 'Reçue le', type: 'date' },
      { cle: 'de', libelle: 'De qui', type: 'ligne' },
      { cle: 'nature', libelle: 'Nature', type: 'choix', choix: ['Accès', 'Rectification', 'Portabilité', 'Destruction'] },
      { cle: 'details', libelle: 'Détails', type: 'texte' },
      { cle: 'reponse', libelle: 'Réponse donnée', type: 'texte' },
      { cle: 'dateReponse', libelle: 'Répondu le', type: 'date' },
    ],
  },
}

export async function ajouterEntree(registre, contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, { registre, ...contenu, creeLe: new Date().toISOString() })
}

export async function modifierEntree(actuel, contenu) {
  await ajouterVersion(TYPE, actuel.id, { registre: actuel.registre, creeLe: actuel.creeLe, ...contenu })
}

export async function listerEntrees() {
  const l = await dernieresVersions(TYPE)
  return l.sort((a, b) => b.creeLe.localeCompare(a.creeLe))
}

// Une entrée « ouverte » : demande ou plainte sans réponse
export const estOuverte = (e) => e.registre !== 'incident' && !e.dateReponse
