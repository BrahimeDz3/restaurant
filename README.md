# Restaurant — gestion de l'approvisionnement à l'encaissement

[![CI/CD](https://github.com/BrahimeDz3/restaurant/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/BrahimeDz3/restaurant/actions/workflows/ci-cd.yml)

Mini-projet du module DevOps (Université de Béjaïa, 2026–2027), thème 18 : application web pour un restaurant.
L'application relie ce qui est acheté, ce qui est cuisiné et ce qui est vendu pour connaître la marge réelle de chaque plat.

**Équipe :** Bouchallal Brahim · Belala Tifane · Amrouche Anes

## Lancer l'application en une commande

Prérequis : Docker et Docker Compose.

```bash
curl -O https://raw.githubusercontent.com/BrahimeDz3/restaurant/main/docker-compose.yml
DEMO_PASSWORD=Demo2026 docker compose up -d
```

Puis ouvrir :

| Adresse                        | Rôle                             |
| ------------------------------ | -------------------------------- |
| http://localhost:3000          | Application                      |
| http://localhost:3000/api-docs | Documentation de l'API (Swagger) |
| http://localhost:3000/health   | Contrôle de santé                |
| http://localhost:3000/metrics  | Indicateurs Prometheus           |

Comptes de démonstration (mot de passe = valeur de `DEMO_PASSWORD`) : `admin@demo.dz`, `gerant@demo.dz`, `achats@demo.dz`, `chef@demo.dz`, `caisse@demo.dz`.

Les migrations et les données de démonstration sont appliquées automatiquement au démarrage.

### Variables d'environnement

| Variable                                              | Obligatoire   | Description                                                     |
| ----------------------------------------------------- | ------------- | --------------------------------------------------------------- |
| `DEMO_PASSWORD`                                       | pour la démo  | Mot de passe des comptes de démonstration                       |
| `JWT_SECRET`                                          | en production | Clé de signature des jetons (générée aléatoirement si absente)  |
| `APP_TAG`                                             | non           | Version de l'image à lancer (`latest` par défaut, ex. `v1.0.0`) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | non           | Accès à la base locale                                          |
| `LOG_LEVEL`                                           | non           | `info` par défaut                                               |

Aucun secret n'est stocké dans le dépôt ni dans l'image Docker.

## Développement local

```bash
cp .env.example .env              # puis remplir JWT_SECRET et DEMO_PASSWORD
docker compose up -d db           # base PostgreSQL seule
npm install
npx prisma migrate dev            # applique les migrations
npm run db:seed
npm run dev:api                   # API sur :3000
npm run dev:web                   # interface sur :5173
npm run lint && npm test          # avant chaque push
```

## Architecture

```text
Navigateur ──► app (Node.js / Express)
                 ├─ /api/*        API REST par module (auth, fournisseurs, produits, stock, commandes, plats, caisse, stats)
                 ├─ /health       santé + version déployée
                 ├─ /metrics      indicateurs Prometheus
                 ├─ /api-docs     Swagger
                 └─ /             interface React compilée
               │
               ▼
             db (PostgreSQL 16, volume pgdata) ◄── backup (pg_dump quotidien, volume backups, rétention 7 j)
```

| Couche        | Technologie                                  |
| ------------- | -------------------------------------------- |
| API           | Node.js 20, Express, Prisma, zod, JWT        |
| Interface     | React 18 + Vite                              |
| Base          | PostgreSQL 16, migrations Prisma versionnées |
| Qualité       | ESLint, Prettier, Jest, Supertest            |
| Observabilité | pino (logs JSON), prom-client                |
| CI/CD         | GitHub Actions → Docker Hub → Render         |

## Fonctionnalités

| Écran            | Ce qu'il permet                                                                        |
| ---------------- | -------------------------------------------------------------------------------------- |
| Fournisseurs     | carnet des fournisseurs, activation / désactivation                                    |
| Stock            | produits, seuils d'alerte, péremption, pertes, inventaire, historique des mouvements   |
| Bons de commande | brouillon → validation par le gérant → réception qui alimente le stock                 |
| Fiches recettes  | ingrédients de chaque plat, coût de revient par portion, marge                         |
| Caisse           | encaissement, baisse automatique du stock, ticket PDF, clôture journalière inaltérable |
| Tableau de bord  | chiffre d'affaires, ticket moyen, marge, ventes par jour, plats les plus vendus        |

Au premier démarrage, une semaine de ventes de démonstration est créée pour que le tableau de bord soit parlant.

## Chaîne CI/CD

À chaque pull request : lint + tests (avec une vraie base PostgreSQL) + build du front.
À chaque merge sur `main` ou tag `v*` : en plus, construction de l'image, publication sur Docker Hub
(tags `sha-xxxxxxx`, `latest`, `vX.Y.Z`), déploiement sur Render et vérification que `/health` renvoie la nouvelle version.

Retour arrière : onglet **Actions → Rollback → Run workflow**, saisir un tag déjà publié (ex. `v1.0.0`).

## Organisation du travail

Voir [CONTRIBUTING.md](CONTRIBUTING.md) : GitHub Flow, une branche par issue, PR relue par un autre membre, CI verte obligatoire.

## Documentation

- [Manuel utilisateur](docs/manuel-utilisateur.md)
- [Architecture et modèle de données](docs/architecture.md)
- [Exploitation : logs, métriques, sauvegardes, rollback](docs/exploitation.md)
