# Prépare le logo et les icônes de l'app à partir de ton logo original.
# Crée dans « public » : logo.png (bleu, fond transparent), logo-blanc.png,
# et les icônes (monogramme CA blanc sur fond bleu).
# Utilisation : npm run logo   (demande Python + la bibliothèque Pillow)
import sys
from PIL import Image, ImageOps
from collections import Counter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W, H = im.size
print("taille", W, H)
# couleur dominante non blanche
px = [p for p in im.get_flattened_data() if sum(p) < 400]
c = Counter(px).most_common(1)[0][0]
print("couleur", '#%02x%02x%02x' % c, c)
# masque : intensité de l'encre (0 = blanc, 255 = encre pleine)
gris = ImageOps.grayscale(im)
encre = gris.point(lambda v: 255 - v)
encre = encre.point(lambda v: 0 if v < 20 else min(255, int(v * 255 / 230)))
def couche(couleur, masque):
    img = Image.new("RGBA", masque.size, couleur + (255,))
    img.putalpha(masque)
    return img
# logo complet transparent, rogné
logo = couche(c, encre)
logo = logo.crop(logo.getbbox())
logo.save(f"{out}/logo.png")
# version blanche (pour fonds bleus)
couche((255,255,255), encre).crop(logo.getbbox() if False else encre.getbbox()).save(f"{out}/logo-blanc.png")
# monogramme CA : partie gauche (avant le N)
col = encre.crop((0, 0, int(W*0.38), H))
mono = col.crop(col.getbbox())
print("mono", mono.size)
def icone(taille, ratio, nom):
    fond = Image.new("RGBA", (taille, taille), c + (255,))
    m = mono.copy()
    s = ratio * taille / max(m.size)
    m = m.resize((int(m.size[0]*s), int(m.size[1]*s)), Image.LANCZOS)
    blanc = couche((255,255,255), m)
    fond.alpha_composite(blanc, ((taille - m.size[0])//2, (taille - m.size[1])//2))
    fond.convert("RGB").save(f"{out}/{nom}")
icone(192, 0.68, "icone-192.png")
icone(512, 0.68, "icone-512.png")
icone(512, 0.52, "icone-maskable-512.png")
icone(180, 0.68, "apple-touch-icon.png")
