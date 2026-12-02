# Règles de contribution

## Workflow (GitHub Flow)

1. Prendre une issue sur le tableau, se l'assigner, la passer en « En cours ».
2. Créer une branche depuis `main` à jour : `type/<n°issue>-description`
   (ex. `feat/15-reception-stock`, `fix/31-arrondi-ticket`, `ci/5-docker-push`).
3. Petits commits fréquents au format Conventional Commits :
   `feat(stock): entrée en stock à la réception (#15)`, `fix(caisse): arrondi au centime`,
   `test(recettes): cas limites`, `ci: cache docker`, `docs: manuel caisse`.
4. Avant de pousser : `npm run lint && npm test`.
5. Ouvrir une PR vers `main` avec `Closes #<n°>`, remplir la checklist, demander la revue.
6. Merge (squash) seulement après approbation **et** CI verte. On ne merge jamais sa propre PR.

## Relecteurs

| Auteur | Relecteur |
| ------ | --------- |
| Brahim | Tifane    |
| Tifane | Anes      |
| Anes   | Brahim    |

## Bonnes pratiques

- Un module métier = un dossier `api/src/modules/<module>/` (`routes.js`, `service.js`, `schemas.js`).
- Les calculs (coûts, stock, caisse) sont des fonctions pures testées dans `api/tests/unit/`.
- Montants en centimes entiers (`api/src/lib/money.js`), jamais en float.
- Toute modification du schéma passe par `npx prisma migrate dev --name <description>`.
- Jamais de secret dans le code : utiliser `.env` (non versionné) et `.env.example`.
