// PDF à glisser dans Medexa : note de séance et questionnaire de santé.
// Le PDF est fabriqué SUR l'appareil (rien n'est envoyé en ligne), puis téléchargé.
// Ne contient JAMAIS la dictée brute ni les notes « À se rappeler » (personnelles).
import { QUESTIONS_SANTE, age } from '../donnees/questionnaire.js'
import { descriptionSoin } from '../donnees/manoeuvres.js'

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
  doc.text(`Client : ${propre(client.prenom)} ${propre(client.nom)} — né(e) le ${dateFr(client.dateNaissance)} (${age(client.dateNaissance)} ans)`, MARGE, y)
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
      doc.save(nomFichier)
    },
  }
}

// ---------- Note de séance ----------
export async function pdfSeance(client, s, reglages) {
  const e = await creerDocument('Note de séance — soin en massothérapie', client, reglages)
  e.section('Séance')
  e.ligne('Date', dateFr(s.date))
  e.ligne('Motif', s.raison)
  e.ligne('Durée', `${s.duree} min`)
  e.ligne('Stress', `avant ${s.avant.stress ?? '—'}/10, après ${s.apres.stress ?? '—'}/10`)
  e.ligne('Inconfort', `avant ${s.avant.inconfort ?? '—'}/10, après ${s.apres.inconfort ?? '—'}/10`)
  e.ligne('Zones à ne pas masser', s.avant.zonesAEviter || 'Aucune')
  e.ligne('Pression désirée', s.avant.pression)
  if (s.jour?.changement) e.ligne('Changement de santé', s.jour.changement)
  if (s.raison === 'Tensions musculaires') {
    e.section('Tensions musculaires')
    e.ligne('Zone prioritaire', s.tensions.zonePrioritaire)
    e.ligne('Depuis', [s.tensions.depuis, s.tensions.moment].filter(Boolean).join(' — '))
    e.ligne('Comment', s.tensions.commentArrive)
    e.ligne('Mouvements', s.tensions.mouvements)
    e.ligne('Zones connexes', s.tensions.zonesConnexes.filter(Boolean).join(', '))
  }
  e.section('Soins')
  e.paragraphe(s.descriptionSoin ?? descriptionSoin(s))
  e.section('Après la séance')
  e.ligne('Constatations', s.constatations)
  e.ligne('Commentaire du client', s.commentaireClient)
  e.ligne('Conseils', s.conseils.join(', '))
  e.ligne('Prochain rendez-vous', [s.prochainRdv.quand, s.prochainRdv.quoi].filter(Boolean).join(' — '))
  if (s.reference?.vers) e.ligne('Référence', [s.reference.vers, s.reference.raison].filter(Boolean).join(' — '))

  const etat = s.statut === 'validee' ? `Note validée le ${dateFr(s.valideeLe)}` : 'BROUILLON — note non validée'
  e.terminer(`${s.date}_${initiales(client)}_Seance.pdf`, `${etat} · ${reglages.nomTherapeute}`)
}

// ---------- Questionnaire de santé ----------
export async function pdfQuestionnaire(client, reglages) {
  const c = client
  const e = await creerDocument('Questionnaire de santé', c, reglages)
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
  e.ligne('Zones à ne pas masser', c.zonesAEviter || 'Aucune')
  e.ligne('Pression désirée', c.pression)
  if (c.inapte) e.ligne('Représentant légal', c.representant)

  e.section('Signatures')
  e.ligne('Questionnaire signé le', dateFr(c.questionnaireSigneLe))
  if (c.signatureQuestionnaire) await e.image(c.signatureQuestionnaire, 50, 18)
  e.ligne('Consentement Loi 25', c.consentements?.loi25 ? `signé le ${dateFr(c.consentements.loi25.signeLe)}` : 'non signé')
  e.ligne('Consentement au soin', c.consentements?.soin ? `signé le ${dateFr(c.consentements.soin.signeLe)}` : 'non signé')

  const date = (c.questionnaireSigneLe || new Date().toISOString()).slice(0, 10)
  e.terminer(`${date}_${initiales(c)}_Questionnaire.pdf`, `Questionnaire de santé · ${reglages.nomTherapeute}`)
}
