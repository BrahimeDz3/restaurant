# Architecture

Une seule application Node.js sert l'API REST (`/api/*`) et l'interface React compilée (`/`).
Elle s'appuie sur une base PostgreSQL ; un troisième conteneur fait une sauvegarde quotidienne.

## Modules

Chaque module se trouve dans `api/src/modules/<nom>/` : `routes.js` (API), et `calcul.js` pour
les règles de calcul, écrites en fonctions pures pour être testées sans base de données.

| Module           | Routes                        | Rôles autorisés                           | Responsable              |
| ---------------- | ----------------------------- | ----------------------------------------- | ------------------------ |
| auth             | `/api/auth`                   | tous                                      | Brahim                   |
| fournisseurs     | `/api/fournisseurs`           | ACHATS, GERANT                            | Tifane                   |
| produits / stock | `/api/produits`, `/api/stock` | ACHATS, GERANT ; CHEF (lecture, pertes)   | Tifane                   |
| commandes        | `/api/commandes`              | ACHATS crée et réceptionne, GERANT valide | Tifane                   |
| recettes (coût)  | `recettes/calcul.js`          | utilisé par plats et caisse               | Anes, intégré par Tifane |
| plats (carte)    | `/api/plats`                  | lecture : tous ; écriture : CHEF, GERANT  | Brahim                   |
| caisse           | `/api/caisse`                 | CAISSIER, GERANT ; remise : GERANT        | Brahim                   |
| stats            | `/api/stats`                  | GERANT (l'ADMIN a tous les droits)        | Tifane                   |

## Parcours d'une donnée

1. **Achat** : ACHATS crée un bon de commande (BROUILLON), le GERANT le valide (VALIDE).
2. **Réception** : ACHATS saisit les quantités reçues → le stock augmente, le prix d'achat du produit est mis à jour,
   un mouvement `ENTREE` est enregistré, le bon passe à RECU.
3. **Recette** : le CHEF décrit chaque plat (ingrédients, quantités, portions). Le coût de revient est calculé à partir
   du prix d'achat des produits, avec conversion des unités (g ↔ kg, cl ↔ l…).
4. **Vente** : le CAISSIER encaisse. Le serveur recalcule le total, vérifie le stock, enregistre la vente avec le prix
   et le coût du moment, puis retire les ingrédients du stock (mouvements `SORTIE`). Un ticket PDF est disponible.
5. **Clôture** : en fin de journée, on saisit l'argent compté ; l'écart avec le total attendu est enregistré.
   Après la clôture, plus aucune vente n'est possible ce jour-là. Il n'existe aucune route pour modifier ou
   supprimer une vente : le journal de caisse est inaltérable.
6. **Tableau de bord** : chiffre d'affaires, ticket moyen, marge, ventes par jour, plats les plus vendus, alertes.

## Modèle de données

Les montants sont des entiers en **centimes de dinar** (pas d'arrondi flottant) ; les quantités sont des réels
arrondis à 3 décimales.

```text
User ─┬─< MouvementStock >── Produit ──< RecetteIngredient >── Plat ──< LigneVente >── Vente >── Cloture
      │                        │  ▲                                                     │
      └─< BonCommande ──< LigneCommande                                                └── User (caissier)
             │                   (produit)
             └── Fournisseur ──< Produit
```

| Table             | Rôle                                                                       |
| ----------------- | -------------------------------------------------------------------------- |
| User              | comptes et rôles (ADMIN, GERANT, ACHATS, CHEF, CAISSIER)                   |
| Fournisseur       | coordonnées, actif / inactif                                               |
| Produit           | ingrédient acheté : unité, prix d'achat, stock, seuil d'alerte, péremption |
| MouvementStock    | historique signé de chaque variation : ENTREE, SORTIE, PERTE, INVENTAIRE   |
| BonCommande       | commande fournisseur : BROUILLON → VALIDE → RECU                           |
| LigneCommande     | produit, quantité commandée, prix, quantité reçue                          |
| Plat              | élément de la carte : catégorie, prix de vente, nombre de portions         |
| RecetteIngredient | quantité d'un produit dans un plat (unité libre, convertie)                |
| Vente             | ticket : sous-total, remise, total, moyen de paiement, caissier            |
| LigneVente        | plat vendu avec son prix et son coût **au moment de la vente**             |
| Cloture           | une par jour : nombre de ventes, total attendu, total compté, écart        |

Les migrations sont dans `api/prisma/migrations/`, appliquées automatiquement au démarrage
(`prisma migrate deploy`).

## Tests

- `api/tests/unit/` : règles de calcul (coût de revient, stock, caisse, statistiques).
- `api/tests/api/` : routes HTTP avec Supertest et une base simulée en mémoire (`tests/fakeDb.js`).
- En CI, les migrations sont aussi appliquées sur une vraie base PostgreSQL.
