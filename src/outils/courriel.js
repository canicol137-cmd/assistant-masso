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
