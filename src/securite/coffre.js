// Le « coffre » : la clé secrète qui chiffre (brouille) toutes tes données.
//
// Comment ça marche, en simple :
// - Une clé de données aléatoire et très forte est créée la première fois.
// - Cette clé est rangée « dans une enveloppe » scellée avec ton NIP.
// - Quand tu tapes ton NIP, on ouvre l'enveloppe et la clé reste en mémoire
//   seulement tant que l'app est déverrouillée. Au verrouillage, on l'oublie.
// - Plus tard (synchronisation), une 2e enveloppe sera scellée avec ta phrase
//   secrète, pour retrouver tes données sur ton PC ou si tu oublies ton NIP.

const CLE_STOCKAGE = 'assistantMasso.coffre'
let cleDonnees = null // la clé, seulement en mémoire

const enHex = (octets) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('')
const deHex = (hex) => new Uint8Array(hex.match(/.{2}/g).map((h) => parseInt(h, 16)))

// Fabrique la clé qui scelle l'enveloppe à partir du NIP
async function cleDepuisNip(nip, sel) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(nip), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sel, iterations: 300000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  )
}

async function ouvrirEnveloppe(nip, { sel, iv, enveloppe }) {
  const cleNip = await cleDepuisNip(nip, deHex(sel))
  return crypto.subtle.unwrapKey('raw', deHex(enveloppe), cleNip, { name: 'AES-GCM', iv: deHex(iv) },
    { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

// Ouvre le coffre avec le NIP (et le crée la toute première fois)
export async function ouvrirCoffre(nip) {
  const brut = localStorage.getItem(CLE_STOCKAGE)
  if (brut) {
    cleDonnees = await ouvrirEnveloppe(nip, JSON.parse(brut))
    return
  }
  // Première fois : on crée la clé de données et on la met dans l'enveloppe
  const nouvelle = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cleNip = await cleDepuisNip(nip, sel)
  const enveloppe = await crypto.subtle.wrapKey('raw', nouvelle, cleNip, { name: 'AES-GCM', iv })
  const valeur = { sel: enHex(sel), iv: enHex(iv), enveloppe: enHex(enveloppe) }
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(valeur))
  // On rouvre l'enveloppe pour garder en mémoire une version « non exportable » de la clé
  cleDonnees = await ouvrirEnveloppe(nip, valeur)
}

export function fermerCoffre() {
  cleDonnees = null
}

function exigerCle() {
  if (!cleDonnees) throw new Error("L'app est verrouillée : entre ton NIP.")
}

// Chiffre des octets. Retourne { iv, donnees } (iv = nombre unique à chaque fois)
export async function chiffrer(octets) {
  exigerCle()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const donnees = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cleDonnees, octets)
  return { iv, donnees }
}

export async function dechiffrer({ iv, donnees }) {
  exigerCle()
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cleDonnees, donnees)
}

// Mêmes fonctions pour des objets (convertis en texte JSON)
export const chiffrerObjet = (objet) => chiffrer(new TextEncoder().encode(JSON.stringify(objet)))
export const dechiffrerObjet = async (enveloppe) => JSON.parse(new TextDecoder().decode(await dechiffrer(enveloppe)))
