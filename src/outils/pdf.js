// PDF à glisser dans Medexa : note de séance et questionnaire de santé.
// Le PDF est fabriqué SUR l'appareil (rien n'est envoyé en ligne), puis téléchargé.
// Ne contient JAMAIS la dictée brute ni les notes « À se rappeler » (personnelles).
import { QUESTIONS_SANTE, age } from '../donnees/questionnaire.js'
import { structureSoin } from '../donnees/manoeuvres.js'
import { conseilsAvecDetails, lignesAnalyse } from '../donnees/seances.js'
import { NIVEAUX, calculerAlertes } from '../donnees/alertes.js'

const MARINE = [6, 32, 91]
const GRIS = [90, 101, 130]
const MARGE = 16
const LARGEUR = 210 - MARGE * 2

// Les polices de base du PDF ne connaissent pas les émojis ni certaines flèches
const propre = (t) =>
  String(t ?? '')
    .replace(/→/g, '->')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .trim()

const dateFr = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')
const initiales = (c) => `${(c.prenom || '?')[0]}${(c.nom || '?')[0]}`.toUpperCase()

// Réduit une image (logo, signature) et la convertit en JPEG sur fond blanc :
// le PDF reste léger (quelques dizaines de Ko au lieu de plusieurs Mo).
async function imageLegere(source, largeurMax) {
  const img = new Image()
  img.src = source
  await img.decode()
  const echelle = Math.min(1, largeurMax / img.width)
  const toile = document.createElement('canvas')
  toile.width = Math.round(img.width * echelle)
  toile.height = Math.round(img.height * echelle)
  const g = toile.getContext('2d')
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, toile.width, toile.height)
  g.drawImage(img, 0, 0, toile.width, toile.height)
  return { url: toile.toDataURL('image/jpeg', 0.85), largeur: toile.width, hauteur: toile.height }
}

