# Réservation en ligne pour salon de coiffure

Deux interfaces dans une même application :

- **Site public** (`/`) : présentation du salon, prestations, galerie, avis, réservation (`/reserver`) et page personnelle du rendez-vous (`/rdv/…`) pour le déplacer ou l'annuler.
- **Espace administrateur** (`/admin`) : tableau de bord, calendrier, disponibilités, prestations, clients, équipe, photos et avis, e-mails envoyés, paramètres.

Le salon « Coupe Franche », son équipe, ses clients et ses avis sont **fictifs**. Remplacez-les avant toute mise en ligne : publier de faux avis est interdit.

## Essayer la démo

Il faut Node.js 22 ou plus récent.

```bash
cd salon
npm install
npm run dev
```

Site : http://localhost:3000. Administration : http://localhost:3000/admin, avec `admin@coupefranche.example` et `demo-coupe-franche`.

Sans configuration, une base Postgres embarquée est créée dans `.data/` et remplie de données réalistes, placées autour de la date du jour. Les e-mails ne partent pas : ils sont lisibles dans « E-mails envoyés ». `npm run demo:reset` remet la démo à zéro (serveur arrêté).

## Mise en ligne

1. **Base de données.** Créez un projet [Supabase](https://supabase.com), puis copiez l'adresse « Transaction pooler » (menu Connect) dans `DATABASE_URL`.
2. **Variables.** Copiez `.env.example` en `.env.local` et remplissez `DATABASE_URL`, `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères minimum).
3. **Tables et premier compte.** Lancez `npm run db:seed -- --vierge` une fois. La commande crée les tables, un salon à personnaliser et votre compte, sans clients, rendez-vous ni avis fictifs (retirez `-- --vierge` pour les garder). Elle refuse de s'exécuter si un salon existe déjà.
4. **Hébergement.** Importez le dépôt dans Vercel avec `salon` comme « Root Directory ». Ajoutez `DATABASE_URL`, `APP_URL`, `CRON_SECRET` et les variables d'e-mail.
5. **Contenu.** Les illustrations de coiffures sont dessinées par `scripts/illustrations.mjs` ; vos photos les remplacent. Dans l'administration, remplacez les textes, photos, prestations, équipe et horaires par les vôtres, puis ajoutez de vrais avis.

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Base Postgres ou Supabase. Obligatoire sur Vercel. |
| `APP_URL` | Adresse publique, utilisée dans les liens des e-mails. |
| `CRON_SECRET` | Protège `/api/cron`, qui envoie les rappels. Chaîne aléatoire de 32 caractères. |
| `RESEND_API_KEY` et `EMAIL_FROM` | Envoi des e-mails par Resend (domaine vérifié). |
| `GMAIL_USER` et `GMAIL_APP_PASSWORD` | Autre possibilité : envoi par Gmail. |
| `ADMIN_EMAIL` et `ADMIN_PASSWORD` | Lus seulement par `db:seed` et `db:admin`. Inutiles sur Vercel. |

Mot de passe perdu : changez `ADMIN_PASSWORD`, puis lancez `npm run db:admin`.

Rappels : `vercel.json` appelle `/api/cron` tous les quarts d'heure. Avec un hébergement Node classique (`npm run build && npm start`), l'application s'en charge seule toutes les 5 minutes.

## Comment les doubles réservations sont empêchées

1. À la confirmation, le serveur verrouille l'agenda du coiffeur et recalcule les disponibilités sous ce verrou.
2. La base refuse elle-même deux rendez-vous qui se chevauchent pour un même coiffeur (contrainte d'exclusion `appointments_no_overlap`), quel que soit le chemin d'écriture. Des déclencheurs protègent aussi les créneaux bloqués.
3. Un double clic ou une nouvelle tentative réseau ne crée qu'un rendez-vous, grâce à un identifiant de demande.

Les écrans ouverts vérifient toutes les 4 secondes si le planning a changé et se mettent à jour.

## Organisation du code

| Dossier | Contenu |
|---|---|
| `app/(public)` | Site et parcours client |
| `app/admin` | Espace administrateur, protégé par session |
| `app/api` | Routes publiques, administrateur et tâche planifiée |
| `components` | Interface |
| `lib` | Règles métier : créneaux (`slots.ts`), réservations (`bookings.ts`), e-mails, authentification |
| `supabase/migrations` | Schéma SQL |
| `tests` | Créneaux, fuseaux horaires, réservations simultanées |

Ordre de priorité des disponibilités : absence, puis horaires exceptionnels, puis semaine type.

Les tables sont fermées à l'API publique de Supabase (RLS activé, aucune règle d'accès) : tout passe par le serveur.

## Vérifier

```bash
npm run typecheck
npm test
```

Pour jouer aussi les tests de réservation sur un vrai serveur Postgres, donnez une base **vide et jetable** dans `TEST_DATABASE_URL`.
