// 📨 Envoyer le questionnaire de santé (et les 2 consentements) à un client :
// 1) on crée un lien unique;  2) tu l'envoies par texto, courriel ou autre, en un toucher.
import { useEffect, useState } from 'react'
import { creerInvitation } from '../synchro/questionnaires.js'
import { enregistrerReglages, lireReglages } from '../donnees/reglages.js'
import { infosDuLieu } from '../donnees/infosLieux.js'
import { copierSignature, dateHeureRdv, lienGmail } from '../outils/courriel.js'

export default function EnvoyerQuestionnaire({ client, clientId, surRetour, surReconnecter }) {
  const [prenom, setPrenom] = useState(client?.prenom ?? '')
  const [telephone, setTelephone] = useState(client?.telephone ?? '')
  const [courriel, setCourriel] = useState(client?.courriel ?? '')
  const [invitation, setInvitation] = useState(null)
  const [erreur, setErreur] = useState('')
  const [reconnexion, setReconnexion] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [copie, setCopie] = useState(false)
  // Prochain rendez-vous (facultatif) : ajouté au message
  const [rdvDate, setRdvDate] = useState('')
  const [rdvHeure, setRdvHeure] = useState('')
  const [lieu, setLieu] = useState('')
  const [reglages, setReglages] = useState(null)

  useEffect(() => {
    lireReglages().then((r) => {
      setReglages(r)
      setLieu(r.lieuxRdv?.[0] ?? r.nomClinique ?? '')
    })
  }, [])
  const lieux = [...new Set([...(reglages?.lieuxRdv || []), reglages?.nomClinique].filter(Boolean))]

  async function creer() {
    setErreur('')
    setOccupe(true)
    try {
      setInvitation(await creerInvitation({ prenom, clientId }))
      // On retient le lieu (le dernier utilisé en premier) pour la prochaine fois
      if (lieu.trim() && reglages) await enregistrerReglages({ ...reglages, lieuxRdv: [lieu.trim(), ...lieux.filter((l) => l !== lieu.trim())].slice(0, 6) })
    } catch (e) {
      setErreur(e.message)
      setReconnexion(Boolean(e.reconnexion))
    }
    setOccupe(false)
  }

  const quand = dateHeureRdv(rdvDate, rdvHeure) // « le jeudi 17 décembre à 10 h 30 »
  const quandCourt = quand.replace(/^le /, '') // « jeudi 17 décembre à 10 h 30 » (minuscule, comme en français)
  const bonjour = `Bonjour${prenom.trim() ? ' ' + prenom.trim() : ''},`
  const r = reglages || {}
  const nomPro = r.nomTherapeute || invitation?.nomTherapeute || ''
  const signature = [
    nomPro,
    `Massothérapeute${r.numeroMembre ? `, membre du RMPQ (n° ${r.numeroMembre})` : ''}`,
    r.nomClinique,
    [r.telephonePro, r.courrielPro].filter(Boolean).join(' · '),
  ].filter(Boolean).join('\n')
  // « votre rendez-vous en massothérapie du jeudi 17 décembre à 10 h 30 » / « votre prochain rendez-vous en massothérapie »
  const leRdv = quand ? `votre rendez-vous en massothérapie du ${quandCourt}` : 'votre prochain rendez-vous en massothérapie'

  // TEXTO / MESSENGER : court, mais soigné
  const message = invitation && [
    bonjour,
    `En vue de ${leRdv}${lieu.trim() ? ` (${lieu.trim()})` : ''}, je vous invite à remplir votre questionnaire de santé en ligne. Cela ne prend qu'environ cinq minutes :`,
    invitation.lien,
    'Ce lien est personnel et sécurisé. Au plaisir de vous rencontrer!',
    `${nomPro}${nomPro ? ', massothérapeute' : ''}`,
  ].filter(Boolean).join('\n\n')

  // COURRIEL : présentation professionnelle, avec signature
  const courrielTexte = invitation && [
    bonjour,
    `En vue de ${leRdv}, je vous invite à remplir votre questionnaire de santé ainsi que les formulaires de consentement en ligne. Cela ne prend qu'environ cinq minutes et me permettra de préparer une séance adaptée à vos besoins.`,
    [quandCourt && `Date : ${quandCourt}`, lieu.trim() && `Lieu : ${lieu.trim()}`].filter(Boolean).join('\n'),
    `Questionnaire de santé :\n${invitation.lien}`,
    "Ce lien est personnel et sécurisé. Il demeure valide pendant 14 jours et ne peut être utilisé qu'une seule fois. Vos renseignements sont traités de façon confidentielle.",
    infosDuLieu(lieu, r.infosLieux, r.nomTherapeute), // accès, stationnement, réservation en ligne… (selon le lieu)
    "Pour toute question, n'hésitez pas à communiquer avec moi.",
    'Au plaisir de vous rencontrer,',
    signature,
  ].filter(Boolean).join('\n\n')
  // Sur PC : même courriel, mais la signature texte est remplacée par ta signature IMAGE
  const courrielSansSignature = courrielTexte && courrielTexte.slice(0, courrielTexte.lastIndexOf(signature)).trim()
  const [gmailOuvert, setGmailOuvert] = useState(false)
  async function ouvrirGmail() {
    let signatureCopiee = true
    try { await copierSignature() } catch { signatureCopiee = false }
    // Le courriel s'écrit tout seul dans Gmail; seule la signature image se colle (Gmail n'accepte pas d'image par un lien)
    const url = lienGmail({ de: reglages?.courrielPro, a: courriel.trim(), sujet, corps: signatureCopiee ? courrielSansSignature : courrielTexte })
    window.open(url, '_blank') // APRÈS la copie : ouvrir Gmail fait perdre le focus à l'app
    setGmailOuvert(true)
  }
  const sujet = quandCourt
    ? `Questionnaire de santé – Rendez-vous en massothérapie du ${quandCourt.split(' à ')[0]}`
    : 'Questionnaire de santé – Votre rendez-vous en massothérapie'
  const tel = telephone.replace(/[^\d+]/g, '')
  // Téléphone ou tablette? (sur PC, le lien « texto » n'a souvent rien pour l'ouvrir)
  const telephoneMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  async function partager() {
    try {
      await navigator.share({ title: sujet, text: message })
    } catch {
      /* partage annulé */
    }
  }
  async function copier() {
    await navigator.clipboard.writeText(message)
    setCopie(true)
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Envoyer le questionnaire</span>
      </header>
      <main className="contenu pile-cartes">
        {!invitation ? (
          <section className="carte">
            <h2>📨 Questionnaire + consentements</h2>
            <p className="info">
              Le client recevra un lien : il signe d'abord le consentement (Loi 25), remplit le questionnaire, puis signe le consentement au soin.
              Le lien est valide 14 jours et ne sert qu'une fois. Ses réponses arrivent chiffrées dans ton app.
            </p>
            {clientId && <p className="info">Mise à jour du dossier de <strong>{client.prenom} {client.nom}</strong>.</p>}
            <label className="champ">Prénom du client (pour le message)<input value={prenom} onChange={(e) => setPrenom(e.target.value)} /></label>
            <label className="champ">Cellulaire (facultatif)<input type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} /></label>
            <label className="champ">Courriel (facultatif)<input type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} /></label>
            <p className="sous-titre-carte">Prochain rendez-vous (facultatif, ajouté au message)</p>
            <div className="navigation">
              <label className="champ">Date<input type="date" value={rdvDate} onChange={(e) => setRdvDate(e.target.value)} /></label>
              <label className="champ">Heure<input type="time" step="900" value={rdvHeure} onChange={(e) => setRdvHeure(e.target.value)} /></label>
            </div>
            <label className="champ">Lieu
              <input list="lieux-rdv" value={lieu} placeholder="ex. Nado Alternative Santé" onChange={(e) => setLieu(e.target.value)} />
              <datalist id="lieux-rdv">{lieux.map((l) => <option key={l} value={l} />)}</datalist>
            </label>
            <p className="message" role="alert">{erreur}</p>
            {reconnexion && <button className="gros-bouton principal" onClick={surReconnecter}>🔑 Me connecter</button>}
            <button className="gros-bouton principal" disabled={occupe} onClick={creer}>{occupe ? 'Création du lien…' : 'Créer le lien'}</button>
          </section>
        ) : (
          <section className="carte">
            <h2>✅ Lien prêt — comment l'envoyer?</h2>
            <p className="texte-dictee">{message}</p>
            {telephoneMobile ? (
              <div className="liste-choix">
                <a className="gros-bouton principal" href={`sms:${tel}?body=${encodeURIComponent(message)}`}>💬 Texto</a>
                <a className="gros-bouton principal" href={`mailto:${courriel.trim()}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(courrielTexte)}`}>✉️ Courriel</a>
                {navigator.share && <button className="gros-bouton secondaire" onClick={partager}>📤 Autre (Messenger, WhatsApp…)</button>}
                <button className="gros-bouton secondaire" onClick={copier}>{copie ? '✓ Copié!' : '📋 Copier le message'}</button>
                {reglages?.courrielPro && <p className="info">✉️ Dans Gmail, vérifie que « De » est bien {reglages.courrielPro}.</p>}
              </div>
            ) : (
              <div className="liste-choix">
                {/* Sur PC : Gmail s'ouvre (destinataire + objet); le courriel mis en forme avec ta signature image est copié : Ctrl+V */}
                <button className="gros-bouton principal" onClick={ouvrirGmail}>✉️ Envoyer avec Gmail ({reglages?.courrielPro || 'compte pro'})</button>
                {gmailOuvert && <p className="alerte jaune">✒️ Ta signature est copiée : dans Gmail, place le curseur à la fin du message et fais <strong>Ctrl+V</strong>.</p>}
                <button className="gros-bouton secondaire" onClick={copier}>{copie ? '✓ Copié! Colle-le où tu veux (Ctrl+V)' : '📋 Copier le message'}</button>
                <a className="lien centre" href={`mailto:${courriel.trim()}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(courrielTexte)}`}>Ou avec ton logiciel de courriel</a>
                <p className="info">💬 Pour l'envoyer par texto, crée le lien depuis ton téléphone (le texto s'ouvre directement).</p>
              </div>
            )}
            <p className="info">Quand le client aura répondu, tu verras « 📥 Nouveau questionnaire reçu » sur l'accueil.</p>
          </section>
        )}
      </main>
    </div>
  )
}