// Petit « écrivain » qui gère la position verticale et les sauts de page
async function creerDocument(titre, client, reglages) {
  const { jsPDF } = await import('jspdf') // chargé seulement au besoin
  const doc = new jsPDF({ unit: 'mm', format: 'letter', compress: true })
  const hauteurPage = doc.internal.pageSize.getHeight()
  let y = MARGE

  // En-tête : logo + coordonnées professionnelles
  try {
    const logo = await imageLegere('logo.png', 700)
    const h = 18
    doc.addImage(logo.url, 'JPEG', MARGE, y, (logo.largeur / logo.hauteur) * h, h)
  } catch {
    /* pas de logo : on continue */
  }
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS)
  const coord = [
    propre(reglages.nomTherapeute),
    `Massothérapeute — membre RMPQ n° ${propre(reglages.numeroMembre)}`,
    propre(reglages.nomClinique),
    [reglages.courrielPro, reglages.telephonePro].filter(Boolean).map(propre).join(' · '),
  ].filter(Boolean)
  coord.forEach((l, i) => doc.text(l, 210 - MARGE, y + 4 + i * 4.2, { align: 'right' }))
  y += 24
  doc.setDrawColor(...MARINE).setLineWidth(0.6).line(MARGE, y, 210 - MARGE, y)
  y += 8

  doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...MARINE).text(propre(titre), MARGE, y)
  y += 7
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(30, 30, 30)
  if (client) doc.text(`Client : ${propre(client.prenom)} ${propre(client.nom)} — né(e) le ${dateFr(client.dateNaissance)} (${age(client.dateNaissance)} ans)`, MARGE, y)
  y += 8

  const place = (h) => {
    if (y + h > hauteurPage - MARGE - 8) {
      doc.addPage()
      y = MARGE
    }
  }

  return {
    doc,
    section(nom) {
      place(12)
      y += 2
      doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...MARINE).text(propre(nom).toUpperCase(), MARGE, y)
      y += 1.5
      doc.setDrawColor(200, 210, 230).setLineWidth(0.2).line(MARGE, y, 210 - MARGE, y)
      y += 5
    },
    ligne(libelle, valeur) {
      const v = propre(valeur) || '—'
      doc.setFontSize(9.5)
      const lignes = doc.splitTextToSize(v, LARGEUR - 50)
      doc.setFont('helvetica', 'bold')
      const etiquette = doc.splitTextToSize(propre(libelle), 45) // libellé long → sur 2 lignes
      const nb = Math.max(lignes.length, etiquette.length)
      place(nb * 4.4 + 1.5)
      doc.setTextColor(...GRIS).text(etiquette, MARGE, y)
      doc.setFont('helvetica', 'normal').setTextColor(30, 30, 30).text(lignes, MARGE + 48, y)
      y += nb * 4.4 + 1.5
    },
    // Comme « ligne », mais n'affiche rien si la valeur est vide (moins d'encombrement)
    ligneSi(libelle, valeur) {
      const v = Array.isArray(valeur) ? valeur.filter(Boolean).join(', ') : valeur
      if (v && String(v).trim()) this.ligne(libelle, v)
    },
    // Trois tuiles encadrées côte à côte : [titre, valeur, sous-titre]
    tuiles(liste) {
      place(20)
      const l = (LARGEUR - 8) / liste.length
      liste.forEach(([titre, valeur, sous], i) => {
        const x = MARGE + i * (l + 4)
        doc.setFillColor(240, 244, 251).setDrawColor(220, 228, 242).roundedRect(x, y, l, 17, 2.5, 2.5, 'FD')
        doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS).text(propre(titre).toUpperCase(), x + l / 2, y + 5, { align: 'center' })
        doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(...MARINE).text(propre(valeur), x + l / 2, y + 11, { align: 'center' })
        if (sous) doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS).text(propre(sous), x + l / 2, y + 15, { align: 'center' })
      })
      y += 22
    },
    // Le soin en tableau : sous-titre (PROCUBITUS…), puis catégorie en gras | manœuvres + « Où : … »
    tableauSoin(sections) {
      for (const sec of sections) {
        place(14)
        // Titre de zone bien visible : petite barre bleue + texte en gras
        doc.setFillColor(...MARINE).rect(MARGE, y - 3.3, 1.2, 4.4, 'F')
        doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...MARINE).text(propre(sec.titre), MARGE + 3, y)
        y += 6.5
        for (const l of sec.lignes) {
          doc.setFont('helvetica', 'normal').setFontSize(9.5)
          const comment = l.comment ? doc.splitTextToSize(propre(l.comment), LARGEUR - 50) : []
          doc.setFontSize(8.5)
          const ou = l.ou || l.cote ? doc.splitTextToSize('Où : ' + propre([l.ou, l.cote].filter(Boolean).join(' · ')), LARGEUR - 50) : []
          doc.setFont('helvetica', 'bold').setFontSize(9.5)
          const quoi = doc.splitTextToSize(propre(l.quoi), 45)
          const h = Math.max(quoi.length * 4.4, comment.length * 4.4 + ou.length * 4) + 3
          place(h + 1)
          doc.setDrawColor(225, 231, 243).setLineWidth(0.2).line(MARGE, y - 3.2, 210 - MARGE, y - 3.2)
          doc.setTextColor(...MARINE).text(quoi, MARGE, y)
          let yy = y
          if (comment.length) {
            doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(30, 30, 30).text(comment, MARGE + 48, yy)
            yy += comment.length * 4.4
          }
          if (ou.length) doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRIS).text(ou, MARGE + 48, yy)
          y += h
        }
        y += 2
      }
    },
    // Petit graphique d'évolution (0 à 10) : une courbe par série, points ronds ou carrés
    // series = [{ nom, couleur, forme: 'rond'|'carre', valeurs: [nombre|null] }], etiquettes = dates courtes
    graphique(titre, etiquettes, series) {
      const H = 34
      place(H + 16)
      doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...GRIS).text(propre(titre), MARGE, y)
      // Légende à droite
      let xl = 210 - MARGE
      for (const se of [...series].reverse()) {
        doc.setFont('helvetica', 'normal').setFontSize(8.5)
        const w = doc.getTextWidth(se.nom)
        xl -= w
        doc.setTextColor(30, 30, 30).text(se.nom, xl, y)
        xl -= 5
        doc.setDrawColor(...se.couleur).setFillColor(...se.couleur).setLineWidth(0.6).line(xl, y - 1.2, xl + 4, y - 1.2)
        if (se.forme === 'carre') doc.rect(xl + 1.2, y - 2.4, 1.6, 1.6, 'F')
        else doc.circle(xl + 2, y - 1.2, 0.9, 'F')
        xl -= 6
      }
      y += 4
      const x0 = MARGE + 8
      const largeur = LARGEUR - 12
      const yBas = y + H
      const px = (i) => x0 + (etiquettes.length === 1 ? largeur / 2 : (i * largeur) / (etiquettes.length - 1))
      const py = (v) => yBas - (v / 10) * H
      doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIS)
      for (const g of [0, 5, 10]) {
        doc.setDrawColor(225, 231, 243).setLineWidth(0.2).line(x0, py(g), x0 + largeur, py(g))
        doc.text(String(g), x0 - 3, py(g) + 1, { align: 'right' })
      }
      etiquettes.forEach((t, i) => doc.text(propre(t), px(i), yBas + 4.5, { align: 'center' }))
      for (const se of series) {
        doc.setDrawColor(...se.couleur).setFillColor(...se.couleur).setLineWidth(0.7)
        let prec = null
        se.valeurs.forEach((v, i) => {
          if (v === null || v === undefined) return
          if (prec) doc.line(px(prec.i), py(prec.v), px(i), py(v))
          prec = { i, v }
        })
        se.valeurs.forEach((v, i) => {
          if (v === null || v === undefined) return
          if (se.forme === 'carre') doc.rect(px(i) - 1.1, py(v) - 1.1, 2.2, 2.2, 'F')
          else doc.circle(px(i), py(v), 1.2, 'F')
        })
      }
      y = yBas + 10
    },
    // Texte en pleine largeur (la description du soin), un paragraphe par ligne
    paragraphe(texte) {
      doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(30, 30, 30)
      for (const p of propre(texte || '—').split('\n')) {
        const lignes = doc.splitTextToSize(p, LARGEUR)
        place(lignes.length * 4.4 + 2)
        doc.text(lignes, MARGE, y)
        y += lignes.length * 4.4 + 2
      }
    },
    async image(dataUrl, largeur, hauteur) {
      place(hauteur + 2)
      const img = await imageLegere(dataUrl, 500)
      doc.addImage(img.url, 'JPEG', MARGE + 48, y - 2, largeur, hauteur)
      y += hauteur + 2
    },
    terminer(nomFichier, piedDePage) {
      const n = doc.getNumberOfPages()
      for (let i = 1; i <= n; i++) {
        doc.setPage(i)
        doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS)
        doc.text(`${propre(piedDePage)} — page ${i} de ${n}`, 105, hauteurPage - 8, { align: 'center' })
      }
      // On ne télécharge plus automatiquement : on retourne le PDF, l'écran décide
      // (le montrer dans la visionneuse, ou le télécharger pour Medexa).
      return { blob: doc.output('blob'), nom: nomFichier, telecharger: () => doc.save(nomFichier) }
    },
  }
}

