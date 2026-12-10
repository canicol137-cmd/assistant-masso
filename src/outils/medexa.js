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

// Medexa produit (au moins) DEUX formats de PDF :
//  A) « Dossier Massothérapie » : IDENTIFICATION puis INFORMATIONS (douleur, état de santé);
//  B) « Questionnaire santé Massothérapie » (formulaire RMPQ) : Coordonnées personnelles, questions 1 à 7,
//     puis « Maladies et conditions » avec des cases ☐ (non cochée) / ✓ (cochée).
const FORMATS = {
  A: {
    etiquettes: ['Nom', 'Adresse', 'Ville', 'Code postal', 'Courriel', 'Tél. résidence', 'Cellulaire', 'Date de naissance', 'Occupation'],
    debutSante: /\bINFORMATIONS\b/,
  },
  B: {
    etiquettes: ['Prénom et nom', '# de client', 'Date de naissance', 'Genre', 'préciser', 'Téléphone 1', 'Téléphone 2', 'Courriel', 'Adresse',
      'Nom complet pour contact d’urgence', 'Téléphone pour contact d’urgence'],
    debutSante: /1\)\s*Avez-vous/,
  },
}
const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// Une valeur sur plusieurs lignes : « Saint-Gabriel-de-\nValcartier » → « Saint-Gabriel-de-Valcartier »
const recoller = (v) => v.replace(/-\s*\n\s*/g, '-').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim()
const titre = (t) => t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
const chiffres = (t) => (t || '').replace(/\D/g, '')

