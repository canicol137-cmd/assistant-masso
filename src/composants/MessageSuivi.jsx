// 💬 Message de suivi au client : l'IA rédige des conseils à la maison tirés de la séance.
// Aucun nom n'est envoyé : l'IA écrit « {prenom} », remplacé ici, sur ton appareil.
// Tu relis et modifies le message avant de l'envoyer toi-même (texto, courriel ou copier).
import { useState } from 'react'
import { demanderIA, donneesSeance } from '../synchro/ia.js'
import { formaterCout } from '../donnees/usageIA.js'
import { lireReglages } from '../donnees/reglages.js'
import CoutEstime from './CoutEstime.jsx'
import { copierSignature, lienGmail } from '../outils/courriel.js'

const SUJET = 'Suivi de votre séance de massothérapie'

export default function MessageSuivi({ client, seance }) {
  const [message, setMessage] = useState('')
  const [etat, setEtat] = useState('')
  const [info, setInfo] = useState('')
  const [copie, setCopie] = useState(false)
  const [courrielPro, setCourrielPro] = useState('')
  const [signature, setSignature] = useState('')

  async function rediger() {
    setEtat('en-cours')
    setInfo('')
    try {
      const [{ resultat, coutCents }, reglages] = await Promise.all([demanderIA('conseils', donneesSeance(client, seance)), lireReglages()])
      const signature = [reglages.nomTherapeute, reglages.nomTherapeute ? 'Massothérapeute' : '', reglages.nomClinique, reglages.telephonePro].filter(Boolean).join('\n')
      setCourrielPro(reglages.courrielPro || '')
      setSignature(signature)
      setMessage(resultat.message.replaceAll('{prenom}', client.prenom || '') + (signature ? `\n\n${signature}` : ''))
      setInfo(`💲 ${formaterCout(coutCents)} (US) · Relis et modifie au besoin avant d'envoyer.`)
      setEtat('')
    } catch (e) {
      setInfo(e.message)
      setEtat('erreur')
    }
  }

  const [gmailOuvert, setGmailOuvert] = useState(false)
  async function ouvrirGmail() {
    const sansSignature = signature && message.trim().endsWith(signature) ? message.trim().slice(0, -signature.length).trim() : message
    let signatureCopiee = true
    try { await copierSignature() } catch { signatureCopiee = false }
    const url = lienGmail({ de: courrielPro, a: courriel, sujet: SUJET, corps: signatureCopiee ? sansSignature : message })
    window.open(url, '_blank') // APRÈS la copie : ouvrir Gmail fait perdre le focus à l'app
    setGmailOuvert(true)
  }

  async function copier() {
    await navigator.clipboard.writeText(message)
    setCopie(true)
    setTimeout(() => setCopie(false), 2500)
  }

  const tel = (client.telephone || '').replace(/[^\d+]/g, '')
  const courriel = (client.courriel || '').trim()
  const courrielPermis = courriel && client.consentCourriel !== false
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const corps = encodeURIComponent(message)

  return (
    <section className="carte carte-ia">
      {!message ? (
        <button className="gros-bouton principal" disabled={etat === 'en-cours'} onClick={rediger}>
          {etat === 'en-cours' ? 'Rédaction…' : '💬 Message de suivi au client'}
        </button>
      ) : null}
      {!message && <CoutEstime tache="conseils" />}
      {!message ? null : (
        <>
          <h2>💬 Message de suivi</h2>
          <textarea className="zone-dictee" rows={10} value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="liste-choix">
            {mobile && tel && <a className="gros-bouton principal" href={`sms:${tel}?body=${corps}`}>💬 Texto</a>}
            {courrielPermis && (mobile
              ? <a className="gros-bouton principal" href={`mailto:${courriel}?subject=${encodeURIComponent(SUJET)}&body=${corps}`}>✉️ Courriel</a>
              : <button className="gros-bouton principal" onClick={ouvrirGmail}>✉️ Envoyer avec Gmail ({courrielPro || 'compte pro'})</button>)}
            {gmailOuvert && <p className="alerte jaune">✒️ Ta signature est copiée : dans Gmail, place le curseur à la fin du message et fais <strong>Ctrl+V</strong>.</p>}
            <button className="gros-bouton secondaire" onClick={copier}>{copie ? '✓ Copié!' : '📋 Copier le message'}</button>
            <button className="lien centre" onClick={rediger} disabled={etat === 'en-cours'}>↻ Rédiger un autre message</button>
            <CoutEstime tache="conseils" />
          </div>
          {client.consentCourriel === false && <p className="info">Ce client a refusé les courriels : texto ou copier seulement.</p>}
        </>
      )}
      {info && <p className={etat === 'erreur' ? 'message' : 'cout-ia'}>{info}</p>}
    </section>
  )
}