// ---------- Note de séance ----------
// Lisible en 10 secondes : tuiles (motif, stress, inconfort) → avant → soin en tableau → après.
// Seules les informations remplies sont imprimées.
// Évolution depuis la séance précédente, ex. « Stress 7 → 4 (−3) · Inconfort 6 → 6 (stable) »
function evolution(prec, s) {
  const comparer = (nom, a, b) => {
    if (a === null || a === undefined || b === null || b === undefined) return null
    const d = b - a
    return `${nom} ${a} > ${b} (${d === 0 ? 'stable' : d > 0 ? '+' + d : '-' + Math.abs(d)})`
  }
  return [comparer('Stress', prec.avant?.stress, s.avant?.stress), comparer('Inconfort', prec.avant?.inconfort, s.avant?.inconfort)].filter(Boolean).join(' · ')
}

// historique = toutes les séances du client (n'importe quel ordre); sert au graphique et à l'évolution
export async function pdfSeance(client, s, reglages, historique = []) {
  const e = await creerDocument(`Note de séance — ${dateFr(s.date)}`, client, reglages)
  // Séances jusqu'à celle-ci (incluse), en ordre chronologique, les 8 dernières
  const cle = (x) => `${x.date}|${x.enregistreLe || ''}`
  const avant = historique
    .filter((x) => x.id !== s.id && cle(x) < cle(s))
    .sort((a, b) => cle(a).localeCompare(cle(b)))
  const serie = [...avant, s].slice(-8)
  const precedente = avant.at(-1)
  const score = (a, b) => `${a ?? '—'}  >  ${b ?? '—'}`
  e.tuiles([
    ['Motif', s.raison || '—', `${s.duree} min`],
    ['Stress /10', score(s.avant.stress, s.apres.stress), 'avant  >  après'],
    ['Inconfort /10', score(s.avant.inconfort, s.apres.inconfort), 'avant  >  après'],
  ])
  // Évolution : graphique dès 2 séances, et la comparaison avec la séance précédente
  if (precedente) {
    e.section('Évolution')
    const delta = evolution(precedente, s)
    e.ligne('Depuis la dernière séance', `${dateFr(precedente.date)}${delta ? ' : ' + delta : ''} (scores avant la séance)`)
    if (serie.length >= 2) {
      const court = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })
      e.graphique(`Scores avant la séance — ${serie.length} dernières séances`, serie.map((x) => court(x.date)), [
        { nom: 'Stress', couleur: [6, 32, 91], forme: 'rond', valeurs: serie.map((x) => x.avant?.stress ?? null) },
        { nom: 'Inconfort', couleur: [214, 120, 40], forme: 'carre', valeurs: serie.map((x) => x.avant?.inconfort ?? null) },
      ])
    }
  }
  const t = s.tensions || {}
  e.section('Avant le soin')
  e.ligne('Zones à ne pas masser', s.avant.zonesAEviter || 'Aucune')
  e.ligneSi('Pression désirée', s.avant.pression)
  e.ligneSi('Changement de santé', s.jour?.changement)
  // Analyse avant le soin (anamnèse, observation, tests, palpation, hypothèse)
  const analyse = lignesAnalyse({ ...s, tensions: t })
  if (analyse.length) {
    e.section('Analyse')
    for (const [libelle, valeur] of analyse) e.ligne(libelle, valeur)
  }
  if (s.noteIA?.abregee) {
    e.section('Note (abrégée)')
    e.paragraphe(s.noteIA.abregee)
  }
  e.section('Le soin')
  e.tableauSoin(s.soinStructure ?? structureSoin(s))
  const apres = [s.constatations, s.commentaireClient, s.apres?.retest, s.conseils?.length, s.prochainRdv?.quand, s.prochainRdv?.quoi, s.reference?.vers]
  if (apres.some(Boolean)) e.section('Après le soin')
  e.ligneSi('Constatations', s.constatations)
  e.ligneSi('Commentaire du client', s.commentaireClient)
  e.ligneSi('Retest après le soin', s.apres?.retest)
  e.ligneSi('Conseils', conseilsAvecDetails(s))
  e.ligneSi('Prochain rendez-vous', [s.prochainRdv.quand, s.prochainRdv.quoi].filter(Boolean).join(' — '))
  if (s.reference?.vers) e.ligne('Référence', [s.reference.vers, s.reference.raison].filter(Boolean).join(' — '))

  // Plan de soin enregistré au dossier (étape 7 du protocole MOST)
  const plan = client.planSoin
  if (plan?.enregistre) {
    e.section(plan.typePlan || 'Plan de soin')
    e.ligneSi('Objectifs', (plan.objectifs || []).join(' · '))
    e.ligneSi('Fréquence', plan.frequence)
    e.ligneSi('Techniques prévues', (plan.techniques || []).join(' · '))
    e.ligneSi('Réévaluation', plan.reevaluation)
  }

  const etat = s.statut === 'validee' ? `Note validée le ${dateFr(s.valideeLe)}` : 'BROUILLON — note non validée'
  return e.terminer(`${s.date}_${initiales(client)}_Seance.pdf`, `${etat} · ${reglages.nomTherapeute}`)
}

