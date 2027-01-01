# Reprendre le projet

Ce document est le point d'entrée pour une personne qui reprend l'app. Il dit ce qu'est l'app, où se trouve chaque
chose, comment la faire évoluer sans rien casser, et ce qui reste à faire. Le reste de la documentation en découle.

État au 29/11/2026 : 20 sprints livrés (voir [CHANGELOG.md](../CHANGELOG.md)), prochaine migration libre **0076**.

## 1. L'app en une page

**V and B Réseau** sert à piloter le réseau V and B (franchise cave-bar, environ 280 magasins). Une seule app, deux
grands usages :

- **le suivi terrain** : magasins, équipe, visites et comptes rendus, tâches, carnet de l'équipe, santé du parc
  (nine box), animation du réseau (actualités, campagnes, bonnes pratiques), marché extérieur ;
- **le pilotage financier** : budget annuel de chaque magasin, réel de la caisse, quadrimestres comptables,
  trésorerie, rapports du réseau, simulateurs pour le franchisé.

Qui l'utilise, surtout sur PC (le téléphone est soigné mais secondaire) :

| Rôle | Voit | Écrit |
| --- | --- | --- |
| Directeur de réseau | Tout le réseau | Tout, dont les référentiels et les Paramètres |
| Responsable Régional (RR) | Les magasins de sa région | Visites, tâches, carnet, suivi, budgets de ses magasins (il les valide) |
| Coach | Les magasins de son portefeuille | Visites, tâches, carnet, suivi, budgets de ses magasins |
| Direction (DG) | Tout le réseau, en lecture | Le carnet des magasins seulement |
| Contrôle de gestion | Budgets et chiffres de tous les magasins | Paramètres des budgets, avec le Directeur |
| Franchisé | Ses magasins seulement, jamais les comparaisons au réseau | Son budget, ses quadrimestres, le statut de ses tâches |

Les comptes, les rôles, les fins d'accès et deux interrupteurs de droits se gèrent dans Réglages › Utilisateurs (Directeur).
Le détail des droits est dans [regles-metier.md](regles-metier.md) ; leur mise en œuvre dans
[architecture.md](architecture.md).

## 2. Où vit quoi

| Élément | Où |
| --- | --- |
| Code (tout le projet) | Dépôt GitHub `VandB-Reseau/vandb-reseau`, branche `main` |
| App en ligne | https://vandb-reseau.github.io/vandb-reseau/ (GitHub Pages, publiée à chaque fusion) |
| Base, comptes, fichiers, fonctions | Projet Supabase (schémas `public` et `pilotage`) |
| Ancienne adresse du pilotage | Dépôt `VandB-Reseau/vandb-pilotage` : une page de renvoi vers l'app, rien d'autre |
| Données réelles, Excel prévisionnels, charte graphique, copies des SQL | Dossier partagé du projet, hors dépôt (le dépôt est public) |

**Le dépôt est public** : aucune donnée réelle de magasin, aucune clé secrète. Les tests tournent sur un réseau fictif.

## 3. Lire la documentation dans cet ordre

1. Ce document.
2. [regles-metier.md](regles-metier.md) : les décisions métier, à respecter dans tout changement.
3. [architecture.md](architecture.md) : pile, dossiers, flux des données, rôles, comment ajouter un écran.
4. [base-de-donnees.md](base-de-donnees.md) et [base-pilotage.md](base-pilotage.md) : le modèle de données.
5. [../supabase/README.md](../supabase/README.md) : la liste des migrations et leurs règles d'écriture.
6. [deploiement.md](deploiement.md) : mise en ligne, passage d'un SQL, réglages GitHub et Supabase.
7. [tests-et-ci.md](tests-et-ci.md) : les familles de tests et ce que fait la CI.
8. [import-caisse.md](import-caisse.md) : le fichier mensuel de la caisse.
9. [../CHANGELOG.md](../CHANGELOG.md) : l'historique par sprints.
10. [../CLAUDE.md](../CLAUDE.md) : les conventions d'interface et de code (lues aussi par l'assistant de code).

## 4. Faire évoluer l'app

Le cycle est toujours le même :

1. Une branche, une demande de fusion vers `main`. Le modèle de description rappelle les points à cocher.
2. Dans la même demande : la ligne du `CHANGELOG.md` (section « À venir »), les tests Playwright `pc` et `telephone` de
   ce qui change, et pour un changement de base une **nouvelle** migration + la doc de la base à jour.
3. La CI rejoue la base, construit l'app et passe tous les tests. Elle doit être verte.
4. Après la fusion, l'app est en ligne en 5 minutes environ.
5. S'il y a une migration, la passer à la main dans Supabase (section 5).

Revenir en arrière : « Revert » de la demande de fusion sur GitHub. Une migration ne se défait pas : on écrit une
nouvelle migration qui corrige.

