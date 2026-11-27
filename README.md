# UMDC — Listen

La page Listen d'UMDC : le logo en gris pâle, puis deux boutons.

- **Listen** : une brume cellulaire coule jusqu'aux liens des plateformes, sur deux colonnes numérotées.
- **Join** : même geste, la brume s'étale sous un champ pour laisser son numéro de portable (inscription SMS).

Et un **backstage** (`/admin/`) pour modifier les liens et les textes, et voir les numéros.

- **Front** : Vite, JS sans framework. libphonenumber-js n'est chargé qu'à l'ouverture de « Join ».
- **API** : Node ≥ 22.13 + Express, base SQLite intégrée à Node (`node:sqlite`).

## Démarrer

```bash
npm install
npm run dev
```

- Site : <http://localhost:5173>
- Backstage : <http://localhost:5173/admin/> — mot de passe `umdc` en développement.

## Mettre en ligne

Sur un hébergement Node (VPS, Render, Railway, Fly…) :

```bash
npm ci
npm run build
cp .env.example .env    # puis mets un vrai ADMIN_PASSWORD dedans
npm start               # http://localhost:3000
```

| Variable | Rôle |
| --- | --- |
| `ADMIN_PASSWORD` | **Obligatoire en production.** Mot de passe du backstage. |
| `PORT` | Port d'écoute (3000 par défaut). |
| `DATA_DIR` | Dossier de la base (`data/` par défaut). **Doit être persistant** : c'est là que vivent les numéros. |
| `TRUST_PROXY` | `true` derrière un proxy (Nginx, Render…) pour que la limite d'essais se base sur la vraie IP. |

Sers le site en HTTPS : le cookie de session admin est `Secure` en production.
Sauvegarde : copier `DATA_DIR/umdc.sqlite`.

## Le backstage

| Onglet | Ce qu'on y fait |
| --- | --- |
| **Liens** | Ajouter, renommer, réordonner, retirer les plateformes sous « Listen » (le numéro suit l'ordre). |
| **Textes** | Les deux boutons (Listen, Join), le bouton d'envoi, la case de consentement, le message après inscription. |
| **Numéros** | Les numéros inscrits, recherche, suppression, export CSV, copie. |

`Ctrl/Cmd + S` enregistre. Rien ne change sur le site avant « Enregistrer ».

### Les numéros

Le pays (la Suisse par défaut) se choisit à gauche du champ. Le numéro est vérifié avec libphonenumber-js (seuls les vrais
numéros de portable passent, sur le site comme sur le serveur), rangé au format international (+41791234567). La case de
consentement est obligatoire et sa date est gardée ; un numéro déjà inscrit ne crée pas de doublon. Un pot de miel écarte
les robots et l'inscription est limitée à 10 essais par IP toutes les 10 minutes. Aucun SMS n'est envoyé automatiquement :
l'export CSV s'importe dans un outil d'envoi (Brevo, Twilio…).

## Structure

```
index.html            la page
admin/index.html      le backstage
src/site/             page : brume, tiroirs, formulaire (phone.js chargé à la demande)
src/admin/            backstage
src/shared/           jetons et composants du design system UMDC (backstage)
server/               API Express, SQLite, contenu par défaut
public/               logo, polices
```

Police : Condor Medium (licence commerciale à acquérir auprès de son créateur ; le fichier actuel vient de la version
d'essai). Le backstage utilise IBM Plex Mono (SIL OFL, licence dans `public/fonts/`).
