// Gestion du NIP.
// On ne garde JAMAIS le NIP lui-même : on garde seulement son « empreinte »
// (un code brouillé impossible à reconvertir en NIP). Pour vérifier, on refait
// l'empreinte du NIP tapé et on compare.
// Note : ce NIP verrouille l'écran. Le vrai chiffrement des données (avec ta
// phrase secrète) arrivera quand on branchera la synchronisation.

const CLE_STOCKAGE = 'assistantMasso.nip'

// Transforme des octets en texte lisible (hexadécimal) et vice-versa.
const enHex = (octets) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('')
const deHex = (hex) => new Uint8Array(hex.match(/.{2}/g).map((h) => parseInt(h, 16)))

// Calcule l'empreinte du NIP. Le « sel » est un ajout aléatoire qui rend
// l'empreinte unique à ton appareil. PBKDF2 répète le calcul 200 000 fois
// pour rendre les essais au hasard très lents.
async function empreinte(nip, sel) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(nip), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sel, iterations: 200000, hash: 'SHA-256' },
    cle,
    256,
  )
  return enHex(bits)
}

// Est-ce qu'un NIP a déjà été choisi sur cet appareil?
export function nipExiste() {
  return localStorage.getItem(CLE_STOCKAGE) !== null
}

// Enregistre un nouveau NIP (seulement son empreinte).
export async function creerNip(nip) {
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const valeur = { sel: enHex(sel), empreinte: await empreinte(nip, sel), longueur: nip.length }
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(valeur))
}

// Nombre de chiffres du NIP (sert à valider tout seul, sans toucher OK). null si inconnu.
export function longueurNip() {
  return JSON.parse(localStorage.getItem(CLE_STOCKAGE) || '{}').longueur ?? null
}

// Pour les NIP créés avant cette fonction : on note la longueur après un bon NIP
export function noterLongueurNip(longueur) {
  const brut = localStorage.getItem(CLE_STOCKAGE)
  if (brut) localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ ...JSON.parse(brut), longueur }))
}

// Vérifie si le NIP tapé est le bon. Retourne vrai ou faux.
export async function verifierNip(nip) {
  const brut = localStorage.getItem(CLE_STOCKAGE)
  if (!brut) return false
  const { sel, empreinte: attendue } = JSON.parse(brut)
  return (await empreinte(nip, deHex(sel))) === attendue
}
