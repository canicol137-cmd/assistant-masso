// Un consentement à lire et à signer : le texte (qu'on peut faire défiler) + la signature.
import Signature from './Signature.jsx'

export default function BlocConsentement({ titre, texte, surSignature, children }) {
  return (
    <section className="carte">
      <h2>{titre}</h2>
      <div className="texte-consentement">
        {texte.split('\n').map((ligne, i) => (ligne.trim() ? <p key={i}>{ligne}</p> : null))}
      </div>
      {children}
      <p className="info">Signature du client (ou de son représentant légal) :</p>
      <Signature valeur={null} surChangement={surSignature} />
    </section>
  )
}
