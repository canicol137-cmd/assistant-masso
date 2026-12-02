// Écran d'accueil : « Ton prochain petit pas ».
// Une seule action suggérée à la fois. Pour l'instant, il n'y a pas encore de
// vraie suggestion : elles arriveront avec les dépenses (Phase 2) et la suite.
export default function Accueil({ surVerrouiller }) {
  return (
    <div className="accueil">
      {/* Bandeau bleu marine avec le logo en blanc */}
      <header className="entete">
        <img className="logo-entete" src="logo-blanc.png" alt="C-A Nicol Massothérapie" />
        <button className="bouton-verrou" onClick={surVerrouiller} aria-label="Verrouiller l'app">
          🔒
        </button>
      </header>

      <main className="contenu">
        <section className="carte-pas">
          <p className="etiquette">— Ton prochain petit pas —</p>
          <p className="grand-emoji" aria-hidden="true">🎉</p>
          <h2>Ton app fonctionne&nbsp;!</h2>
          <p>Bientôt, ici : « Ajoute ta première dépense ». C'est la Phase 2.</p>
        </section>
      </main>
    </div>
  )
}
