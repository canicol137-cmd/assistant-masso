// 🧘 Massage de détente : la note = l'ORDRE des segments massés, selon la routine de base AMS
// (Volet Détente, chapitres 8 à 12 : manœuvres de chaque segment). Le détail des manœuvres
// est implicite (« routine de base AMS ») et reste consultable/affiché au besoin.
const BASE = ['effleurage général', 'effleurage en cercle (mains juxtaposées)', 'effleurage à mains alternées', 'effleurage en cercle (mains superposées)', 'effleurage en aller-retour', 'foulage général', 'drainage en bracelet']

export const SEGMENTS = {
  dos: { nom: 'Grand dos', position: 'procubitus', manoeuvres: ['effleurage général', 'effleurage en cercles (mains juxtaposées)', 'effleurage à mains alternées ½ dos', 'effleurage en ailes de papillon', 'effleurage en cercles (mains superposées)', 'effleurage en 8', 'aller-retour : flanc et trapèze supérieur', 'foulage général au demi-dos', 'faux pétrissage des PV', 'drainage en bracelet ouvert ½ dos'] },
  couProcubitus: { nom: 'Nuque', position: 'procubitus', manoeuvres: ['effleurage en cercles', 'aller-retour', 'pouces glissés', 'paumes en cercles', 'drainage du cervical', "foulage de séparation à l'occiput"] },
  cuissesPost: { nom: 'Cuisses postérieures', position: 'procubitus', manoeuvres: BASE },
  jambesPost: { nom: 'Jambes postérieures', position: 'procubitus', manoeuvres: BASE },
  piedsProcubitus: { nom: 'Pieds (semelle)', position: 'procubitus', manoeuvres: ['effleurage du talon', 'foulage de la semelle', 'drainage de la semelle à la paume'] },
  cuissesAnt: { nom: 'Cuisses antérieures', position: 'decubitus', manoeuvres: BASE },
  jambesAnt: { nom: 'Jambes antérieures', position: 'decubitus', manoeuvres: BASE },
  piedsDecubitus: { nom: 'Pieds', position: 'decubitus', manoeuvres: ['effleurage des malléoles en cercle', 'effleurage des interosseux', 'coiffe'] },
  bras: { nom: 'Bras et avant-bras', position: 'decubitus', manoeuvres: BASE },
  mains: { nom: 'Mains', position: 'decubitus', manoeuvres: ['effleurage de la paume en cercle', 'effleurage en éventail', 'effleurage des interosseux', 'foulage de la paume', 'drainage de la paume'] },
  epaules: { nom: 'Épaules et pectoraux', position: 'decubitus', manoeuvres: ['effleurages', 'foulage'] },
  cou: { nom: 'Cou et nuque', position: 'decubitus', manoeuvres: ['effleurage général', 'effleurage du cervical', 'effleurage du cervical en cercle', 'frictions glissées'] },
  visageTete: { nom: 'Visage et tête', position: 'decubitus', manoeuvres: ['grand effleurage', 'effleurages du visage (trois temps, frontal, arcades, cercles, cou-menton)', 'démêlage des cheveux', 'frictions du bout des doigts', 'pressions (globale, tempes)'] },
}

// Ordre habituel (procubitus → retournement → décubitus) et segments cochés par défaut
export const ORDRE = ['dos', 'couProcubitus', 'cuissesPost', 'jambesPost', 'piedsProcubitus', 'cuissesAnt', 'jambesAnt', 'piedsDecubitus', 'bras', 'mains', 'epaules', 'cou', 'visageTete']
export const PAR_DEFAUT = ['dos', 'cuissesPost', 'jambesPost', 'piedsProcubitus', 'cuissesAnt', 'jambesAnt', 'bras', 'epaules', 'cou']

export const nouvelleDetente = (segments = PAR_DEFAUT) => ({ segments: [...segments], details: false, particularites: '' })

// Le soin en tableau (même forme que les zones) : Procubitus puis Décubitus, segments numérotés dans l'ordre
export function structureDetente(s) {
  const d = s.detente
  const sections = []
  let n = 0
  for (const position of ['procubitus', 'decubitus']) {
    const lignes = d.segments.filter((k) => SEGMENTS[k]?.position === position).map((k) => {
      n += 1
      return { quoi: `${n}. ${SEGMENTS[k].nom}`, comment: d.details ? SEGMENTS[k].manoeuvres.join(' · ') : 'routine de base AMS' }
    })
    if (lignes.length) sections.push({ titre: position === 'procubitus' ? 'Procubitus' : 'Décubitus (après le retournement)', lignes })
  }
  if (d.particularites?.trim()) sections.push({ titre: 'Particularités', lignes: [{ quoi: 'Notes', comment: d.particularites.trim() }] })
  if (s.huilesEssentielles?.length || s.produits?.length)
    sections.push({ titre: 'Huiles et produits', lignes: [{ quoi: 'Produits', comment: [...(s.huilesEssentielles || []).map((h) => `HE ${h}`), ...(s.produits || [])].join(' · ') }] })
  return sections
}

// Version texte (gardée au dossier)
export function descriptionDetente(s) {
  const pro = s.detente.segments.filter((k) => SEGMENTS[k]?.position === 'procubitus').map((k) => SEGMENTS[k].nom.toLowerCase())
  const dec = s.detente.segments.filter((k) => SEGMENTS[k]?.position === 'decubitus').map((k) => SEGMENTS[k].nom.toLowerCase())
  return [
    `Massage de détente (routine de base AMS)${pro.length ? ` — procubitus : ${pro.join(', ')}` : ''}${dec.length ? `; retournement; décubitus : ${dec.join(', ')}` : ''}.`,
    s.detente.particularites?.trim() ? `Particularités : ${s.detente.particularites.trim()}` : '',
  ].filter(Boolean).join('\n')
}