function dateIso(t) {
  const m = (t || '').toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})/)
  if (!m) return ''
  const mois = MOIS.findIndex((x) => x.startsWith(m[2].slice(0, 4)))
  return mois < 0 ? '' : `${m[3]}-${String(mois + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

// C) La FICHE CLIENT de Medexa (identité seulement) : « Libellé :   valeur » sur une ligne
function analyserFiche(texte) {
  const ligne = (etiquette) => recoller(texte.match(new RegExp(`${echapper(etiquette)}\\s*:\\s*([^\\n]*)`))?.[1] || '')
  const avant = texte.slice(0, texte.search(/Numéro de dossier/)).trim().split(/\n/).map((l) => l.trim()).filter(Boolean)
  const m = (avant.at(-1) || '').match(/^([A-ZÀ-Ý][A-ZÀ-Ý' -]+?)\s+(.+)$/)
  const tel = ligne('Téléphone')
  const [lieu = '', cp = ''] = ligne('Adresse').split(/\s+-\s+/)
  const [rue = '', ville = ''] = lieu.split(/\s*,\s*/)
  const sexe = { masculin: 'Homme', féminin: 'Femme', feminin: 'Femme' }[ligne('Sexe').toLowerCase()] ?? (ligne('Sexe') ? 'Autre' : null)
  return {
    format: 'C', texteSante: null,
    identification: {
      prenom: m ? m[2].trim() : '', nom: m ? titre(m[1].trim()) : '',
      dateNaissance: dateIso(ligne('Date de naissance')), sexe,
      adresse: rue, ville, codePostal: cp.toUpperCase(),
      courriel: ligne('Courriel'),
      telephone: chiffres(tel.match(/Cellulaire\s*:\s*([^|]*)/)?.[1]) || chiffres(tel.match(/Maison\s*:\s*([^|]*)/)?.[1]) || chiffres(tel),
    },
  }
}

export function analyserMedexa(texte) {
  if (/Numéro de dossier\s*:/.test(texte) && /Date d'ouverture/.test(texte) && !/Dossier Massoth|Questionnaire sant/i.test(texte)) return analyserFiche(texte)
  const format = /Dossier Massoth/i.test(texte) && FORMATS.A.debutSante.test(texte) ? 'A'
    : /Questionnaire sant[ée] Massoth/i.test(texte) && FORMATS.B.debutSante.test(texte) ? 'B' : null
  if (!format) throw new Error('Ce PDF ne ressemble pas à un questionnaire de massothérapie Medexa.')
  const { etiquettes, debutSante } = FORMATS[format]
  const debut = texte.search(debutSante)
  const ident = texte.slice(0, debut)
  const valeur = (etiquette) => {
    const autres = etiquettes.filter((e) => e !== etiquette).map(echapper).join('|')
    const m = ident.match(new RegExp(`${echapper(etiquette)}\\s*:\\s*([\\s\\S]*?)\\s*(?=(?:${autres})\\s*:|$)`))
    return m ? recoller(m[1]) : ''
  }
  // En-tête « NOM Prénom #1234 » : le nom de famille est en MAJUSCULES
  const entete = ident.match(/^\s*([A-ZÀ-Ý][A-ZÀ-Ý' -]+?)\s+([A-ZÀ-Ý][^#\n]*?)\s*#\d+/m)
  let prenom = '', nom = ''
  if (entete) { nom = titre(entete[1].trim()); prenom = entete[2].trim() }
  else { const n = valeur(format === 'A' ? 'Nom' : 'Prénom et nom').split(' '); nom = n.pop() || ''; prenom = n.join(' ') }

  let identification
  if (format === 'A') {
    const ddnEntete = dateIso(ident.match(/DDN\s*:\s*([^\n]*)/)?.[1])
    identification = {
      prenom, nom, dateNaissance: ddnEntete || dateIso(valeur('Date de naissance')),
      ddnEcrite: dateIso(valeur('Date de naissance')),
      adresse: valeur('Adresse'), ville: valeur('Ville'), codePostal: valeur('Code postal').toUpperCase(),
      courriel: valeur('Courriel'), telephone: chiffres(valeur('Cellulaire')) || chiffres(valeur('Tél. résidence')),
      occupation: valeur('Occupation'),
    }
  } else {
    // Genre : 3 cases dans l'ordre Femme, Homme, Autre (✓ = cochée)
    const cases = (ident.match(/Genre\s*:([\s\S]*?)(?:préciser|Téléphone 1)/)?.[1] || '').match(/[☐✓]/g) || []
    const sexe = ['Femme', 'Homme', 'Autre'][cases.indexOf('✓')] ?? null
    const adresse = valeur('Adresse')
    const cp = adresse.match(/[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d/)
    // Occupation : question 4 de la partie suivante
    const occupation = recoller(texte.slice(debut).match(/occupation professionnelle\s*\?\s*([\s\S]*?)\s*5\)/)?.[1] || '')
    identification = {
      prenom, nom, dateNaissance: dateIso(valeur('Date de naissance')), sexe,
      adresse: cp ? adresse.replace(cp[0], '').replace(/[\s,]+$/, '') : adresse, ville: '', codePostal: cp ? cp[0].toUpperCase() : '',
      courriel: valeur('Courriel'), telephone: chiffres(valeur('Téléphone 1')) || chiffres(valeur('Téléphone 2')),
      occupation, contactUrgence: [valeur('Nom complet pour contact d’urgence'), valeur('Téléphone pour contact d’urgence')].filter(Boolean).join(' · '),
    }
  }

  // Partie santé seulement
  let sante = texte.slice(debut)
  const fin = format === 'A' ? sante.search(/AVIS CONCERNANT|CONSENTEMENT/) : sante.search(/Date de création/)
  if (fin > 0) sante = sante.slice(0, fin)
  if (format === 'B') sante = sante
    .replace(/\n[A-ZÀ-Ý][A-ZÀ-Ý' -]+ [A-ZÀ-Ý][^\n]*\s*$/, '') // dernière ligne : le nom de la personne qui a créé le document
    .replace(/Le présent questionnaire santé a pour objectif[\s\S]*?suivi\.\s*/, '')
    .replace(/Signature du client[^\n]*\n[^\n]*\n/, '')
    + '\n(Format du formulaire : ☐ = case NON cochée, ✓ = case cochée. « Oui Non » sans marque = réponse illisible.)'
  // Retire tout identifiant qui se serait glissé : noms, courriels, téléphones, dates de naissance, n° de dossier
  sante = anonymiser(sante, { prenom, nom })
    .replace(/\S+@\S+/g, '[courriel retiré]')
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, '[téléphone retiré]')
    .replace(/#\d+/g, '')
    .replace(/Date de naissance[^\n]*/gi, '')
  return { format, identification, texteSante: sante.trim() }
}