// ---------- Questionnaire de santé ----------
export async function pdfQuestionnaire(client, reglages) {
  const c = client
  // Pensé pour Medexa : titre et nom de fichier faciles à retrouver, et un résumé
  // « En bref » en premier pour la secrétaire et les autres professionnels de la clinique.
  const e = await creerDocument('Dossier Massothérapie — Questionnaire de santé', c, reglages)
  const alertes = calculerAlertes(c).filter((a) => a.niveau !== 'obligatoire') // (consentements : vus plus bas)
  const ouis = QUESTIONS_SANTE.filter((q) => c.sante?.[q.id]?.oui === true)
  e.section("En bref pour l'équipe")
  e.ligne('Motif', c.motif)
  e.ligne('Conditions de santé', ouis.length ? ouis.map((q) => q.texte + (c.sante[q.id].precision ? ` (${c.sante[q.id].precision})` : '')).join(' · ') : 'Aucune déclarée')
  e.ligne('Précautions', alertes.length ? alertes.map((a) => `${NIVEAUX[a.niveau].titre} : ${a.texte}`).join(' · ') : 'Aucune')
  e.ligne('Zones à ne pas masser', c.zonesAEviter == null ? 'À confirmer' : c.zonesAEviter || 'Aucune')

  e.section('Identité et coordonnées')
  e.ligne('Sexe', c.sexe)
  e.ligne('Adresse', [c.adresse, c.ville, c.codePostal].filter(Boolean).join(', '))
  e.ligne('Téléphone', c.telephone)
  e.ligne('Courriel', `${c.courriel || '—'}${c.consentCourriel === true ? ' (accepte les courriels)' : c.consentCourriel === false ? ' (refuse les courriels)' : ''}`)
  e.ligne('Occupation', c.occupation)
  e.ligne('Loisirs et sports', c.loisirsListe?.length ? c.loisirsListe.map((l) => `${l.nom}${l.frequence ? ` (${l.frequence.toLowerCase()})` : ''}`).join(', ') : [c.loisirs, c.loisirsFrequence].filter(Boolean).join(' — '))
  e.ligne('Référé par', c.referePar)
  e.ligne('1er massage suédois', c.premierMassage === true ? 'Oui' : c.premierMassage === false ? 'Non' : '—')

  e.section('État de santé')
  for (const q of QUESTIONS_SANTE) {
    const r = c.sante?.[q.id]
    let v = r?.oui === true ? 'Oui' : r?.oui === false ? 'Non' : '—'
    if (r?.oui) {
      const coches = (q.details || []).filter((d) => r.details?.[d.id]).map((d) => d.texte)
      v += [coches.join(', '), r.precision, r.nombre ? `${r.nombre} semaines` : ''].filter(Boolean).map((x) => ` — ${x}`).join('')
    }
    e.ligne(q.texte, v)
  }

  e.section('Motif et préférences')
  e.ligne('Motif de consultation', c.motif)
  e.ligne('Objectifs', c.objectifs)
  e.ligneSi('Évaluation de la douleur', c.notesMedexa)
  e.ligne('Pression désirée', c.pression)
  if (c.inapte) e.ligne('Représentant légal', c.representant)

  e.section('Signatures')
  e.ligne('Questionnaire signé le', dateFr(c.questionnaireSigneLe))
  if (c.signatureQuestionnaire) await e.image(c.signatureQuestionnaire, 50, 18)
  e.ligne('Consentement Loi 25', c.consentements?.loi25 ? `signé le ${dateFr(c.consentements.loi25.signeLe)}` : 'non signé')
  e.ligne('Consentement au soin', c.consentements?.soin ? `signé le ${dateFr(c.consentements.soin.signeLe)}` : 'non signé')

  const date = (c.questionnaireSigneLe || new Date().toISOString()).slice(0, 10)
  const fichier = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-|-$/g, '')
  return e.terminer(`${fichier(c.nom).toUpperCase()}_${fichier(c.prenom)}_Questionnaire-sante-Massotherapie_${date}.pdf`, `Dossier Massothérapie — Questionnaire de santé · ${reglages.nomTherapeute}`)
}

