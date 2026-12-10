// Importer un questionnaire de santé téléchargé de Medexa (PDF).
// 1) Le texte est lu SUR TON APPAREIL.  2) L'identification (nom, adresse, téléphone, courriel, date
// de naissance) est extraite ici et ne quitte jamais l'appareil.  3) Seule la partie santé, sans nom
// ni coordonnées, est envoyée à l'IA pour la classer dans les cases de TON questionnaire.
import { anonymiser } from '../synchro/ia.js'

export async function textePdf(fichier) {
  const pdfjs = await import('pdfjs-dist')
  const { default: urlTravailleur } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = urlTravailleur
  const doc = await pdfjs.getDocument({ data: await fichier.arrayBuffer() }).promise
  let texte = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const contenu = await (await doc.getPage(i)).getTextContent()
    texte += contenu.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n'
  }
  return texte
}

const ETIQUETTES = ['Nom', 'Adresse', 'Ville', 'Code postal', 'Courriel', 'Tél. résidence', 'Cellulaire', 'Date de naissance', 'Occupation']
const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// Une valeur sur plusieurs lignes : « Saint-Gabriel-de-\nValcartier » → « Saint-Gabriel-de-Valcartier »
const recoller = (v) => v.replace(/-\s*\n\s*/g, '-').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim()
const titre = (t) => t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())

function dateIso(t) {
  const m = (t || '').toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})/)
  if (!m) return ''
  const mois = MOIS.findIndex((x) => x.startsWith(m[2].slice(0, 4)))
  return mois < 0 ? '' : `${m[3]}-${String(mois + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

export function analyserMedexa(texte) {
  const debutSante = texte.search(/\bINFORMATIONS\b/)
  if (debutSante < 0 || !/Dossier Massoth/i.test(texte)) throw new Error("Ce PDF ne ressemble pas à un questionnaire de massothérapie Medexa.")
  const ident = texte.slice(0, debutSante)
  const valeur = (etiquette) => {
    const autres = ETIQUETTES.filter((e) => e !== etiquette).map(echapper).join('|')
    const m = ident.match(new RegExp(`${echapper(etiquette)}\\s*:\\s*([\\s\\S]*?)\\s*(?=(?:${autres})\\s*:|$)`))
    return m ? recoller(m[1]) : ''
  }
  // En-tête « NOM Prénom #1234 » : le nom de famille est en MAJUSCULES
  const entete = ident.match(/^\s*([A-ZÀ-Ý][A-ZÀ-Ý' -]+?)\s+([A-ZÀ-Ý][^#\n]*?)\s*#\d+/m)
  let prenom = '', nom = ''
  if (entete) { nom = titre(entete[1].trim()); prenom = entete[2].trim() }
  else { const n = valeur('Nom').split(' '); nom = n.pop() || ''; prenom = n.join(' ') }
  const chiffres = (t) => t.replace(/\D/g, '')
  const identification = {
    prenom, nom,
    dateNaissance: dateIso(valeur('Date de naissance')),
    adresse: valeur('Adresse'), ville: valeur('Ville'), codePostal: valeur('Code postal').toUpperCase(),
    courriel: valeur('Courriel'),
    telephone: chiffres(valeur('Cellulaire')) || chiffres(valeur('Tél. résidence')),
    occupation: valeur('Occupation'),
  }
  // Partie santé seulement : de « INFORMATIONS » jusqu'à l'avis/consentement (exclu)
  let sante = texte.slice(debutSante)
  const fin = sante.search(/AVIS CONCERNANT|CONSENTEMENT/)
  if (fin > 0) sante = sante.slice(0, fin)
  // Retire tout identifiant qui se serait glissé : noms, courriels, téléphones, dates de naissance, n° de dossier
  sante = anonymiser(sante, { prenom, nom })
    .replace(/\S+@\S+/g, '[courriel retiré]')
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, '[téléphone retiré]')
    .replace(/#\d+/g, '')
    .replace(/Date de naissance[^\n]*/gi, '')
  return { identification, texteSante: sante.trim() }
}
