// Champ « Adresse » avec suggestions Google (Places API New).
// Le client tape « 123 rue Sai… » → une liste d'adresses réelles apparaît → il touche la sienne
// → adresse, ville et code postal se remplissent tout seuls.
// Seul le texte tapé dans CE champ est envoyé à Google (aucun autre renseignement).
// Sans clé Google configurée, c'est un champ normal.
import { useEffect, useRef, useState } from 'react'
import { CLE_GOOGLE } from '../synchro/config.js'

const URL_PLACES = 'https://places.googleapis.com/v1'

// Extrait adresse / ville / code postal des « composantes » d'une adresse Google
function decouper(composantes = []) {
  const trouve = (...types) => composantes.find((c) => types.some((t) => c.types.includes(t)))
  const numero = trouve('street_number')?.longText
  const rue = trouve('route')?.longText
  const unite = trouve('subpremise')?.longText
  return {
    adresse: [unite && `${unite}-`, numero, rue].filter(Boolean).join(' ').replace('- ', '-'),
    ville: (trouve('locality') || trouve('postal_town') || trouve('sublocality', 'sublocality_level_1') || trouve('administrative_area_level_3'))?.longText || '',
    codePostal: trouve('postal_code')?.longText?.toUpperCase() || '',
  }
}

export default function ChampAdresse({ libelle = 'Adresse', valeur, surChangement, surChoix }) {
  const [suggestions, setSuggestions] = useState([])
  const [ouvert, setOuvert] = useState(false)
  const session = useRef(crypto.randomUUID()) // regroupe les recherches d'une même adresse (facturation)
  const minuterie = useRef(null)
  const choisi = useRef(false)

  useEffect(() => {
    if (!CLE_GOOGLE || choisi.current || (valeur || '').trim().length < 4) {
      setSuggestions([])
      return
    }
    clearTimeout(minuterie.current)
    // On attend que le client arrête de taper (0,35 s) avant de demander à Google
    minuterie.current = setTimeout(async () => {
      try {
        const reponse = await fetch(`${URL_PLACES}/places:autocomplete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': CLE_GOOGLE },
          body: JSON.stringify({
            input: valeur,
            sessionToken: session.current,
            includedRegionCodes: ['ca'],
            languageCode: 'fr',
            locationBias: { circle: { center: { latitude: 46.81, longitude: -71.21 }, radius: 50000 } }, // près de Québec
          }),
        })
        const donnees = await reponse.json()
        setSuggestions((donnees.suggestions || []).map((s) => s.placePrediction).filter(Boolean).slice(0, 5))
        setOuvert(true)
      } catch {
        setSuggestions([]) // pas d'Internet ou service indisponible : le champ reste normal
      }
    }, 350)
    return () => clearTimeout(minuterie.current)
  }, [valeur])

  async function choisir(prediction) {
    setOuvert(false)
    setSuggestions([])
    choisi.current = true
    try {
      const reponse = await fetch(`${URL_PLACES}/places/${prediction.placeId}?sessionToken=${session.current}&languageCode=fr`, {
        headers: { 'X-Goog-Api-Key': CLE_GOOGLE, 'X-Goog-FieldMask': 'addressComponents' },
      })
      const lieu = await reponse.json()
      const morceaux = decouper(lieu.addressComponents)
      surChoix({ ...morceaux, adresse: morceaux.adresse || prediction.structuredFormat?.mainText?.text || prediction.text?.text })
    } catch {
      surChangement(prediction.structuredFormat?.mainText?.text || prediction.text?.text || valeur)
    }
    session.current = crypto.randomUUID() // nouvelle session pour une prochaine recherche
  }

  return (
    <label className="champ champ-adresse">
      {libelle}
      <input
        value={valeur ?? ''}
        autoComplete="off"
        placeholder={CLE_GOOGLE ? 'Commencez à taper : 123 rue…' : ''}
        onChange={(e) => {
          choisi.current = false
          surChangement(e.target.value)
        }}
        onBlur={() => setTimeout(() => setOuvert(false), 200)}
        onFocus={() => suggestions.length && setOuvert(true)}
      />
      {ouvert && suggestions.length > 0 && (
        <ul className="suggestions-adresse" role="listbox">
          {suggestions.map((p) => (
            <li key={p.placeId}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choisir(p)}>
                <strong>{p.structuredFormat?.mainText?.text || p.text?.text}</strong>
                <small>{p.structuredFormat?.secondaryText?.text}</small>
              </button>
            </li>
          ))}
          <li className="google">Suggestions fournies par Google</li>
        </ul>
      )}
    </label>
  )
}
