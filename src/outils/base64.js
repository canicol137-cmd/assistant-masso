// Conversion octets ↔ texte (base64), pour envoyer des données chiffrées en ligne.
export function versB64(octets) {
  const b = new Uint8Array(octets)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}

export const deB64 = (texte) => Uint8Array.from(atob(texte), (c) => c.charCodeAt(0))
