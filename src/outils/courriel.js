// Lien Gmail (sur PC) qui ouvre la rédaction dans TON COMPTE PRO (authuser = courriel pro),
// pour que ta signature professionnelle s'ajoute toute seule.
const propre = (c) => (c || '').trim().replace(/\s+/g, '').replace(/,/g, '.')

export function lienGmail({ de: deBrut, a: aBrut, sujet, corps }) {
  const de = propre(deBrut)
  const a = propre(aBrut)
  const e = encodeURIComponent // (%20 pour les espaces : Gmail n'aime pas toujours les « + »)
  return `https://mail.google.com/mail/?${de ? `authuser=${e(de)}&` : ''}view=cm&fs=1&to=${e(a || '')}&su=${e(sujet || '')}&body=${e(corps || '')}`
}

// « jeudi 18 décembre à 14 h 30 »
export function dateHeureRdv(date, heure) {
  if (!date) return ''
  const jour = new Date(date + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })
  if (!heure) return `le ${jour}`
  const [h, m] = heure.split(':')
  return `le ${jour} à ${Number(h)} h ${m}`
}

// Ta signature en image (publique : seulement tes coordonnées professionnelles)
export const URL_SIGNATURE = 'https://canicol137-cmd.github.io/assistant-masso/signature-courriel.png'

const html = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Copie le courriel MIS EN FORME (paragraphes, lien cliquable, signature image) dans le presse-papiers.
// Gmail n'accepte pas d'image par un lien : tu la colles (Ctrl+V) dans le courriel ouvert.
export async function copierCourrielAvecSignature(texte) {
  const paragraphes = texte.split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 12px">${html(p).replace(/(https?:\/\/\S+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>')}</p>`)
  const corpsHtml = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">${paragraphes.join('')}`
    + `<p style="margin:18px 0 0"><img src="${URL_SIGNATURE}" alt="Signature" width="640" style="max-width:100%;height:auto"></p></div>`
  await navigator.clipboard.write([new ClipboardItem({
    'text/html': new Blob([corpsHtml], { type: 'text/html' }),
    'text/plain': new Blob([texte], { type: 'text/plain' }),
  })])
}

// Copie SEULEMENT ta signature image : tu la colles (Ctrl+V) à la fin du courriel déjà écrit dans Gmail
export async function copierSignature() {
  const corpsHtml = `<img src="${URL_SIGNATURE}" alt="Signature" width="640" style="max-width:100%;height:auto">`
  await navigator.clipboard.write([new ClipboardItem({
    'text/html': new Blob([corpsHtml], { type: 'text/html' }),
    'text/plain': new Blob([''], { type: 'text/plain' }),
  })])
}