Commandes utiles (détail dans le [README](../README.md)) : `npm run dev`, `npm run build`, `npm run test:base`,
`npm test` (long : lancer d'abord les fichiers de tests touchés).

## 5. Passer un SQL (une migration)

1. Ouvrir le fichier `supabase/migrations/NNNN_sujet.sql` du dépôt (une copie est aussi rangée dans le dossier partagé).
2. Supabase › SQL Editor › New query : coller **tout** le fichier, puis Run.
3. Vérifier qu'elle est notée : `SELECT * FROM public.journal_migrations ORDER BY numero DESC LIMIT 5;`
4. Si la migration le demande (son en-tête et le `CHANGELOG.md` le disent), redéployer la fonction Supabase concernée.

À retenir :

- Toujours dans l'ordre des numéros. Une migration se rejoue sans risque et ne rouvre jamais un accès.
- **Ne jamais** repasser les anciens scripts hors dépôt « Setup COMPLET » ou « verrouillage » : ils rouvraient toute la
  base à tout compte connecté.
- On ne modifie jamais une migration déjà passée en ligne : on en écrit une nouvelle.
- Une seule série de numéros pour tout le projet, quel que soit le schéma touché : la prochaine est **0076**.
  L'historique du schéma `pilotage` (0001 à 0038, dossier `supabase/migrations/pilotage/`) est figé et déjà passé.

Ordre pour reconstruire une base vide : app 0001 à 0038, pilotage 0001 à 0038, puis app 0039 et suivantes.

## 6. Réflexes à garder

- Le Directeur de réseau décide du produit. Une décision nouvelle se note, datée, dans
  [regles-metier.md](regles-metier.md), dans la même demande de fusion.
- Tout calcul financier passe par le moteur pur `src/pilotage/moteur/`, testé à part. Montants HT dans les calculs.
- Tout ce qui est rangé par magasin va dans `suivi_magasins` (une ligne par magasin et par rubrique).
- Le franchisé ne lit aucune table du schéma `public` : ce qu'on veut lui montrer passe par `espace_franchise()`.
- Pas de texte d'explication de l'outil à l'écran : l'aide s'ouvre par le picto (i).
- Le quotidien de l'équipe, ce sont les visites, les tâches et le carnet. Le budget, le prévisionnel et le CA restent
  dans leurs pages de pilotage et ne remontent pas en notification.

## 7. Ce qui reste à faire

### Migrations à passer en ligne

| Migration | Effet | Sans elle |
| --- | --- | --- |
| `0055_echanges_franchise.sql` | Le franchisé lit les comptes rendus d'échange (appels, points) | Il ne les voit pas |
| `0056_bilan_evenements.sql` | Réalisé des événements gardés en simulation | Les simulateurs marchent, sans bilan |
| `0057_deploiements_chantiers.sql` | Le franchisé lit les chantiers de déploiement partagés de son magasin | L'équipe suit les déploiements ; le franchisé n'en voit rien |
| `0058_etapes_ouverture_taches.sql` | Le franchisé voit et coche les étapes d'ouverture qui lui reviennent | L'équipe a les étapes dans ses tâches ; le franchisé n'en voit rien |
| `0059_utilisateurs_droits.sql` (puis redéployer la fonction `comptes`) | Page Utilisateurs : rôles, second Directeur, couper et rouvrir, fins d'accès, interrupteurs, journal | La page dit « pas encore activée » ; les accès s'ouvrent encore depuis les fiches |
| `0060_administrateur_process.sql` (puis redéployer la fonction `comptes`) | Administrateur désigné par le Directeur ; onglet Process (qui est prévenu, porteur par défaut) | Pas d'Administrateur ; l'onglet Process dit qu'il attend la mise à jour, la cloche garde les réglages d'avant |
| `0061_process_notifications.sql` | Process › Notifications : qui est prévenu de chaque événement de la cloche, franchisé compris | Les cases ne s'enregistrent pas (message clair) ; la cloche garde les réglages par défaut |
| `0065_gamme_commande.sql` (dans sa version hors dépôt, avec les données du réseau) | Gamme : exports et suivi par magasin, cœur de gamme, magasin d'exemple | La page dit « Bientôt disponible » |
| `0068_gamme_reglages_reseau.sql` | Règles de commande du réseau, dans Paramètres › Gamme | Les valeurs de départ s'appliquent ; l'enregistrement est refusé avec un message clair |
| `0069_pages_cachees.sql` | Utilisateurs › Droits : accès aux modules par rôle, franchisé compris | La Gamme reste fermée à tous sauf au Directeur ; les cases ne s'enregistrent pas (message clair) |
| `0070_concurrence_franchise.sql` | Le franchisé suit ses concurrents et relève leurs prix ; tout le monde voit les prix des enseignes relevés dans le réseau | L'onglet Concurrence du franchisé reste vide et ne s'enregistre pas ; le bloc « Prix des enseignes dans le réseau » n'apparaît pas |

### Réglages à faire dans Paramètres (Directeur)

| Où | Réglage | Valeur décidée |
| --- | --- | --- |
| Paramètres des budgets | Provision des congés payés | 10 % du salaire de base |
| Paramètres des budgets | Stock cible de l'Extérieur | 1 mois de ventes |
| Paramètres des budgets | Budget communication annuel | 2,5 % du CA |
| Paramètres › Simulateurs | Grille de productivité (bouton « Préparer 3 paliers ») | 95 €/h au-delà de 53 % de bar, 102 €/h de 46 à 53 %, 117 €/h sous 46 % |
| Paramètres › Simulateurs | Repère de loyer (simulateur Mon loyer) | À fixer (0 par défaut) |

### Propositions en attente d'une décision

Nouveaux simulateurs pour le franchisé, proposés le 18/11/2026, sans réponse à ce jour :

- 286 Horaires d'ouverture : ajouter ou retirer une plage ou un jour ;
- 288 Fidélité : encartés, fréquence, coût de la remise ;
- 289 Click & collect et livraison ;
- 290 Financer un investissement : comptant, prêt ou location.

Les achats, écartés jusque-là, sont repris depuis le 29/12/2026 par la partie « Gamme » (demande de Joseph).
Reste écarté : l'achat de plusieurs produits en volume.

### Suites possibles

- Toute nouvelle table : l'ajouter à la sauvegarde complète du réseau (Paramètres › Sauvegarde).
- Paramètres de paie 2027 (réduction générale, SMIC) à mettre à jour dans Paramètres quand ils sont publiés.
