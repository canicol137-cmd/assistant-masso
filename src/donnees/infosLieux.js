// Infos ajoutées automatiquement au courriel du questionnaire selon le LIEU du rendez-vous
// (accès, stationnement, réservation en ligne…). Modifiables dans ⚙️ Réglages.
export const INFOS_LIEUX_PAR_DEFAUT = [
  {
    lieu: 'Nado Alternative Santé',
    texte: `📍 Accès à la clinique : l'entrée se trouve à l'arrière du bâtiment, par la porte de la Clinique NADO alternative santé (à droite de celle du dentiste). Le stationnement est gratuit sur place.
Adresse : 1766, avenue Industrielle, Québec (Québec)  G3K 1L8

💻 Pour vos prochains rendez-vous, vous pouvez désormais réserver directement en ligne, par l'entremise de Medexa :

1. Rendez-vous sur le site https://www.nadoalternativesante.com/
2. Cliquez sur « Prendre rendez-vous », puis sur « Réservez maintenant ».
3. Sélectionnez « Patient existant », puis {therapeute}.
4. Choisissez le service « Massothérapie 60 min ».
5. Choisissez la plage horaire qui vous convient.
6. Entrez l'adresse courriel ou le numéro de cellulaire associé à votre compte.
7. Sélectionnez votre profil.
8. Cliquez sur « Compléter ma réservation ».

Le message « Réservation terminée » confirme que votre demande a bien été envoyée. Vous recevrez ensuite un courriel ou un texto dès que ma collègue ou moi-même aurons approuvé votre réservation.`,
  },
]

// Ancien texte (avant la révision du 16 décembre 2026) : remplacé automatiquement s'il n'a pas été modifié
export const ANCIEN_TEXTE_NADO = `📍 Accès à la clinique : l'entrée se fait à l'arrière du bâtiment, par la porte de la Clinique NADO alternative santé (à droite de celle du dentiste). Un stationnement gratuit est disponible sur place. L'adresse de la clinique est le 1766 Av. Industrielle, Québec, QC G3K 1L8

💻 Pour vos prochains rendez-vous, vous pourrez désormais réserver directement en ligne via Medexa :

1. Rendez-vous au https://www.nadoalternativesante.com/
2. Cliquez sur « Prendre rendez-vous », puis sur « Réservez maintenant »
3. Sélectionnez « Patient existant », puis {therapeute}
4. Sélectionnez le service « Massothérapie 60 min »
5. Choisissez la plage horaire qui vous convient
6. Entrez votre adresse courriel ou votre numéro de cellulaire associé à votre compte
7. Sélectionnez votre profil
8. Cliquez sur « Compléter ma réservation »

Le message « Réservation terminée » confirmera que votre demande a bien été envoyée. Vous recevrez ensuite un courriel ou un SMS une fois que ma collègue ou moi-même aurons approuvé votre réservation.`

const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Le texte du lieu choisi (« Nado Alternative Santé », « nado alternative sante »… tous reconnus), ou ''
// {therapeute} devient « Nom, Prénom » (comme dans Medexa), tiré de tes Réglages (ton nom n'est pas dans le code public)
export function infosDuLieu(lieu, infos = INFOS_LIEUX_PAR_DEFAUT, nomTherapeute = '') {
  const l = simple(lieu)
  if (!l) return ''
  const texte = infos.find((i) => simple(i.lieu) && (l.includes(simple(i.lieu)) || simple(i.lieu).includes(l)))?.texte?.trim() ?? ''
  const mots = nomTherapeute.trim().split(/\s+/)
  const medexa = mots.length > 1 ? `${mots.at(-1)}, ${mots.slice(0, -1).join(' ')}` : nomTherapeute.trim() || 'votre massothérapeute'
  return texte.replaceAll('{therapeute}', medexa)
}
