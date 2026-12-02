// Le « coffre » : la clé secrète qui chiffre (brouille) toutes tes données.
//
// Comment ça marche, en simple :
// - Une clé de données aléatoire et très forte est créée la première fois.
// - Sur chaque appareil, cette clé est rangée « dans une enveloppe » scellée avec ton NIP.
// - Une 2e enveloppe, scellée avec ta PHRASE SECRÈTE, est gardée en ligne (Supabase) :
//   elle sert à retrouver la même clé sur ton PC, ou si tu oublies ton NIP.
// - La clé reste en mémoire seulement tant que l'app est déverrouillée.

const CLE_STOCKAGE = 'assistantMasso.coffre'
let cleDonnees = null // la clé, seulement en mémoire

export const enHex = (octets) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('')
export const deHex = (hex) => new Uint8Array(hex.match(/.{2}/g).map((h) => parseInt(h, 16)))

// Fabrique la clé qui scelle l'enveloppe locale à partir du NIP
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

// Scelle la clé de données dans une enveloppe (avec une clé de scellage)
export async function sceller(cleScellage) {
  exigerCle()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const enveloppe = await crypto.subtle.wrapKey('raw', cleDonnees, cleScellage, { name: 'AES-GCM', iv })
  return { iv: enHex(iv), enveloppe: enHex(enveloppe) }
}

// Ouvre une enveloppe. Retourne la clé de données (ou lance une erreur si mauvaise clé).
export function desceller(cleScellage, { iv, enveloppe }) {
  return crypto.subtle.unwrapKey('raw', deHex(enveloppe), cleScellage, { name: 'AES-GCM', iv: deHex(iv) },
    { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
}

// Ouvre le coffre avec le NIP (et le crée la toute première fois)
export async function ouvrirCoffre(nip) {
  const brut = localStorage.getItem(CLE_STOCKAGE)
  if (brut) {
    const valeur = JSON.parse(brut)
    cleDonnees = await desceller(await cleDepuisNip(nip, deHex(valeur.sel)), valeur)
    return
  }
  // Première fois : on crée la clé de données
  cleDonnees = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  await scellerAvecNip(nip)
}

// (Re)crée l'enveloppe locale avec un NIP, pour la clé actuellement en mémoire.
// Sert : à la création, sur un nouvel appareil (PC) et quand on change un NIP oublié.
export async function scellerAvecNip(nip) {
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const { iv, enveloppe } = await sceller(await cleDepuisNip(nip, sel))
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ sel: enHex(sel), iv, enveloppe }))
}

// La clé actuellement en mémoire (null si verrouillé)
export const cleActuelle = () => cleDonnees

// Remplace la clé en mémoire (ex. clé récupérée en ligne avec la phrase secrète)
export function adopterCle(cle) {
  cleDonnees = cle
}

// Est-ce que cette clé est la même que celle en mémoire?
export async function memeCle(autre) {
  exigerCle()
  const [a, b] = await Promise.all([crypto.subtle.exportKey('raw', cleDonnees), crypto.subtle.exportKey('raw', autre)])
  return enHex(a) === enHex(b)
}

export const coffreLocalExiste =() => localStorage.getItem(CLE_STOCKAGE) !== null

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
