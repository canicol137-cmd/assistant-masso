// =====================================================================
// Assistant Masso — intermédiaire sécurisé vers l'API Claude (Supabase Edge Function)
// • La clé API Anthropic est un SECRET de Supabase (ANTHROPIC_API_KEY) : jamais dans l'app.
// • Seul TOI (connecté à ton compte) peux l'appeler.
// • L'app n'envoie AUCUN nom, adresse, téléphone, courriel ni date de naissance :
//   seulement un code client, l'âge et le contenu clinique nécessaire.
// À coller dans Supabase → Edge Functions → Deploy a new function → Via Editor,
// nom de la fonction : assistant-ia
// =====================================================================
import Anthropic from "npm:@anthropic-ai/sdk";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";
import { z } from "npm:zod";
import { createClient } from "npm:@supabase/supabase-js@2";

// Le modèle le plus économique qui écrit bien (cahier de charges : viser < 5 $/mois)
const MODELE = "claude-haiku-5-5";
const client = new Anthropic(); // lit ANTHROPIC_API_KEY (secret Supabase)

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (donnees: unknown, statut = 200) =>
  new Response(JSON.stringify(donnees), { status: statut, headers: { ...CORS, "Content-Type": "application/json" } });

// ---------- Règles communes (REFERENCES_assistant_masso.md, sections 2.4, 3.4 à 3.6, 4.1) ----------
const REGLES = `Tu aides un massothérapeute québécois (praticien niveau 1, Académie de massage scientifique, membre du RMPQ) à tenir ses dossiers. Tu écris en français du Québec.

Règles absolues :
- Langage d'OBSERVATION, jamais de diagnostic médical (ex. « contractures palpées au trapèze supérieur droit », jamais « tendinite »).
- Vocabulaire : client (pas patient), problématique (pas pathologie), recommandation (pas prescription), détendre/améliorer (pas guérir/soigner), soin ou évaluation « en massothérapie », questionnaire de santé (pas bilan).
- Jamais de conseil sur la médication; jamais de promesse de guérison; ne pas attribuer de bienfaits non fondés.
- Champ d'activité du praticien niveau 1 : stress ponctuel, fatigue temporaire, tensions musculaires superficielles, courbatures. Si les informations décrivent autre chose, propose une RÉFÉRENCE (massothérapeute spécialisé, orthothérapeute, kinésithérapeute ou autre professionnel de la santé).
- Nouvelle nomenclature anatomique (grand glutéal, fibula, patella, scapula, vertèbre thoracique, etc.).

Thérapie myofasciale optimisée (formation continue AMS TMO-115, suivie par le massothérapeute) — catégorie « Thérapie myofasciale » :
- Peut être un soin complet ou s'intégrer à une séance de massage (avant, pendant ou après). En fin de massage, on retire d'abord l'huile du segment.
- Situations où elle est indiquée : client « à fleur de peau », problématique aiguë, pas les résultats attendus après 2 ou 3 traitements sur la zone, problématique lombaire qui perdure, stress, problématiques dorsales, thoraciques ou lombaires chroniques. Objectifs : libérer la zone dorsale, thoracique et respiratoire; amorcer le travail de la chaîne myofasciale postérieure.
- Avant : évaluation posturale et évaluation tissulaire (palpation : mobilité, direction de la facilité et de la difficulté, densité, sensibilité, température, œdème, fibrose). Pendant : sans huile, sans HE, sans rubéfiant; maintien d'environ 5 minutes par technique; dialogue avec le client sur ses sensations.
- Étirement DIRIGÉ (contre résistance) pour le besoin à long terme; étirement GUIDÉ (vers la facilité) en phase aiguë ou inflammatoire.
- Ordre du soin type : techniques dorsales en procubitus (élongation mains croisées et rapprochement « Lock » lombaire et dorsal, rapprochement costal latéral, mise en tension des PV) → décubitus latéral (élongation costale, variante appui coude, plaquage postérieur de la scapula) → décubitus (assouplissement thoraco-abdominal, mise en tension du diaphragme, assouplissement sterno-claviculaire, ouverture pectorale bilatérale et en rotation latérale, apaisement cervico-dorsal).
- Précautions : aucune pression sur les côtes flottantes; appui coude intense (vérifier le ressenti); travailler autour d'une zone d'hypersensibilité. Dans le doute, on s'abstient.
- Conseils maison possibles : respiration diaphragmatique (inspiration consciente), étirement des pectoraux / ouverture thoracique, automassage à la balle (pectoral, sous-occipitaux), étirements du dos.
- Écris « thérapie myofasciale » en toutes lettres (aucune abréviation officielle AMS).
- N'invente RIEN : utilise seulement ce qui est fourni (dictée, cases cochées, scores). S'il manque une information importante, pose UNE seule question.
- Pas de nom de personne dans tes textes : écris « le client » ou « la cliente ».

Abréviations officielles AMS (pour les versions abrégées) :
AMPL amplitude · ANT antérieur · POST-OP. après l'opération · A/N au niveau · ↑ augmentation · PRÉ-OP. avant l'opération · BCP beaucoup · CX ou CERV cervical · CH-CB cervicales hautes et basses · CE clinique-école · CONT contractures · CI contre-indication · C/D côté droit · C/G côté gauche · CP creux poplité · DELTO deltoïde · ↓ diminution · DLR douleur · ECM élongation cervicale manuelle · EVM élongation vertébrale manuelle · EV éversion · EXTN extension · EXT externe · FIB fibrose · FLEX flexion · FRICT friction · Gd grand dos · GLUT grand glutéal · GR.MUSC groupe musculaire · H.DORS haut dorsal · HE huile essentielle · INF inférieur · INT interne · INV inversion · LAT latéral · LOMB lombaire · MASS massage · MED médial · MI membre inférieur · MS membre supérieur · MOB mobilisation · – moins · MVT mouvement · MOY moyen · MUSC musculaire · Ø ne pas · HYDRO Orthocollator · PAC passif actif contrarié · PAT patella · PECT pectoraux · PI plan incliné · + plus · POST postérieur · QUAD quadriceps · REF référé/référence · ROT rotation · SPEC spécifique · SUP supérieur · TYP technique Yves Paré · TFL tenseur du fascia lata · TH thérapeute · TISS tissulaire · TX traitement · TRAP trapèze.`;

