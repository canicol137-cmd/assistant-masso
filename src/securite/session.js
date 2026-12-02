// La « session » : garder l'app déverrouillée pendant le délai que TU choisis,
// même si tu fermes l'app et la rouvres.
//
// Comment : après ton NIP, la clé de données est gardée dans la base de l'appareil
// avec une heure d'expiration. Chaque fois que tu touches l'app, l'expiration est
// repoussée. Passé le délai sans activité (ou si tu touches 🔒), elle est effacée
// et le NIP redevient obligatoire.
// Compromis : pendant ce délai, quelqu'un qui a ton téléphone DÉVERROUILLÉ peut ouvrir
// l'app. Le verrouillage de ton téléphone reste la première barrière.
import { lireSession, ecrireSession, effacerSession } from '../donnees/base.js'
import { adopterCle, cleActuelle } from './coffre.js'
import { delaiVerrouillageMinutes } from '../parametres.js'

const expiration = () => Date.now() + delaiVerrouillageMinutes() * 60 * 1000

// Après le NIP : on garde la clé jusqu'à l'expiration
export async function demarrerSession() {
  const cle = cleActuelle()
  if (cle) await ecrireSession({ cle, expireLe: expiration() })
}

// Activité : on repousse l'expiration (au plus une écriture par 30 secondes)
let derniereEcriture = 0
export async function prolongerSession() {
  if (Date.now() - derniereEcriture < 30000) return
  derniereEcriture = Date.now()
  await demarrerSession()
}

// À l'ouverture de l'app : reprend la session si elle n'est pas expirée
export async function reprendreSession() {
  const s = await lireSession().catch(() => null)
  if (!s) return false
  if (s.expireLe < Date.now()) {
    await effacerSession()
    return false
  }
  adopterCle(s.cle)
  return true
}

export const terminerSession = () => effacerSession()
