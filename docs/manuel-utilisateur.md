# Manuel utilisateur

## Connexion

Ouvrir l'application (http://localhost:3000 en local), saisir son e-mail et son mot de passe.
Le menu de gauche n'affiche que les écrans autorisés pour son rôle.

| Rôle     | Compte de démonstration | Écrans                                                                          |
| -------- | ----------------------- | ------------------------------------------------------------------------------- |
| Admin    | `admin@demo.dz`         | tous                                                                            |
| Gérant   | `gerant@demo.dz`        | Tableau de bord, Caisse, Fiches recettes, Stock, Bons de commande, Fournisseurs |
| Achats   | `achats@demo.dz`        | Stock, Bons de commande, Fournisseurs                                           |
| Chef     | `chef@demo.dz`          | Fiches recettes, Stock                                                          |
| Caissier | `caisse@demo.dz`        | Caisse                                                                          |

## Achats et stock (rôle Achats)

**Fournisseurs** : ajouter, modifier, désactiver un fournisseur. Un fournisseur désactivé n'apparaît plus dans les
nouveaux bons.

**Stock** : la liste montre chaque produit, son stock et ses alertes (« Rupture » quand le stock est sous le seuil,
« Péremption proche » à moins de 3 jours). On peut :

- créer un produit (nom, unité, prix d'achat, seuil, date de péremption, fournisseur) ;
- enregistrer une **perte** (produit abîmé) ou un **inventaire** (on saisit la quantité comptée, le stock est corrigé).

Les sorties ne se saisissent pas : elles sont faites automatiquement par la caisse.

**Bons de commande** :

1. Choisir le fournisseur, ajouter les lignes (produit, quantité, prix), enregistrer → statut **Brouillon**.
2. Attendre la validation du gérant → **Validé**.
3. À la livraison, cliquer sur « Réceptionner », corriger les quantités réellement reçues, confirmer →
   **Reçu**. Le stock et le prix d'achat sont mis à jour.

## Chef de cuisine

**Fiches recettes** : créer un plat (nom, catégorie, prix de vente, nombre de portions) et ajouter ses ingrédients
avec leur quantité et leur unité. L'unité doit être compatible avec celle du produit (des grammes pour un produit en
kg, des cl pour un produit en litres…). L'écran affiche le **coût de revient** par portion et la **marge**.

**Stock** : consultation, et déclaration des pertes.

## Caisse

1. Cliquer sur les plats pour les ajouter à la commande (un plat grisé est indisponible : stock insuffisant).
2. Ajuster les quantités, choisir **Espèces** ou **Carte**, cliquer sur « Encaisser ».
3. Le ticket PDF s'ouvre : l'imprimer ou le donner au client.

La remise n'est possible que pour le gérant.

**Clôture** (en fin de journée) : saisir le montant compté dans la caisse et valider. L'écart avec le total attendu
s'affiche. Une journée clôturée n'accepte plus de vente, et une vente enregistrée ne peut pas être modifiée.

## Gérant

- **Tableau de bord** : chiffre d'affaires, nombre de ventes, ticket moyen, marge, graphique des ventes par jour
  (7, 14 ou 30 jours ; survoler une barre pour voir le montant ; tableau des chiffres sous le graphique),
  plats les plus vendus et alertes de stock.
- **Bons de commande** : valider les bons en brouillon.
- Tous les écrans des autres rôles, sauf l'administration des comptes.

## Administrateur

L'administrateur a accès à tous les écrans. Les comptes de démonstration sont créés au premier démarrage si la
variable `DEMO_PASSWORD` est définie.
