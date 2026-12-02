// Rapetisse une photo de reçu avant de la ranger (prend moins de place,
// reste bien lisible). Les PDF sont gardés tels quels.
export async function preparerFichierRecu(fichier) {
  if (!fichier.type.startsWith('image/')) return fichier
  const image = await createImageBitmap(fichier)
  const echelle = Math.min(1, 1600 / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height)
  return new Promise((ok) => toile.toBlob(ok, 'image/jpeg', 0.8))
}
