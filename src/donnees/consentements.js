// Textes des consentements (version approuvée le 2026-12-02).
// Basés sur les gabarits de l'Académie (Boîte à outils n° 2 et 3), adaptés à ta pratique.
// Les coordonnées viennent de ⚙️ Réglages (elles ne sont pas écrites dans le code public).
// IMPORTANT : quand un client signe, on garde le TEXTE EXACT signé dans son dossier.
// Si tu changes un texte, change aussi VERSION : les anciens consentements restent intacts.

export const VERSION = '2026-12-08' // ajout : suggestions d'adresses par Google (champ Adresse)

export function texteLoi25(r) {
  const contact = [r.courrielPro, r.telephonePro].filter(Boolean).join(', ')
  return `Lorsque vous recevez un soin en massothérapie de ${r.nomTherapeute}, massothérapeute membre du RMPQ (n° de membre ${r.numeroMembre}), à la clinique ${r.nomClinique}, votre massothérapeute recueille dans votre dossier les renseignements suivants :
• votre nom, votre adresse, votre numéro de téléphone, votre courriel, votre date de naissance, votre occupation et vos loisirs;
• des renseignements sur votre santé et votre condition physique : questionnaire de santé, évaluations avant et après le soin, constatations et plan de soin, soins reçus.

Collecte. Ces renseignements sont recueillis directement auprès de vous, à l'oral ou à l'écrit. Seuls les renseignements nécessaires pour vous offrir des soins de massothérapie sécuritaires sont recueillis.

Utilisation. Vos renseignements servent uniquement à vous offrir des soins en massothérapie et à tenir votre dossier, comme l'exige le Code de déontologie du RMPQ.

Conservation et sécurité. Votre dossier est conservé de façon confidentielle dans un logiciel protégé par mot de passe, et vos renseignements sont chiffrés (rendus illisibles sans la clé de votre massothérapeute). La sauvegarde en ligne est hébergée au Canada. Seul votre massothérapeute a accès à votre dossier complet. Votre dossier est conservé 10 ans après votre dernier soin, puis détruit de façon sécuritaire.

Outils utilisés par votre massothérapeute. Pour rédiger ses notes, votre massothérapeute peut utiliser un logiciel de dictée vocale (Wispr Flow), après la séance, jamais pendant; et un outil d'intelligence artificielle (Claude, d'Anthropic) pour mettre ses notes en forme. Votre nom et vos coordonnées ne lui sont jamais transmis : seulement un code et le contenu clinique de la note. Pour remplir votre adresse plus rapidement, ce que vous tapez dans le champ « Adresse » peut être envoyé à Google afin de suggérer des adresses. Ces fournisseurs peuvent traiter les renseignements à l'extérieur du Québec.

Documents déposés à la clinique. Votre questionnaire de santé et un résumé de chaque séance (date, soins reçus, recommandations) sont déposés dans votre dossier au logiciel de la clinique (Medexa).

Vos droits. Vous pouvez en tout temps demander d'accéder à vos renseignements ou de les faire corriger, recevoir une copie de votre dossier gratuitement, et restreindre, refuser ou retirer votre consentement. Cela pourrait, dans certains cas, empêcher votre massothérapeute de vous offrir le soin; il vous expliquera alors les conséquences. Adressez-vous à votre massothérapeute lors de votre prochain rendez-vous, ou au responsable de la protection des renseignements personnels : ${r.nomTherapeute}, ${contact}.

Consentement. En signant, je confirme avoir lu ce document et je consens à la collecte, à l'utilisation et à la conservation de mes renseignements décrites ci-dessus. Je peux demander une copie de ce document.`
}

export function texteSoin() {
  return `Votre massothérapeute m'a expliqué la nature et les modalités du soin en massothérapie :
• Le soin vise la détente et le bien-être (stress, fatigue temporaire, tensions musculaires superficielles, courbatures). Ce n'est pas un traitement médical, et aucun diagnostic n'est posé.
• J'indique les zones à ne pas masser et la pression que je désire. Je peux demander d'ajuster la pression ou d'arrêter le soin en tout temps.
• Des huiles, des huiles essentielles ou des produits peuvent être utilisés. J'ai signalé mes allergies dans le questionnaire de santé.
• Après un massage, certains effets passagers sont possibles : mal de tête, nausée, étourdissements, frissons, fatigue, urine plus colorée. Il est conseillé de boire de l'eau, de manger léger pendant 24 h et de faire des étirements.
• J'aviserai mon massothérapeute de tout changement à mon état de santé.

Consentement. En signant, je consens à recevoir des soins en massothérapie.`
}

export function texteTiers() {
  return `Si mes soins sont remboursés par un assureur, par mon employeur ou par une autre tierce partie, et que le remboursement dépend de l'évolution de ma condition, je consens à ce que mon massothérapeute indique à cette tierce partie si ma condition évolue favorablement ou non, sans dévoiler de renseignements précis sur mon état de santé.

Je peux retirer ou limiter ce consentement en tout temps auprès du responsable de la protection des renseignements personnels.`
}

// Objet enregistré dans le dossier quand le client signe
export const consentementSigne = (texte, signature) => ({ version: VERSION, texte, signature, signeLe: new Date().toISOString() })
