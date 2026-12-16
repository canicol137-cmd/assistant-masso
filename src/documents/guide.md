# Guide de l'Assistant Masso

Adresse : https://canicol137-cmd.github.io/assistant-masso/ (installée sur ton téléphone et ton PC).
Mise à jour : ferme et rouvre l'app.

---

## 1. Ouvrir l'app
- **NIP** à chaque ouverture (ou après le délai de verrouillage choisi dans ⚙️ Réglages).
- **NIP oublié ou nouvel appareil** : « NIP oublié? » → courriel du compte + **phrase secrète** → nouveau NIP.
- **Phrase secrète oubliée** : la changer depuis un appareil déjà déverrouillé (⚙️ Réglages → 🔑 Changer ma phrase secrète).
- **« Synchronisation en pause »** : touche « Me reconnecter ».

## 2. L'accueil : « Ton prochain petit pas »
Une seule action à la fois, par ordre d'importance : questionnaire reçu, note à valider, déclaration TPS/TVQ, échéance fiscale, virements à faire, reçu manquant, résumés Wispr, sauvegarde du mois.

## 3. Clients
- **+ Nouveau client** : ✍️ le remplir avec le client · 📨 lui envoyer le lien du questionnaire · 📄 importer de Medexa.
- **Fiche client** : alertes de sécurité en haut, ❓ « À confirmer au prochain rendez-vous », ⚡ Brief avant la séance, 🧭 Plan de soin, 🔎 Me renseigner, consentements, PDF du questionnaire, 📦 exporter son dossier.
- **Envoyer le questionnaire** : prénom, cellulaire ou courriel, date/heure/lieu du rendez-vous. Pour Nado, l'accès et la réservation en ligne s'ajoutent tout seuls. Sur PC : « Envoyer avec Gmail », puis **Ctrl+V à la fin** pour ta signature.

## 4. Une séance
1. **Avant** : motif, stress et inconfort, zones à éviter, pression.
2. **Dictée** (après la séance, jamais pendant; dis « le client », pas son nom) → ✨ « Remplir les cases à partir de ma dictée ».
3. **Soins** par zones, dans l'ordre (grand dos → prioritaire → connexes). Catégorie « Thérapie myofasciale » disponible.
4. **Après** : scores, constatations, conseils, prochain rendez-vous.
5. **Valider** : ✨ rédiger la note avec l'IA, relire, valider. Une note validée se corrige, mais l'historique reste.
- Dans la séance validée : 👁️ PDF pour Medexa, 💬 message de suivi au client.

## 5. Argent
- **+ Revenu** : virement de la clinique (nombre de rendez-vous) ou ailleurs. Ensuite, deux virements : ① entreprise → perso, ② perso → « Taxes et impôts masso ».
- **📋 Tableau de répartition** (Mes revenus) : combien virer pour 1 à 24 rendez-vous.
- **+ Dépense** : photo du reçu, catégorie (= ligne du TP-80). Garde les reçus 6 ans.
- **🧾 TPS/TVQ** : chaque trimestre, 5 étapes → montants à recopier. Méthode régulière (à confirmer).
- **🚗 Kilométrage** : chaque trajet d'affaires; odomètre au 1er janvier et au 31 décembre.
- **📊 Rapport annuel** : TP-80 ligne par ligne + PDF pour le comptable. Échéances : **30 avril** (payer) et **15 juin** (produire).

## 6. Autres
- **🎙️ Mes rencontres** : coller les résumés Wispr (Wispr les efface après 30 jours).
- **Coût de l'IA** : affiché sous chaque bouton ✨ (estimation) et après chaque demande; total du mois dans ⚙️ Réglages.

## 7. Loi 25 et sécurité (⚙️ Réglages)
- **🔐 Loi 25** : tu es le responsable. Registres des incidents, des plaintes et des demandes d'accès. Conservation : 10 ans après le dernier soin (l'app te prévient, elle ne détruit rien).
- **💾 Sauvegarde** : chaque mois, télécharge le fichier chiffré et range-le dans Google Drive. Restaurer = ajouter ce qui manque.
- **EFVP** : ⚙️ Réglages → 📚 Documents → EFVP (coche les points vérifiés et signe). À revoir à chaque nouveau service ou chaque année.
- **Incident** (téléphone perdu, courriel au mauvais client…) : note-le dans le registre des incidents; si le risque est sérieux, avise la Commission d'accès à l'information et la personne.

## 8. Ce qui reste à valider
- Avec un comptable : méthode TPS/TVQ (régulière ou rapide), repas (218), amortissement (240), T2125, ligne 232 pour la clinique.
- Avec le RMPQ : durée de conservation (10 ans AMS vs 5 ans RMPQ).
- Avec la clinique : qui a accès aux dossiers dans Medexa (contrat).
- EFVP : conditions d'Anthropic et de Wispr Flow (lieu, conservation, entraînement).

## 9. Pour un développeur (plus tard)
Code : dépôt GitHub `canicol137-cmd/assistant-masso` (dossier `app/`, React + Vite). Publication automatique à chaque envoi sur `main`. Fonction IA : Supabase → Edge Functions → `assistant-ia` (code dans `app/supabase/functions/assistant-ia/index.ts`, à recopier puis « Deploy »). Les règles métier sont dans `REFERENCES_assistant_masso.md`.