// ---------- Tâche 1 : la note de séance ----------
const FormatNote = z.object({
  noteStructuree: z.string().describe("Note complète selon le plan de séance AMS, avec les intertitres AVANT (incluant l'ANALYSE s'il y en a une : anamnèse, observation, tests PAC et spécifiques, palpation, hypothèse thérapeutique en massothérapie et objectifs), SOIN (par zone, dans l'ordre), APRÈS (incluant le retest comparé à l'avant s'il y en a un). Phrases courtes, lisibles par n'importe quel thérapeute."),
  noteAbregee: z.string().describe("Même note, abrégée avec les abréviations officielles AMS, 3 à 8 lignes."),
  aSeRappeler: z.string().describe("Éléments PERSONNELS que le client a racontés (voyage, famille, projets, événements) pour lui en reparler la prochaine fois. Rien de clinique. Chaîne vide s'il n'y a rien."),
  question: z.string().describe("UNE question si une information importante manque pour le dossier, sinon chaîne vide."),
  reference: z.string().describe("Si la situation dépasse le champ du praticien niveau 1 : vers qui référer et pourquoi (une phrase). Sinon chaîne vide."),
});

// ---------- Tâche 2 : le plan de soin (étape 7 du protocole MOST) ----------
const FormatPlan = z.object({
  typePlan: z.enum(["plan de soin", "plan préventif"]),
  objectifs: z.array(z.string()).describe("Objectifs mesurables (ex. stress de 7/10 à 4/10 d'ici 3 séances)."),
  frequence: z.string().describe("Fréquence proposée ET sa justification (ex. tensions persistantes : revoir dans environ 7 jours; détente préventive : aux changements de saison). Pas de rencontres inutiles."),
  techniques: z.array(z.string()).describe("Manœuvres et outils prévus (dans le champ du niveau 1)."),
  zonesAVerifier: z.array(z.string()).describe("Pistes de zones souvent sollicitées selon les loisirs/sports déclarés, à VÉRIFIER par la palpation (jamais un diagnostic). Liste vide si rien."),
  conseilsMaison: z.array(z.string()),
  reevaluation: z.string().describe("Critères de réévaluation ou de référence."),
});

