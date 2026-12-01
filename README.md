# NEXORA Engineering — Site + Backend

Backend Node.js / Express relié au formulaire de contact du site.

## Fonctions incluses
- API `POST /api/contact` avec validation serveur
- Enregistrement persistant des demandes dans `backend/data/leads.json`
- Notification e-mail SMTP facultative
- Limitation des envois (8 requêtes / 15 minutes / adresse IP)
- En-têtes de sécurité Helmet, taille de requête limitée et champ anti-robot
- Référence unique pour chaque demande

## Prérequis
Installer Node.js 18 ou une version plus récente.

## Installation sous Windows / VS Code
1. Décompresser le dossier.
2. Ouvrir le dossier `NEXORA_Engineering_backend` dans VS Code.
3. Ouvrir le terminal intégré : **Terminal > Nouveau terminal**.
4. Installer les dépendances :

   ```bash
   npm install
   ```

5. Démarrer le serveur :

   ```bash
   npm start
   ```

6. Ouvrir dans le navigateur : http://127.0.0.1:3000

Ne pas ouvrir `index.html` directement avec un double-clic : le formulaire doit passer par le serveur.

## Configurer les notifications Gmail (facultatif)
1. Copier `.env.example` vers un nouveau fichier nommé `.env`.
2. Dans `.env`, renseigner `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`.
3. Renseigner `SMTP_USER` avec l'adresse Gmail d'envoi.
4. Renseigner `SMTP_PASS` avec un **mot de passe d'application Google** (pas le mot de passe normal du compte).
5. Vérifier `CONTACT_RECIPIENT` pour l'adresse qui doit recevoir les demandes.
6. Redémarrer le serveur.

Sans SMTP, le formulaire enregistre tout de même les demandes dans `backend/data/leads.json`. L'API confirme l'enregistrement mais aucune notification e-mail n'est envoyée.

## Vérification
- Ouvrir `http://127.0.0.1:3000/api/health` : l'API doit répondre `status: operational`.
- Envoyer une demande test depuis le formulaire.
- Vérifier qu'une nouvelle entrée apparaît dans `backend/data/leads.json`.

## Routes
- `GET /api/health` : état du service.
- `POST /api/contact` : enregistrement d'une demande.

## Important avant mise en ligne
Le fichier JSON convient à une première mise en service sur un seul serveur. Pour un trafic important ou plusieurs instances, migrer vers PostgreSQL ou MySQL, ajouter une authentification administrateur et sauvegarder les données régulièrement. Déployer derrière HTTPS et ne jamais publier le fichier `.env`.
