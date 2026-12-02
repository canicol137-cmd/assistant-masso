// Réglages généraux de l'app (pas les règles fiscales : elles ont leur propre fichier daté).

// Délai de verrouillage automatique : choix offerts dans ⚙️ Réglages (en minutes)
export const CHOIX_VERROUILLAGE = [
  { minutes: 5, texte: '5 minutes' },
  { minutes: 15, texte: '15 minutes' },
  { minutes: 30, texte: '30 minutes' },
  { minutes: 60, texte: '1 heure' },
  { minutes: 240, texte: '4 heures' },
]
const DELAI_PAR_DEFAUT = 15
const CLE_DELAI = 'assistantMasso.delaiVerrouillage'

export const delaiVerrouillageMinutes = () => Number(localStorage.getItem(CLE_DELAI)) || DELAI_PAR_DEFAUT
export const choisirDelaiVerrouillage = (minutes) => localStorage.setItem(CLE_DELAI, String(minutes))

// Longueur permise pour le NIP.
export const NIP_LONGUEUR_MIN = 4
export const NIP_LONGUEUR_MAX = 6