// ---------- Tâche 3 : « Me renseigner » ----------
const FormatInfo = z.object({
  enBref: z.string().describe("Explication simple, 2 à 4 phrases."),
  precautions: z.array(z.string()).describe("Précautions pour un soin de massothérapie de détente/tensions superficielles."),
  contreIndications: z.array(z.string()).describe("Contre-indications complètes ou partielles connues pour le massage, s'il y a lieu."),
  quandReferer: z.string(),
  aVerifier: z.string().describe("Ce qui reste incertain et doit être vérifié (médecin du client, formation, sources officielles)."),
});

// ---------- Tâche 4 : brief avant la séance ----------
const FormatBrief = z.object({
  resume: z.string().describe("Où en est le client, en 2 ou 3 phrases (motif, évolution des scores, ce qui a aidé)."),
  aSurveiller: z.array(z.string()).describe("Points de sécurité ou de vigilance pour aujourd'hui (tirés des alertes et de l'historique)."),
  deroulementSuggere: z.array(z.string()).describe("Déroulement suggéré, dans l'ordre (ex. routine du grand dos ~20 min, zone prioritaire max 20 min, zones connexes ~20 min, outils HE → rubéfiant → brosse)."),
  questionsAPoser: z.array(z.string()).describe("2 ou 3 questions cliniques à poser en début de séance pour mesurer l'évolution. Si aConfirmerAuProchainRendezVous n'est pas vide, ajoute d'abord une question simple qui regroupe ces éléments à compléter au dossier."),
});

// ---------- Tâche 5 : remplir les cases à partir de la dictée ----------
const FormatCases = z.object({
  zones: z.array(z.object({
    type: z.enum(["grandDos", "prioritaire", "connexe", "autre"]),
    nom: z.string().describe("Région travaillée, nomenclature anatomique (ex. trapèze supérieur droit)."),
    position: z.enum(["procubitus", "decubitus", "lateral"]).describe("lateral = décubitus latéral"),
    cote: z.enum(["bilatéral", "côté droit", "côté gauche"]),
    routine: z.boolean().describe("Vrai seulement pour la routine du grand dos."),
    categories: z.array(z.object({ categorie: z.string(), manoeuvres: z.array(z.string()) })),
    outils: z.array(z.string()),
  })).describe("Zones DANS L'ORDRE où elles ont été travaillées. UNE SEULE zone de type « prioritaire » (celle notée avant la séance s'il y en a une); toutes les autres zones travaillées spécifiquement sont « connexe »."),
  huilesEssentielles: z.array(z.string()),
  produits: z.array(z.string()),
  conseils: z.array(z.string()),
  constatations: z.string(),
  commentaireClient: z.string(),
  stressApres: z.number().int().nullable().describe("Stress après la séance sur 10, seulement s il est dit dans la dictée."),
  inconfortApres: z.number().int().nullable().describe("Inconfort après la séance sur 10, seulement s il est dit dans la dictée."),
  prochainRdvQuand: z.string(),
  prochainRdvQuoi: z.string(),
});

