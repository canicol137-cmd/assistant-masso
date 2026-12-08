// Lien court du questionnaire : l'identifiant (UUID, 36 caractères) est réécrit en 22 caractères
// (base64 « URL »). Même sécurité : c'est exactement le même nombre, écrit plus court.
// Ex. …/assistant-masso/?q8Xb2…  au lieu de  …/assistant-masso/?questionnaire=1f0c…-…
export function uuidVersCourt(uuid) {
  const octets = uuid.replace(/-/g, '').match(/../g).map((h) => parseInt(h, 16))
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function courtVersUuid(court) {
  const b = atob(court.replace(/-/g, '+').replace(/_/g, '/') + '==')
  const h = [...b].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Lit l'adresse : nouveau format « ?CODE22 » ou ancien « ?questionnaire=UUID » (les liens déjà envoyés marchent encore)
export function idDansAdresse(recherche) {
  const court = recherche.match(/^\?([A-Za-z0-9_-]{22})$/)
  if (court) return courtVersUuid(court[1])
  return new URLSearchParams(recherche).get('questionnaire')
}
