#!/usr/bin/env bash
# Crée les labels, milestones et les 35 issues du backlog sur GitHub.
# Prérequis : GitHub CLI installé et connecté (gh auth login), exécuté UNE SEULE FOIS par Brahim.
# Remplir les pseudos GitHub ci-dessous avant de lancer : ./scripts/create-issues.sh
set -euo pipefail
REPO="BrahimeDz3/restaurant"
BRAHIM="BrahimeDz3"
TIFANE=""   # pseudo GitHub de Belala Tifane
ANES=""     # pseudo GitHub d'Amrouche Anes

for l in "feature:1f883d" "bug:d73a4a" "devops:5319e7" "docs:0075ca" "test:fbca04" "security:b60205" "option:cfd3d7"; do
  gh label create "${l%%:*}" --color "${l##*:}" --repo "$REPO" --force
done

for m in "J2 – Pipeline:2026-12-02" "J4 – MVP v1.0:2026-12-04" "Démo:2026-12-05"; do
  gh api "repos/$REPO/milestones" -f title="${m%%:*}" -f due_on="${m##*:}T23:59:59Z" >/dev/null || true
done

# titre | responsable | labels | milestone
issue() {
  local assignee=""
  case "$2" in B) assignee=$BRAHIM;; T) assignee=$TIFANE;; A) assignee=$ANES;; esac
  local args=(--repo "$REPO" --title "$1" --label "$3" --milestone "$4"
    --body "Voir le plan de projet. Critères d'acceptation à préciser par le responsable.")
  [ -n "$assignee" ] && args+=(--assignee "$assignee")
  gh issue create "${args[@]}"
}

P="J2 – Pipeline"; M="J4 – MVP v1.0"; D="Démo"
issue "Initialiser le monorepo (api/, web/), README squelette" B devops "$P"
issue "Configurer ESLint + Prettier + scripts lint/test" A devops "$P"
issue "Workflow CI : install, lint, tests (service PostgreSQL)" B devops "$P"
issue "Dockerfile multi-étapes + docker-compose (app, db, backup)" B devops "$P"
issue "CD : build + push Docker Hub (tags sha, latest, vX.Y.Z)" B devops "$P"
issue "CD : déploiement Render via webhook + vérification /health" B devops "$P"
issue "Workflow de rollback (choix d'un tag précédent)" B devops "$P"
issue "Schéma Prisma initial + première migration" T devops "$P"
issue "Seed de démonstration : une semaine d'activité fictive" T "devops,test" "$M"
issue "Auth : login JWT, hash bcrypt" T "feature,security" "$P"
issue "Middleware de rôles + tests d'accès refusé" T "security,test" "$P"
issue "Validation zod + gestionnaire d'erreurs centralisé" T security "$P"
issue "CRUD fournisseurs et produits (unité, seuil, DLC)" T feature "$M"
issue "Bons de commande avec validation par le gérant" T feature "$M"
issue "Réception : contrôle quantités/prix, entrée en stock" T feature "$M"
issue "Mouvements de stock : pertes, casse, inventaire avec écarts" T feature "$M"
issue "Tests unitaires décrémentation du stock" T test "$M"
issue "Logs JSON pino + id de requête" A devops "$P"
issue "Routes /health (ping DB) et /metrics" A devops "$P"
issue "Fiches recettes : ingrédients, quantités, rendement" A feature "$M"
issue "Calcul coût de revient et marge + tests cas limites" A "feature,test" "$M"
issue "Carte : catégories, plats, prix, disponibilité liée au stock" A feature "$M"
issue "Front : login, layout par rôle, navigation" A feature "$M"
issue "Front : pages stock, achats, recettes, carte" A feature "$M"
issue "Caisse : commande, lignes, totaux en centimes" B feature "$M"
issue "Encaissement + sortie de stock automatique (transaction)" B feature "$M"
issue "Tests totaux de caisse et arrondis" B test "$M"
issue "Ticket / facture PDF" B feature "$M"
issue "Clôture de caisse journalière + journal non modifiable" B "feature,security" "$M"
issue "Tableau de bord : CA, ticket moyen, top plats, ruptures" B feature "$M"
issue "Tâches planifiées : alerte péremption + rapport quotidien" T "feature,devops" "$M"
issue "Sauvegarde quotidienne + script de restauration testé" T devops "$M"
issue "Documentation OpenAPI de toutes les routes" T docs "$D"
issue "Manuel utilisateur (par rôle) + captures" A docs "$D"
issue "Diaporama + vidéo de démo + tag v1.0.0" B docs "$D"
echo "Backlog créé."
