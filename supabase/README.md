# Base Supabase : migrations

Tout le schéma (tables, règles d'accès, fonctions, espaces de fichiers) est dans `migrations/`, une migration par
changement, numérotée dans l'ordre où elle s'applique. Carte du schéma : [docs/base-de-donnees.md](../docs/base-de-donnees.md)
(schéma `public`) et [docs/base-pilotage.md](../docs/base-pilotage.md) (schéma `pilotage`). Procédure pas à pas :
[docs/deploiement.md](../docs/deploiement.md).

## Deux séries, une seule à venir (25/11/2026)

| Dossier | Contenu | Journal en base |
| --- | --- | --- |
| `migrations/NNNN_*.sql` | Série de l'app, 0001 à 0058, puis **toute** nouvelle migration, quel que soit le schéma touché (`public` ou `pilotage`) : prochaine libre **0060** | `public.journal_migrations` |
| `migrations/pilotage/NNNN_*.sql` | Historique du schéma `pilotage` (0001 à 0038), venu du dépôt `vandb-pilotage` à l'identique ; déjà passé en ligne, **figé** : on n'y ajoute plus rien | `pilotage.journal_migrations` |

Les deux séries ont des numéros communs (0001 à 0038) : on désigne une migration historique du pilotage par
« pilotage 0026 », une migration de l'app par son seul numéro. Pour reconstruire une base vide : app 0001 à 0038,
pilotage 0001 à 0038, puis app 0039 et suivantes (0039 et 0040 lisent le schéma `pilotage`).

| Migration | Contenu | Date |
| --- | --- | --- |
| `0001_tables_de_base` | 9 tables héritées de l'ancienne app (magasins, affectations, Coachs, visites, chiffres, agenda) | 14/10/2026 |
| `0002_visites_compte_rendu` | Compte rendu en parties et plan d'action des visites | 15/10/2026 |
| `0003_photos_audits` | Espace de fichiers `photos` | 15/10/2026 |
| `0004_acces_franchises` | Rôle lu en base, tables réservées à l'équipe, accès des franchisés | 19/10/2026 |
| `0005_cloisonnement_equipe` | Périmètre des Coachs et RR, `suivi_magasins`, référentiels au Directeur, accès de l'équipe, campagnes régionales, `espace_franchise()` | 19-20/10/2026 |
| `0006_messagerie` | Messagerie, échanges à deux, notifications | 19-20/10/2026 |
| `0007_actions_franchise` | Actions cochées et ajoutées par le franchisé | 20/10/2026 |
| `0008_communications` | Communications du réseau aux franchisés | 20/10/2026 |
| `0009_pieces_jointes` | Espace de fichiers `pieces` et qui peut lire quoi | 20/10/2026 |
| `0010_pratiques_reactions` | J'aime et commentaires des bonnes pratiques | 20/10/2026 |
| `0011_preparation_visites` | Rubrique `preparation` du suivi | 20/10/2026 |
| `0012_garde_fous_et_journal` | Retire toute règle « tout compte connecté », refuse de finir s'il en reste ; table `journal_migrations` | 21/10/2026 |
| `0013_lectures_communications` | Lecture des communications par les franchisés : table `communications_lectures`, fonctions `lire_communications` et `lectures_communications` | 21/10/2026 |
| `0014_communications_a_la_une` | Communication à la une : colonne `communications.a_la_une`, fonctions `mettre_a_la_une` et `a_la_une` | 21/10/2026 |
| `0015_fiches_personnes` | Fiches des personnes dans leur table : Directeur tout, Coach et RR l'équipe et les franchisés de leurs magasins ; reprise depuis `app_config`, clé retirée | 21/10/2026 |
| `0016_notifications_telephone` | Notifications sur le téléphone : tables `abonnements_push` et `cles_push` fermées, fonctions `abonner_appareil`, `desabonner_appareil`, `notifications_a_envoyer` ; puis déployer la fonction Supabase `notifier` (`supabase/functions/notifier/index.ts`) | 21/10/2026 |
| `0017_visites_prevues` | Colonne `visits.prevue` : une visite planifiée ne compte qu'une fois faite ; reprise : visites passées faites, visites à venir sans compte rendu prévues | 21/10/2026 |
| `0018_echanges_groupes` | Échanges en groupe : table `groupes` fermée, colonne `messages.groupe`, deux fils par magasin (« Avec le franchisé », « Équipe seule »), fonctions `creer_groupe`, `modifier_groupe`, `quitter_groupe`, `supprimer_groupe`, `envoyer_fil`, `marquer_lu_fil` ; `messagerie` et `notifications_a_envoyer` réécrites | 21/10/2026 |
| `0019_taches_equipe` | Tâche née dans « Équipe seule » (`fil` = `equipe`) cachée au franchisé : `espace_franchise`, `marquer_action_franchise`, `piece_visible` réécrites ; correction reportée dans 0005, 0007 et 0009 | 22/10/2026 |
| `0020_reperes_quartiles` | `reperes_reseau` renvoie aussi le quart inférieur (`quartBas`) de chaque indicateur, pour les leviers du CA | 22/10/2026 |
| `0021_preferences` | Table `preferences` : favoris, fiches récentes, vues enregistrées et canal Réseau de chaque compte de l'équipe ; chacun sa seule ligne, franchisé exclu | 22/10/2026 |
| `0022_reactions_visites` | Tables `visites_pouces` et `visites_commentaires` sans accès direct ; J'aime et commentaires des comptes rendus par fonctions, chacun sur les visites qu'il voit | 22/10/2026 |
| `0023_lectures_pratiques` | « Vu par » des bonnes pratiques : table `pratiques_lectures` sans accès direct, fonctions `lire_pratiques` (franchisé) et `lectures_pratiques` (Directeur, RR pour ses magasins) | 22/10/2026 |
| `0024_notifications_taches_une` | Notifications sur le téléphone d'une tâche confiée et d'une communication mise à la une : fonctions `notifications_tache` et `notifications_une` (fonction « notifier » seule) ; puis redéployer la fonction Supabase `notifier` | 23/10/2026 |
| `0025_reunions` | Réunions et formations : colonne `events.invites` (Directeur et RR seulement), table `reunions_presences` fermée, fonctions `reunions_franchise`, `repondre_reunion`, `presences_reunions`, `pointer_presence` | 23/10/2026 |
| `0026_questions_eclair` | Questions éclair : tables `questions_eclair`, `questions_participations`, `questions_reponses` fermées (anonymat en base), fonctions `publier_question`, `supprimer_question`, `resultats_questions`, `questions_franchise`, `repondre_question` | 23/10/2026 |
| `0027_pratiques_proposees` | Bonnes pratiques proposées par les franchisés : table `pratiques_proposees` fermée, fonctions `proposer_pratique`, `mes_propositions`, `propositions_pratiques`, `traiter_proposition` | 23/10/2026 |
| `0028_challenges` | Challenge du mois : table `challenges` fermée, classement calculé par la base (`classement_challenge`), fonctions `creer_challenge`, `supprimer_challenge`, `challenges_equipe`, `challenges_franchise` | 23/10/2026 |
| `0029_sondages` | Sondages de 1 à 5 questions pour les franchisés, l'équipe ou les deux : colonnes `questions`, `cible`, `auteur_role` et `valeurs`, fonctions `publier_sondage`, `questions_equipe`, `repondre_sondage` ; `resultats_questions` compte et relance aussi l'équipe | 23/10/2026 |
| `0030_animation_reseau` | Formations : colonnes `events.heure` et `events.html`, `reunions_franchise` les renvoie ; notifications d'un nouveau sondage, d'une réunion ou formation, d'une communication, d'une bonne pratique ou d'une campagne : table `notifications_envoyees` fermée, fonctions `comptes_concernes` et `notifications_animation` (fonction « notifier » seule) ; puis redéployer la fonction Supabase `notifier` | 23/10/2026 |
| `0031_topographie_magasins` | Colonne `store_overrides.topographie` (littoral, montagne ou terres) pour la forme du blason de ville | 23/10/2026 |
| `0032_figure_blason` | Colonne `store_overrides.figure` (vingt figures possibles) pour la figure au centre du blason de ville | 23/10/2026 |
| `0033_situations_magasins` | Colonne `store_overrides.situations` (jsonb) : fermetures provisoires, passages intégré ou franchisé, sorties du réseau, soirées d'inauguration | 24/10/2026 |
| `0034_agenda_abonne` | Agenda dans Google Agenda : table `agenda_jetons` fermée (un lien secret par personne de l'équipe), fonctions `mon_agenda` (équipe) et `agenda_du_jeton` (fonction « agenda » seulement) | 24/10/2026 |
| `0035_ouvertures_etapes` | Rubrique `ouverture` de `suivi_magasins` : étapes d'une ouverture (contrat, local, travaux, recrutement, formation), prévu et fait | 24/10/2026 |
| `0036_historique_modifications` | Table `historique_modifications` (fermée) et déclencheurs sur visites, chiffres, suivi, fiches et affectations ; lecture et remise d'une suppression par le Directeur | 26/10/2026 |
| `0037_exploitation_magasins` | Colonnes d'exploitation de `store_overrides` : implantation, typologie, zone de chalandise, licence, horaires, Instagram (règles inchangées) | 26/10/2026 |
| `0038_concurrents_mot_franchise` | Rubriques `concurrence` et `mot_franchise` de `suivi_magasins` ; fonction `ecrire_mot_franchise` (franchisé, visite à venir) et contrôle `garde_mot_franchise` ; `espace_franchise` renvoie `mots_franchise` | 26/10/2026 |
| `0039_fusion_caisse_budgets` | Chiffres mensuels lus de la caisse (schéma `pilotage`) avant la saisie : `chiffres_mensuels`, `chiffres_mensuels_internes` ; repères, challenges et espace du franchisé réécrits dessus ; `notifications_budget` (commentaires de budget) ; actions du budget (`pilotage.actions`) reprises en tâches du réseau, table fermée en écriture ; puis redéployer la fonction Supabase `notifier` | 04/11/2026 |
| `0040_archive_store_finance` | Copie complète de `store_finance` dans `archive_store_finance` (aucun accès depuis l'app) ; bilan `couverture_caisse()` (Directeur) des mois couverts par la caisse ; rien n'est supprimé | 04/11/2026 |
| `0041_suppression_store_finance` | Contrôle de l'archive (`lignes_hors_archive`), `store_finance` vidée puis fermée (déclencheur `store_finance_fermee`) ; `saisie_chiffres_fermee()` pour l'app | 04/11/2026 |
| `0042_objectifs_magasins` | Rubrique `objectifs` dans `suivi_magasins` (objectifs chiffrés par magasin, équipe seulement) | 10/11/2026 |
| `0043_animation_vague4` | Rubrique `plan` de `suivi_magasins` et `plans_franchise()` ; `statut_action_franchise` ; table `entretiens` (RR–Coach) et `remarque_entretien` ; sondages à réponse libre (`chiffre`, `texte`) pour les remontées ; table `demandes` fermée et ses fonctions (`creer_demande`, `mes_demandes`, `completer_demande`, `repondre_demande`) | 10/11/2026 |
| `0044_actualites_vague5` | Prise de connaissance des communications (colonne `connaissance`, table `communications_connaissances` fermée, `demander_connaissance`, `prendre_connaissance`, `connaissances`) ; rubrique `integration` de `suivi_magasins` ; `animation_franchise()` (temps forts, parcours et suivi d'intégration du franchisé) | 10/11/2026 |
| `0045_messagerie_vague6` | Messagerie, refonte vague 6 (messagerie retirée des menus depuis 0053, données gardées) | 10/11/2026 |
| `0046_equipements_magasins` | Rubrique `equipements` de `suivi_magasins` ; `animation_franchise()` renvoie aussi les équipements des magasins du franchisé, qui les modifie par `ecrire_equipements()` | 14/11/2026 |
| `0047_operations_mesure_priorites` | Rubrique `operations` de `suivi_magasins` (journal des opérations commerciales) ; `animation_franchise()` la renvoie au franchisé, qui la modifie par `ecrire_operations()` ; `plans_franchise()` renvoie aussi la mesure en caisse des priorités | 15/11/2026 |
| `0048_marche_exterieur` | Rubrique `exterieur` de `suivi_magasins` (plan d'action marché extérieur) ; `animation_franchise()` la renvoie au franchisé, qui la modifie par `ecrire_exterieur()` | 16/11/2026 |
| `0049_taches_exterieur` | Actions du plan marché extérieur rangées en tâches (`actions`, étiquette `exterieur`) ; `tache_exterieur_franchise()` ; reprise des actions déjà saisies | 17/11/2026 |
| `0050_rapports_pilotage` | Rapports de l'onglet « Pilotage » (graphes, tableaux croisés, favoris, modèles) | 17/11/2026 |
| `0051_taches_campagnes` | Points des campagnes rangés en tâches du magasin | 18/11/2026 |
| `0052_ajout_coach` | Ajout d'un Coach réparé (numéro automatique de `cs_overrides`) | 18/11/2026 |
| `0053_notes_equipe` | Carnet du magasin (notes de l'équipe) et commentaires du budget dans la marge | 24/11/2026 |
| `0054_acces_direction` | Accès « Direction » en lecture (avec pilotage 0038) | 24/11/2026 |
| `0055_echanges_franchise` | Comptes rendus d'échange (appels, points) lus par le franchisé dans `espace_franchise()` — **à passer** | 25/11/2026 |
| `0056_bilan_evenements` | Schéma `pilotage` : réalisé, nom de l'événement et édition sur les simulations gardées — **à passer** | 29/11/2026 |
| `0057_deploiements_chantiers` | Chantiers de déploiement partagés lus par le franchisé (`animation_franchise()`, clé `deploiements`) — **à passer** | 07/12/2026 |
| `0058_etapes_ouverture_taches` | Étapes d'ouverture lues par le franchisé (`animation_franchise()`, clé `ouvertures`) et cochées par `etape_ouverture_franchise()` — **à passer** | 09/12/2026 |
| `0059_utilisateurs_droits` | Utilisateurs et droits gérés dans l'app : rôles (`definir_role`), couper et rouvrir, fin d'accès (`mon_role()` renvoie `expire`), interrupteurs (`droits_reglages`), journal des accès ; touche aussi le schéma `pilotage` s'il existe (contrôle de gestion, validation des budgets par le Coach). Redéployer la fonction `comptes` — **à passer** | 11/12/2026 |
| `0060_administrateur_process` | Administrateur (`administrateurs`, `designer_administrateur`) : gère les utilisateurs, droits et process comme le Directeur, sauf les Directeurs et les autres Administrateurs ; process du réseau (`regler_process`, clé `process` d'`app_config`). Redéployer la fonction `comptes` — **à passer** | 11/12/2026 |

## Historique du pilotage (`migrations/pilotage/`)

| Migration | Contenu | Date |
| --- | --- | --- |
| `0001_socle_pilotage` | Schéma `pilotage`, `mes_magasins()`, paramètres réseau, budgets et leur circuit, réel mensuel, `magasins_du_compte()`, journal | 26/10/2026 |
| `0002_hypotheses_par_niveaux` | Groupes de magasins, cibles du réseau et des groupes, base et ajustements du budget, `budgets_du_compte()` | 26/10/2026 |
| `0003_reel_annee` | Réel de l'année : CA, tickets par univers, codes caisse, saisie ouverte à l'équipe et au franchisé sur leurs magasins | 27/10/2026 |
| `0004_equipe` | Équipe des magasins par poste | 27/10/2026 |
| `0005_frais` | Frais ligne par ligne, emprunts et amortissements | 27/10/2026 |
| `0006_suivi_reseau` | `reel_du_compte` : réel de tous les magasins du compte, par mois | 27/10/2026 |
| `0007_filtre_rr` | `reel_du_compte` donne aussi les RR de chaque magasin | 28/10/2026 |
| `0008_quadrimestres` | Agrégats comptables tous les 4 mois | 28/10/2026 |
| `0009_parts_realisees` | Part de l'année réalisée par univers (atterrissage sans réel de l'an dernier) | 28/10/2026 |
| `0010_correspondances_fec` | Rubrique choisie pour un compte du FEC rangé autrement, par magasin | 28/10/2026 |
| `0011_echanges_budget` | Échanges sur le budget, versions automatiques, `mon_nom()` | 28/10/2026 |
| `0012_actions` | Plan d'action relié aux alertes (n'est plus écrit depuis l'app 0039 : tâches du réseau) | 28/10/2026 |
| `0013_cave_bar_separes` | `reel_du_compte` sépare Cave et Bar | 28/10/2026 |
| `0014_ouvertures` | Date d'ouverture des magasins (remplacée par la fiche magasin, 0024) | 28/10/2026 |
| `0015_versions_et_equipe` | Heures au mois, enveloppes de primes, versions nommées du budget | 28/10/2026 |
| `0016_alertes_commerciales` | Alertes tickets et panier | 28/10/2026 |
| `0017_extras` | Extras = poste de l'équipe (heures × taux horaire) | 29/10/2026 |
| `0018_validation_rr` | Le RR valide ou rouvre le budget de ses magasins | 29/10/2026 |
| `0019_hausses_equipe` | Hausses de salaire datées par poste | 02/11/2026 |
| `0020_parametres_figes` | Paramètres du réseau figés dans le budget à sa validation | 02/11/2026 |
| `0021_parametrage` | Contrôle de gestion, journal des changements de paramètres | 02/11/2026 |
| `0022_envoi_au_siege` | Envoi du budget au siège et position du siège | 02/11/2026 |
| `0023_stock_fin_de_mois` | Valeur du stock en fin de mois | 03/11/2026 |
| `0024_ouvertures_reseau` | Date d'ouverture lue dans la fiche magasin de l'app | 03/11/2026 |
| `0025_commentaires` | Commentaires posés sur un point précis du budget | 03/11/2026 |
| `0026_emprunts` | Prêts des magasins | 03/11/2026 |
| `0027_annees` | Années du pilotage : ouverture de campagne, démarrage du suivi, clôture | 03/11/2026 |
| `0028_preparation_fusion` | Préparation de la fusion : renommages, concordance du CA | 03/11/2026 |
| `0029_controle_gestion_chiffres` | Le contrôle de gestion lit les chiffres de tous les magasins | 03/11/2026 |
| `0030_stock_exterieur` | Stock de l'Extérieur en fin de mois | 09/11/2026 |
| `0031_simulations` | Simulations gardées (`pilotage.simulations`) | 13/11/2026 |
| `0032_simulations_boite_a_outils` à `0036_simulations_prix_fut` | Types de simulateurs ajoutés un à un | 14 au 20/11/2026 |
| `0037_commentaires_equipe` | Commentaires du budget : mentions et réservation à l'équipe (option retirée à l'écran : les commentaires sont toujours partagés) | 24/11/2026 |
| `0038_acces_direction` | Accès « Direction » en lecture | 24/11/2026 |

## Règles

- **Réexécutable** : chaque migration peut être rejouée sans effet de bord (`IF NOT EXISTS`, `CREATE OR REPLACE`,
  `DROP POLICY IF EXISTS` avant `CREATE POLICY`).
- **Ordre** : 0001 → dernière. Rejouer toute la suite remet la base dans l'état voulu ; rejouer une migration
  seule ne rouvre jamais un accès (vérifié par le test).
- **Nouvelle migration** pour tout changement : on ne modifie plus une migration déjà passée en ligne, sauf
  correction de sécurité signalée dans son en-tête. Nom : `NNNN_sujet_en_minuscules.sql`.
- **Journal** : chaque nouvelle migration se termine par l'ajout de sa ligne dans `public.journal_migrations`, y compris
  quand elle touche au schéma `pilotage`
  (`INSERT … ON CONFLICT (numero) DO UPDATE SET passee_le = now()`), pour savoir ce qui est passé en ligne.
- En-tête de chaque migration : objet, date et demande de fusion, migrations dont elle dépend, règles d'accès.
- Aucune donnée réelle : le dépôt est public. Les données de test sont fictives.

## Vérifier

```
npm run test:base
```

Crée un PostgreSQL vide en local, y ajoute le strict minimum de Supabase (`tests/supabase_minimal.sql`),
rejoue toutes les migrations deux fois, puis après avoir reproduit l'incident du 21/10/2026 (un ancien script
qui rouvrait tout), puis une fois dans l'ordre inverse, et contrôle les règles d'accès avec
des comptes fictifs (`tests/regles_acces.sql`) : Directeur, Coach, franchisé, compte sans rôle. Même chose pour
l'historique du pilotage (`tests/pilotage/`), puis les deux séries ensemble. Détail : [docs/tests-et-ci.md](../docs/tests-et-ci.md).
Lancé aussi par GitHub Actions sur chaque demande de fusion et avant chaque publication.

## Fonctions Supabase (Edge Functions)

| Fonction | Rôle | Déployer |
| --- | --- | --- |
| `notifier` | Notifications sur le téléphone | Après 0016 ; redéployer après 0024 |
| `comptes` | Comptes des franchisés créés, réinitialisés et supprimés depuis l'app (Directeur seul) | Sans migration (23/10/2026) |
| `agenda` | Agenda au format .ics relu par Google Agenda, lien secret par personne | Après 0034 ; **décocher « Verify JWT »** (Google appelle le lien sans compte) |

Supabase > Edge Functions > Deploy a new function > Via Editor : nommer la fonction, coller `supabase/functions/<nom>/index.ts`,
Deploy. Laisser « Verify JWT » activé, sauf pour « agenda ». La clé `service_role` est fournie par Supabase à la fonction, jamais à l'app.

## Passer une migration en ligne

Ne jamais repasser les anciens scripts hors dépôt (« Setup COMPLET », « verrouillage ») : ils remplacent toutes
les règles par « tout compte connecté ». Ils sont archivés dans le dossier du projet.


Supabase > SQL Editor > coller le fichier > Run. La dernière requête de certaines migrations affiche un contrôle.
Vérifier qu'elle est notée : `SELECT * FROM public.journal_migrations ORDER BY numero DESC LIMIT 5;`
