# Komptes

Entrées, sorties, épargne et dépenses prévues, mois par mois. Appli web sans installation ni serveur.

## Mettre en ligne avec GitHub Pages

1. Crée un dépôt sur GitHub, puis envoie tous les fichiers de ce dossier à la racine du dépôt (`index.html` doit être au premier niveau, avec les dossiers `fonts` et `icons`).
2. Dans le dépôt : **Settings > Pages**.
3. Sous **Build and deployment**, choisis **Deploy from a branch**, la branche `main` et le dossier `/ (root)`, puis **Save**.
4. Après une à deux minutes, l'adresse de l'appli s'affiche sur cette même page.

## Synchroniser avec Google

La synchronisation utilise Firebase, un service de Google gratuit pour cet usage, sans carte bancaire. À faire une seule fois, sur ordinateur :

1. **Projet.** Ouvre https://console.firebase.google.com, connecte-toi avec ton compte Google et crée un projet (par exemple « Komptes »). Google Analytics et Gemini ne sont pas utiles : tu peux les refuser.
2. **Connexion Google.** Menu **Security > Authentication** (ou **Build > Authentication**), puis **Get started**. Dans l'onglet **Sign-in method**, active **Google**, choisis ton adresse e-mail d'assistance et enregistre.
3. **Adresse du site.** Toujours dans Authentication, onglet **Settings > Authorized domains**, ajoute `TON-PSEUDO.github.io` (sans `https://` ni le nom du dépôt).
4. **Base de données.** Menu **Databases & Storage > Firestore** (ou **Build > Firestore Database**), puis **Create database**. Choisis l'édition **Standard**, un lieu en Europe et le mode **production**.
5. **Règles.** Dans Firestore, onglet **Rules**, remplace tout par le contenu du fichier `firestore.rules`, puis **Publish**. Ce sont ces règles qui empêchent les autres de lire tes données.
6. **Clés du site.** Dans les paramètres du projet (roue dentée), section **Your apps**, ajoute une application web (icône `</>`), sans Firebase Hosting. Firebase affiche un bloc `firebaseConfig` : recopie ses valeurs dans `config.js`.
7. Envoie les fichiers sur GitHub, attends une à deux minutes, ouvre Komptes, puis **Réglages > Se connecter avec Google**. Fais de même sur tes autres appareils, avec le même compte.

Les valeurs de `config.js` peuvent être publiques. Si GitHub ou Google t'envoie une alerte de clé visible, c'est normal pour cette clé-là, tant qu'elle ne sert qu'à Firebase. N'active pas l'API Gemini sur cette clé.

Pour une mise à jour de Komptes, remplace tous les fichiers sauf `config.js`.

## Tes données

- **Sans compte Google :** elles restent dans le navigateur utilisé.
- **Avec un compte Google :** elles sont aussi enregistrées dans ton projet Firebase, chez Google. Rien n'est envoyé sur GitHub.
- Après une déconnexion, une copie reste dans le navigateur. Sur un ordinateur partagé, efface aussi les données du site.
- **Réglages > Exporter** crée une sauvegarde. N'ajoute pas ces fichiers (`komptes-….json`) au dépôt : ils contiennent tes montants.
