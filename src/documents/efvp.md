# Évaluation des facteurs relatifs à la vie privée (EFVP) — Assistant Masso

> **Brouillon préparé le 16 décembre 2026**, à valider par le responsable de la protection des renseignements personnels (RPRP). À reporter au besoin dans le **modèle de rapport de la Commission d'accès à l'information (CAI)** : https://cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/responsable-protection-renseignements-personnels-entreprise#EFVP
> Gabarit AMS : « 6. Évaluation relative à la protection de la vie privée » (boîte à outils Loi 25).

---

## 1. Le projet

| | |
|---|---|
| **Entreprise** | {nom}, massothérapeute (travailleur autonome), membre RMPQ |
| **RPRP** | {nom} |
| **Projet** | Assistant Masso : application personnelle (web, installée sur téléphone et PC) pour les dossiers clients, les notes de séance, les consentements, le questionnaire de santé en ligne et la comptabilité |
| **Pourquoi une EFVP** | Développement d'un système d'information qui contient des renseignements personnels et de santé, et communication de certains renseignements **à l'extérieur du Québec** (voir section 4) |
| **Mise en service** | Automne 2026 (développement par étapes) |

## 2. Renseignements personnels traités

| Catégorie | Exemples | Sensibilité |
|---|---|---|
| Identité et coordonnées des clients | nom, date de naissance, sexe, adresse, téléphone, courriel, contact d'urgence | moyenne |
| **Santé** | questionnaire de santé, alertes, médicaments, notes de séance, dictées, plans de soin | **élevée** |
| Consentements | consentement Loi 25, consentement au soin, signatures | moyenne |
| Finances de l'entreprise | revenus, dépenses, reçus, kilométrage, déclarations TPS/TVQ | faible (renseignements du thérapeute) |
| Rencontres | résumés Wispr (Revenu Québec, clinique, formation) — sans renseignements de clients (l'app avertit) | faible |

Finalités : tenue des dossiers exigée par le RMPQ, sécurité des soins (contre-indications), suivi du client, obligations fiscales. **Aucune** utilisation à des fins de statistiques, de recherche ou de promotion.

## 3. Comment l'app protège les renseignements

- **Chiffrement sur l'appareil** (AES-GCM 256 bits) : tout est chiffré avant d'être enregistré ou synchronisé. La clé est protégée par un **NIP** sur chaque appareil et par une **phrase secrète** (dérivée avec PBKDF2, 600 000 itérations).
- **Verrouillage automatique** après un délai choisi.
- **Rien n'est effacé** : chaque correction ajoute une version (historique, comme au papier).
- **Questionnaire en ligne** : les réponses du client sont chiffrées **dans son navigateur** avec la clé publique du thérapeute (RSA-OAEP 3072 + AES-GCM). Le lien est unique, valide 14 jours et ne sert qu'une fois.
- **IA** : seulement un **code pseudonyme** (ex. C-7K3P), l'âge, le sexe et le contenu clinique. Le nom, les coordonnées et la date de naissance ne sont **jamais** envoyés. L'app retire aussi le nom des textes libres.
- **Import Medexa** : l'identification est lue **sur l'appareil**; seule la partie santé, sans nom, est envoyée à l'IA.
- **Sauvegarde** : fichier encore chiffré, illisible sans la clé.
- **Registres Loi 25** dans l'app : incidents, plaintes, demandes d'accès et de rectification. **Portabilité** : export du dossier d'un client (JSON) + PDF.
- **Conservation** : 10 ans après le dernier soin, avec rappel; aucune destruction automatique.

## 4. Fournisseurs et lieux de traitement

| Service | Ce qu'il reçoit | Lieu | Protection | À vérifier |
|---|---|---|---|---|
| **Supabase** (synchronisation, questionnaire en ligne, intermédiaire IA) | Données **chiffrées** seulement (illisibles pour Supabase). Les invitations contiennent les coordonnées professionnelles du thérapeute. | Canada (projet créé dans la région Canada) | Chiffrement sur l'appareil; accès limité à ton compte (règles RLS); inscriptions fermées | Entente de traitement des données (DPA) de Supabase |
| **Anthropic** (IA Claude, via l'API) | Contenu clinique **pseudonymisé** (aucun nom ni coordonnées) | **Hors Québec** (États-Unis) | Pseudonymisation; clé API gardée dans Supabase | Conditions commerciales de l'API : durée de conservation des requêtes, non-utilisation pour l'entraînement |
| **Google** (suggestions d'adresses) | Ce qui est tapé dans le champ « Adresse » | **Hors Québec** | Seulement l'adresse; clé limitée au site et à ce service; mentionné dans le consentement | Conditions de Google Maps Platform |
| **Wispr Flow** (dictée vocale) | Ce que tu dictes (notes de séance, résumés) | **Hors Québec** (à confirmer) | Dicter **après** la séance, jamais pendant; **éviter de nommer le client** dans la dictée; historique de 30 jours | Politique de confidentialité de Wispr : lieu, conservation, entraînement |
| **GitHub Pages** (hébergement du code de l'app) | Le **code** seulement, plus l'image de signature et les infos publiques de la clinique. **Aucune** donnée de client. | Hors Québec | Dépôt public sans renseignement de client (vérifié à chaque publication) | — |
| **Gmail** (envoi du lien et du message de suivi) | Le prénom, le courriel du client et le texte du message (conseils de soin) | Hors Québec | Seulement si le client accepte les courriels (consentement); lien sans donnée de santé | — |
| **Medexa** (logiciel de la clinique) | PDF déposés au dossier (note de séance, questionnaire) | Selon la clinique | Consentement « tiers » du client | Qui a accès aux dossiers à la clinique (contrat) |

Le **consentement Loi 25** signé par le client mentionne la dictée vocale, l'IA sans nom, les suggestions d'adresses de Google, le dépôt dans Medexa et le traitement possible **hors Québec**.

## 5. Risques et mesures

| Risque | Probabilité | Gravité | Mesures en place | À faire |
|---|---|---|---|---|
| Téléphone perdu ou volé | moyenne | élevée | Données chiffrées, NIP, verrouillage automatique | Verrouillage du téléphone avec code ou empreinte |
| Oubli de la phrase secrète | moyenne | moyenne | Changement de phrase depuis un appareil déverrouillé; sauvegarde | Garder la phrase dans un gestionnaire de mots de passe |
| Accès non autorisé à Supabase | faible | faible | Données illisibles sans la clé; RLS | — |
| Renseignements identifiants envoyés à l'IA | faible | moyenne | Pseudonymisation automatique | Ne pas écrire le nom du client dans les champs libres « Me renseigner » |
| Dictée Wispr contenant le nom du client | moyenne | moyenne | Historique de 30 jours | Dicter « le client » plutôt que son nom |
| Courriel envoyé au mauvais client | faible | moyenne | Adresse reprise du dossier; message sans donnée de santé détaillée | Vérifier le destinataire; noter tout incident au registre |
| Perte des données (appareils et nuage) | faible | élevée | Synchronisation + sauvegarde chiffrée mensuelle | Ranger la sauvegarde hors de l'app (Google Drive) |
| Erreur de manipulation d'un document de test (ex. vrai dossier utilisé comme exemple) | faible | moyenne | Copies effacées; registre des incidents | Toujours utiliser un faux client pour les essais |

## 6. Conclusion

Les mesures en place (chiffrement sur l'appareil, pseudonymisation pour l'IA, consentement qui informe le client du traitement hors Québec, registres Loi 25) réduisent le risque à un niveau **acceptable**, **sous réserve** de vérifier les points « À vérifier » de la section 4, surtout les conditions d'**Anthropic** et de **Wispr Flow**.

**Prochaine révision :** à chaque nouveau service externe ajouté à l'app, ou au plus tard dans un an (décembre 2027).