// ---------- Rapport annuel (TP-80) pour toi ou ton comptable ----------
export async function pdfRapportAnnuel(r, reglages) {
  const $ = (c) => `${((c || 0) / 100).toFixed(2).replace('.', ',')} $`
  const e = await creerDocument(`Rapport annuel ${r.annee} — revenus et dépenses d'entreprise`, null, reglages)
  e.section('Revenus (TP-80)')
  e.ligne('110 Honoraires (taxes incluses)', $(r.l110))
  e.ligne('114 TPS/TVQ incluses', $(r.l114))
  e.ligne('120 Revenus sans taxes', $(r.l120))
  e.section('Dépenses (TP-80, sans la TPS/TVQ récupérée)')
  for (const l of r.lignes.filter((x) => x.cents)) e.ligne(`${l.ligne} ${l.nom}`, $(l.cents) + (l.aConfirmer ? ` (${l.aConfirmer})` : ''))
  e.ligne('Total des dépenses', $(r.totalDepenses))
  if (r.vehiculeBrut) e.ligne('Véhicule (détail)', `${$(r.vehiculeBrut)} × ${r.pctVehicule != null ? `${r.pctVehicule} % d'usage d'affaires` : '% d\'affaires inconnu (odomètre manquant)'}`)
  e.section('Résultat')
  e.ligne('Bénéfice net estimé', $(r.beneficeNet))
  if (r.exclues.length) e.ligne('Non déduites', r.exclues.map((d) => `${d.date} ${d.fournisseur || ''} ${$(d.montantCents)}`).join(' · '))
  e.section('Hypothèses à valider avec un comptable')
  e.paragraphe([
    'Méthode régulière de TPS/TVQ (taxes récupérées en CTI/RTI, donc exclues des dépenses).',
    'Ligne 232 : inclut les frais de location retenus par la clinique.',
    'Ligne 218 : partie déductible des repas à confirmer. Ligne 240 : amortissement à calculer.',
    'Fédéral (T2125) : mêmes montants par catégorie, numéros de ligne à confirmer.',
  ].join('\n'))
  return e.terminer(`Rapport-annuel-${r.annee}.pdf`, `Rapport annuel ${r.annee} · ${reglages.nomTherapeute}`)
}
