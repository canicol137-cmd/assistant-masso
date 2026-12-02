// Écran du NIP : sert à CRÉER le NIP la première fois, puis à DÉVERROUILLER l'app.
import { useState } from 'react'
import { creerNip, verifierNip } from './nip.js'
import { NIP_LONGUEUR_MIN, NIP_LONGUEUR_MAX } from './parametres.js'

// mode = 'creer' ou 'deverrouiller'
// surSucces = fonction appelée quand c'est réussi
// surRecuperer = ouvrir l'écran « phrase secrète » (nouvel appareil ou NIP oublié)
export default function EcranNip({ mode, surSucces, surRecuperer }) {
  const [saisie, setSaisie] = useState('')
  const [premierNip, setPremierNip] = useState(null) // en mode 'creer' : le NIP tapé la 1re fois
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [echecs, setEchecs] = useState(0)

  // Titre selon l'étape
  let titre = 'Entre ton NIP'
  if (mode === 'creer') titre = premierNip === null ? 'Choisis ton NIP (4 à 6 chiffres)' : 'Retape ton NIP pour confirmer'

  function ajouterChiffre(c) {
    setMessage('')
    if (saisie.length < NIP_LONGUEUR_MAX) setSaisie(saisie + c)
  }

  async function valider() {
    if (saisie.length < NIP_LONGUEUR_MIN) {
      setMessage(`Au moins ${NIP_LONGUEUR_MIN} chiffres.`)
      return
    }
    setOccupe(true)

    if (mode === 'creer') {
      if (premierNip === null) {
        // 1re fois : on garde le NIP en mémoire et on demande de le retaper
        setPremierNip(saisie)
        setSaisie('')
      } else if (saisie === premierNip) {
        await creerNip(saisie)
        await surSucces(saisie)
      } else {
        setMessage('Les deux NIP ne sont pas pareils. On recommence.')
        setPremierNip(null)
        setSaisie('')
      }
    } else {
      if (await verifierNip(saisie)) {
        await surSucces(saisie) // le NIP sert aussi à ouvrir le coffre chiffré
      } else {
        // Mauvais NIP : on attend un peu plus longtemps à chaque erreur
        const n = echecs + 1
        setEchecs(n)
        setSaisie('')
        setMessage('NIP incorrect.')
        await new Promise((r) => setTimeout(r, Math.min(n, 10) * 1000))
      }
    }
    setOccupe(false)
  }

  const touches = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'effacer', '0', 'ok']

  return (
    <main className="ecran-nip">
      <img className="logo-nip" src="logo.png" alt="C-A Nicol Massothérapie" />
      <p className="sous-titre">— Assistant Masso —</p>
      <p className="titre-nip">{titre}</p>

      {/* Petits points qui montrent combien de chiffres sont tapés */}
      <div className="points" aria-label={`${saisie.length} chiffres tapés`}>
        {Array.from({ length: NIP_LONGUEUR_MAX }).map((_, i) => (
          <span key={i} className={i < saisie.length ? 'point plein' : 'point'} />
        ))}
      </div>

      <p className="message" role="alert">{message}</p>

      <div className="clavier">
        {touches.map((t) => {
          if (t === 'effacer')
            return (
              <button key={t} className="touche secondaire" disabled={occupe} onClick={() => setSaisie(saisie.slice(0, -1))}>
                ⌫
              </button>
            )
          if (t === 'ok')
            return (
              <button key={t} className="touche principale" disabled={occupe} onClick={valider}>
                OK
              </button>
            )
          return (
            <button key={t} className="touche" disabled={occupe} onClick={() => ajouterChiffre(t)}>
              {t}
            </button>
          )
        })}
      </div>

      {surRecuperer && (
        <button className="lien centre lien-bas" onClick={surRecuperer}>
          {mode === 'creer' ? 'Déjà utilisée sur un autre appareil? Retrouver mes données' : 'NIP oublié?'}
        </button>
      )}
    </main>
  )
}
