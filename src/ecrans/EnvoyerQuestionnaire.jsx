// 📨 Envoyer le questionnaire de santé (et les 2 consentements) à un client :
// 1) on crée un lien unique;  2) tu l'envoies par texto, courriel ou autre, en un toucher.
import { useState } from 'react'
import { creerInvitation } from '../synchro/questionnaires.js'

export default function EnvoyerQuestionnaire({ client, clientId, surRetour, surReconnecter }) {
  const [prenom, setPrenom] = useState(client?.prenom ?? '')
  const [telephone, setTelephone] = useState(client?.telephone ?? '')
  const [courriel, setCourriel] = useState(client?.courriel ?? '')
  const [invitation, setInvitation] = useState(null)
  const [erreur, setErreur] = useState('')
  const [reconnexion, setReconnexion] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [copie, setCopie] = useState(false)

  async function creer() {
    setErreur('')
    setOccupe(true)
    try {
      setInvitation(await creerInvitation({ prenom, clientId }))
    } catch (e) {
      setErreur(e.message)
      setReconnexion(Boolean(e.reconnexion))
    }
    setOccupe(false)
  }

  const message = invitation &&
    `Bonjour${prenom.trim() ? ' ' + prenom.trim() : ''}, voici le questionnaire de santé à remplir avant votre rendez-vous de massothérapie (environ 5 minutes, envoi sécurisé) : ${invitation.lien}\n\n${invitation.nomTherapeute}`
  const sujet = 'Questionnaire de santé avant votre massothérapie'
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
            <p className="message" role="alert">{erreur}</p>
            {reconnexion && <button className="gros-bouton principal" onClick={surReconnecter}>🔑 Me reconnecter</button>}
            <button className="gros-bouton principal" disabled={occupe} onClick={creer}>{occupe ? 'Création du lien…' : 'Créer le lien'}</button>
          </section>
        ) : (
          <section className="carte">
            <h2>✅ Lien prêt — comment l'envoyer?</h2>
            <p className="texte-dictee">{message}</p>
            {telephoneMobile ? (
              <div className="liste-choix">
                <a className="gros-bouton principal" href={`sms:${tel}?body=${encodeURIComponent(message)}`}>💬 Texto</a>
                <a className="gros-bouton principal" href={`mailto:${courriel.trim()}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(message)}`}>✉️ Courriel</a>
                {navigator.share && <button className="gros-bouton secondaire" onClick={partager}>📤 Autre (Messenger, WhatsApp…)</button>}
                <button className="gros-bouton secondaire" onClick={copier}>{copie ? '✓ Copié!' : '📋 Copier le message'}</button>
              </div>
            ) : (
              <div className="liste-choix">
                {/* Sur PC : Gmail s'ouvre dans le navigateur avec le message déjà écrit */}
                <a className="gros-bouton principal" target="_blank" rel="noreferrer"
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(courriel.trim())}&su=${encodeURIComponent(sujet)}&body=${encodeURIComponent(message)}`}>✉️ Envoyer avec Gmail</a>
                <button className="gros-bouton secondaire" onClick={copier}>{copie ? '✓ Copié! Colle-le où tu veux (Ctrl+V)' : '📋 Copier le message'}</button>
                <a className="lien centre" href={`mailto:${courriel.trim()}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(message)}`}>Ou avec ton logiciel de courriel</a>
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
