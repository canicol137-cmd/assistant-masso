// Écran du NIP : sert à CRÉER le NIP la première fois, puis à DÉVERROUILLER l'app.
import { useEffect, useRef, useState } from 'react'
import { creerNip, longueurNip, noterLongueurNip, verifierNip } from './nip.js'
import { NIP_LONGUEUR_MIN, NIP_LONGUEUR_MAX } from './parametres.js'

// Une touche qui réagit DÈS que le doigt touche l'écran (« pointerdown »),
// au lieu d'attendre que le doigt se relève (« click »). Le téléphone ne peut
// donc plus confondre deux touches rapides avec un double-tape, ni ignorer un
// toucher où le doigt a un peu glissé. Petite vibration = touche bien reçue.
function toucheRapide(action) {
  return {
    onPointerDown: (e) => {
      if (e.button !== 0) return
      e.preventDefault() // évite que le « click » qui suit compte une 2e fois
      navigator.vibrate?.(8)
      action()
    },
    // Clavier (Tab + Espace/Entrée sur la touche) : « click » sans pointeur (detail = 0)
    onClick: (e) => {
      if (e.detail === 0) action()
    },
  }
}

// mode = 'creer' ou 'deverrouiller'
// surSucces = fonction appelée quand c'est réussi
// surRecuperer = ouvrir l'écran « phrase secrète » (nouvel appareil ou NIP oublié)
export default function EcranNip({ mode, surSucces, surRecuperer }) {
  const [saisie, setSaisie] = useState('')
  const [premierNip, setPremierNip] = useState(null) // en mode 'creer' : le NIP tapé la 1re fois
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [echecs, setEchecs] = useState(0)
  const [appuyee, setAppuyee] = useState(null) // touche qui « s'allume » brièvement au toucher
  const minuterieAppui = useRef(null)

  // Titre selon l'étape
  let titre = 'Entre ton NIP'
  if (mode === 'creer') titre = premierNip === null ? 'Choisis ton NIP (4 à 6 chiffres)' : 'Retape ton NIP pour confirmer'

  // On part toujours de la valeur la plus récente (s => ...) : deux touches rapides
  // ne s'écrasent plus l'une l'autre (c'était la cause des chiffres « perdus » sur mobile).
  function ajouterChiffre(c) {
    setMessage('')
    setSaisie((s) => (s.length < NIP_LONGUEUR_MAX ? s + c : s))
  }
  const effacer = () => setSaisie((s) => s.slice(0, -1))

  // Clavier de l'ordinateur : chiffres (aussi ceux du pavé numérique), Retour arrière, Entrée
  useEffect(() => {
    function surTouche(e) {
      if (occupe || e.ctrlKey || e.altKey || e.metaKey) return
      if (/^[0-9]$/.test(e.key)) ajouterChiffre(e.key)
      else if (e.key === 'Backspace') effacer()
      else if (e.key === 'Enter') valider()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  })

  // Validation automatique : dès que le bon nombre de chiffres est tapé, pas besoin de OK
  const longueurAttendue = mode === 'creer' ? premierNip?.length ?? null : longueurNip()
  useEffect(() => {
    if (!occupe && longueurAttendue && saisie.length === longueurAttendue) valider()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saisie])

  async function valider() {
    if (occupe) return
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
        noterLongueurNip(saisie.length)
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
        {Array.from({ length: longueurAttendue || NIP_LONGUEUR_MAX }).map((_, i) => (
          <span key={i} className={i < saisie.length ? 'point plein' : 'point'} />
        ))}
      </div>

      <p className="message" role="alert">{occupe && !message ? 'Ouverture…' : message}</p>

      {/* Chaque touche occupe toute sa case (aucun espace « mort » entre les touches) :
          un toucher un peu à côté du rond compte quand même. */}
      <div className="clavier">
        {touches.map((t) => {
          const action = t === 'effacer' ? effacer : t === 'ok' ? valider : () => ajouterChiffre(t)
          return (
            <button
              key={t}
              className={'touche' + (t === 'effacer' ? ' secondaire' : t === 'ok' ? ' principale' : '') + (appuyee === t ? ' appuyee' : '')}
              disabled={occupe}
              aria-label={t === 'effacer' ? 'Effacer' : t === 'ok' ? 'OK' : t}
              {...toucheRapide(() => {
                setAppuyee(t)
                clearTimeout(minuterieAppui.current)
                minuterieAppui.current = setTimeout(() => setAppuyee(null), 140)
                action()
              })}
            >
              <span className="rond">{t === 'effacer' ? '⌫' : t === 'ok' ? 'OK' : t}</span>
            </button>
          )
        })}
      </div>

      <p className="version">Version {__VERSION_APP__}</p>

      {surRecuperer && (
        <button className="lien centre lien-bas" onClick={surRecuperer}>
          {mode === 'creer' ? 'Déjà utilisée sur un autre appareil? Retrouver mes données' : 'NIP oublié?'}
        </button>
      )}
    </main>
  )
}