// ---------- Tâche 7 : questionnaire Medexa → mon questionnaire ----------
const FormatMedexa = z.object({
  motif: z.string().describe("Raison(s) de la rencontre, en langage d'observation. Chaîne vide si absent."),
  objectifs: z.string().describe("Objectifs du client s'ils sont exprimés, sinon chaîne vide."),
  loisirs: z.array(z.object({ nom: z.string(), frequence: z.string() })).describe("Activités physiques ou loisirs mentionnés (fréquence vide si non dite); vide si rien."),
  premierMassage: z.enum(["oui", "non", "inconnu"]).describe("Est-ce son PREMIER massage? « non » si le client a déjà reçu un massage (ex. « Si oui, lequel? masso »)."),
  referePar: z.string().describe("Qui l'a recommandé, si c'est écrit; sinon chaîne vide."),
  sante: z.array(z.object({
    id: z.string().describe("id d'une question de ma liste"),
    reponse: z.enum(["oui", "non", "inconnu"]),
    details: z.array(z.string()).describe("ids de détails de cette question, seulement s'ils sont clairement mentionnés"),
    precision: z.string(),
  })).describe("UNE entrée par question de ma liste, dans le même ordre."),
  resumeDouleur: z.string().describe("Résumé court de l'évaluation de la douleur de Medexa : apparition, depuis quand, horaire, sensation, intensité /10, posture de travail et de sommeil, déclencheurs, soulagement, consultations. Chaîne vide si rien."),
});

// ---------- Tâche 6 : message de conseils au client ----------
const FormatConseils = z.object({
  message: z.string().describe("Court message chaleureux et professionnel au client (vouvoiement, 400 à 700 caractères), en paragraphes courts séparés par une ligne vide : remerciement, 1 ou 2 conseils simples tirés de la séance qui se glissent dans la routine du client, rappel du prochain rendez-vous s'il est prévu. Commence par « Bonjour {prenom}, » (garde {prenom} tel quel) et termine par une formule de politesse courte (ex. « Au plaisir de vous revoir, »), sans signature."),
});

const TACHES: Record<string, { consigne: string; format: z.ZodTypeAny; max: number }> = {
  medexa: {
    consigne: `Voici la partie santé d'un questionnaire rempli dans le logiciel Medexa de la clinique (sans nom ni coordonnées), et la liste des questions de MON questionnaire de santé. Classe l'information dans mes cases.
- « oui » seulement si l'information le dit clairement (condition cochée dans ÉTAT DE SANTÉ, médicament nommé, chirurgie décrite…). Dans ÉTAT DE SANTÉ, Medexa n'imprime que les cases cochées.
- « non » seulement si c'est clairement nié (ex. « Chirurgie : Aucune », « Accident : Aucun »). Une case ☐ NON cochée dans une liste n'est PAS un « non » : c'est « inconnu ».
- Sinon « inconnu » : le massothérapeute le demandera au client. Ne devine jamais.
- La précision reprend ce qui est écrit (ex. le nom des médicaments, la condition), en langage d'observation.`,
    format: FormatMedexa, max: 4000,
  },
  brief: {
    consigne: "Prépare un brief de 30 secondes à lire juste AVANT la séance d'aujourd'hui, à partir du dossier pseudonymisé et des dernières séances.",
    format: FormatBrief, max: 3000,
  },
  cases: {
    consigne: "À partir de la DICTÉE seulement, remplis la fiche de séance. Utilise UNIQUEMENT les catégories, manœuvres, outils, huiles et conseils des listes permises (copie leur orthographe exacte). Ce qui n'est pas dit dans la dictée reste vide (listes vides, chaînes vides, null). N'invente rien.",
    format: FormatCases, max: 5000,
  },
  conseils: {
    consigne: `Rédige le message de suivi à envoyer au client après sa séance, à partir des données ci-dessous. Pas de diagnostic, pas de promesse de résultat, pas de conseil sur la médication.
Appuie-toi sur la théorie de l'autodétermination pour que l'envie de faire les conseils et de revenir vienne du client lui-même (motivation intrinsèque), sans pression ni culpabilité :
- AUTONOMIE : propose, ne prescris pas. Offre un choix (« si ça vous tente », « choisissez celui qui vous fait le plus de bien »), explique brièvement le POURQUOI en lien avec ce que le client a lui-même ressenti ou dit pendant la séance. Aucun « vous devez », « il faut », « n'oubliez pas ».
- COMPÉTENCE : 1 ou 2 conseils au maximum, très simples, qui se glissent dans un moment déjà présent de sa journée (sous la douche, au réveil, devant la télé, en attendant le café) : aucun effort ni temps supplémentaire à prévoir. Souligne un progrès ou une bonne chose qu'il a déjà faite.
- FRANÇAIS SOIGNÉ ET PROFESSIONNEL (français du Québec) : phrases complètes et courtes, sans faute. Expressions justes : « votre séance de massothérapie », « votre rendez-vous en massothérapie », « votre prochain rendez-vous » — jamais « votre massothérapie » ni « votre masso ». Pas d'emoji, pas de familiarité.
- AFFILIATION : ton chaleureux et personnel, fais un lien avec un moment de la séance, montre que tu es curieux de savoir comment il se sentira; invite à en reparler à la prochaine séance (sans vendre de rendez-vous).`,
    format: FormatConseils, max: 2000,
  },

  note: {
    consigne: "Rédige la note de séance à partir des données ci-dessous (dictée du massothérapeute + cases cochées). Le soin a été fait dans l'ordre des zones indiqué : respecte cet ordre. Pour un massage de DÉTENTE (soin en segments, « routine de base AMS ») : la partie SOIN est une courte liste numérotée des segments dans l'ordre (procubitus, retournement, décubitus), sans détailler les manœuvres; note seulement les particularités.",
    format: FormatNote, max: 8000,
  },
  plan: {
    consigne: "Propose un plan de soin ou un plan préventif (étape 7 du protocole MOST) à partir du dossier pseudonymisé et de l'historique ci-dessous.",
    format: FormatPlan, max: 4000,
  },
  renseigner: {
    consigne: "Le massothérapeute veut se renseigner rapidement, pendant ou avant un soin, sur le sujet ci-dessous (maladie, médicament, chirurgie, condition, sport). Réponds pour ADAPTER UN SOIN DE MASSOTHÉRAPIE, sans diagnostic et sans conseil sur la médication. Reste prudent : en cas de doute, recommande de s'abstenir ou de référer.",
    format: FormatInfo, max: 3000,
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    // 1) Seul un utilisateur connecté à TON projet peut appeler la fonction
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ erreur: "Non connecté." }, 401);

    // 2) Demande valide et de taille raisonnable
    const texte = await req.text();
    if (texte.length > 60000) return json({ erreur: "Demande trop volumineuse." }, 413);
    const { tache, donnees } = JSON.parse(texte);
    const t = TACHES[tache];
    if (!t) return json({ erreur: "Tâche inconnue." }, 400);

    // 3) Appel à Claude, réponse structurée (JSON validé)
    // Si la réponse est coupée (trop longue pour la limite), le JSON est incomplet : on réessaie une fois avec plus de place.
    const appeler = (max: number) => client.messages.parse({
      model: MODELE,
      max_tokens: max,
      system: REGLES,
      messages: [{ role: "user", content: `${t.consigne}\n\nDonnées :\n${JSON.stringify(donnees, null, 1)}` }],
      output_config: { format: zodOutputFormat(t.format) },
    });
    const plusDePlace = Math.min(t.max * 2, 16000);
    let reponse;
    try {
      reponse = await appeler(t.max);
      if (reponse.stop_reason === "max_tokens") reponse = await appeler(plusDePlace);
    } catch (e) {
      const coupee = e instanceof Error && /parse structured output|Unterminated|JSON/i.test(e.message);
      if (!coupee) throw e;
      reponse = await appeler(plusDePlace);
    }
    if (reponse.stop_reason === "refusal") return json({ erreur: "L'IA a refusé cette demande." }, 422);
    if (!reponse.parsed_output) return json({ erreur: "Réponse illisible, réessaie." }, 502);
    return json({ resultat: reponse.parsed_output, usage: reponse.usage, modele: MODELE });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ erreur: "Clé API Anthropic invalide (secret ANTHROPIC_API_KEY)." }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ erreur: "Trop de demandes, réessaie dans une minute." }, 429);
    if (e instanceof Anthropic.APIError) return json({ erreur: `Erreur de l'API Claude (${e.status}).` }, 502);
    return json({ erreur: "Erreur interne : " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
