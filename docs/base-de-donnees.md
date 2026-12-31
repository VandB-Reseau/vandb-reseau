# Base de données

Base Supabase (PostgreSQL) du projet `aipodcpbakywbrrilaud`. Le schéma est entièrement décrit par les
migrations de [`supabase/migrations/`](../supabase/migrations) ; ce document en donne la carte.
Mode d'emploi des migrations : [`supabase/README.md`](../supabase/README.md).
Le schéma `pilotage` (budgets, réel de caisse, frais, équipe, simulations) a sa propre carte :
[base-pilotage.md](base-pilotage.md).

Mis à jour le 26/10/2026 (migration `0038`).

## Principes

- **Rôle lu dans la base.** Le rôle du compte (`directeur`, `rr`, `coach`, `franchise`, `sans_acces`) est rangé
  dans `auth.users.raw_app_meta_data`, posé par les fonctions d'ouverture d'accès, et relu par `mon_role()`.
  Le jeton de connexion seul ne donne aucun droit.
- **Trois niveaux d'accès** (Row Level Security) :
  - le Directeur de réseau voit et écrit tout ;
  - un Coach ou un RR lit les référentiels et l'agenda de tout le réseau, mais ne lit et n'écrit les visites,
    chiffres et suivi que de ses magasins (`magasins_visibles()`, tenu par `perimetre_equipe`) ;
  - un franchisé ne lit **aucune table** : tout passe par des fonctions (`espace_franchise()`, messagerie,
    communications, actions), qui vérifient ses magasins dans `acces_franchises`. `espace_franchise()` lui renvoie ses
    visites, appels et points compris (0055), jamais le carnet (rubrique `notes`).
- **Tables sociales fermées.** Messages, communications, J'aime et commentaires n'ont aucun droit direct
  (`REVOKE ALL`) : seules leurs fonctions les lisent et les écrivent, et posent elles-mêmes l'auteur.
- **Un magasin est identifié par son nom** (`store`, `store_name`), un Coach par son nom (`cs`, `coach`),
  un RR par son identifiant (`rr`). Renommer un magasin ou un Coach réécrit ces valeurs (l'app et les
  fonctions `renommer_*`).
- **Code magasin à 3 chiffres** (24/10/2026) : `code` de chaque magasin dans `store_adds` (une valeur dans
  `store_overrides.code` l'emporte). Posé par l'app du Directeur sur tout magasin qui n'en a pas (001 pour la plus
  ancienne ouverture, puis par date d'ouverture), jamais réutilisé. C'est la clé des imports et exports Excel
  (Paramètres > Import et export) ; les tables gardent le nom comme lien.
- **Noms internes hérités de l'ancienne app**, gardés tels quels : `cs` = Coach, `dr` = Responsable Régional,
  `store` = magasin, `*_overrides` = fiche complétée à la main.

## Tables

### Référentiels (lecture : équipe ; écriture : Directeur)

| Table | Contenu | Clé |
| --- | --- | --- |
| `app_config` | Réglages et référentiels en clé / valeur, `value` = texte JSON (détail plus bas) | `key` |
| `store_overrides` | Fiche de chaque magasin : coordonnées, adresse, `franchise` (vrai = franchisé), `rr` (RR en direct), position, `topographie` du blason de ville (`littoral`, `montagne` ou `terres` ; vide = déduite du département), 0031 ; `figure` au centre du blason (voilier, sapin, château… ; vide = proposée selon le département), 0032 ; `situations` (jsonb, liste datée : fermeture provisoire `travaux` du … au …, passage `integre` ou `franchise`, `sortie` du réseau — fermeture, liquidation, tombée d'enseigne ou cession avec repreneur — et soirée d'`inauguration` ; à la date d'une sortie le magasin quitte les listes, sa fiche reste), 0033 ; exploitation : `implantation` (AAAA-MM-JJ), `typologie` (`T1`, `T2`, `T3`), `zone_chalandise` (`moins_10000`, `10000_35000`, `35000_100000`, `plus_100000`), `licence` (`3` ou `4`), `horaires` (jsonb `{ "lundi": "10:00-20:00", … }`, jour absent = fermé), `instagram`, 0037 | `store_name` |
| `reassigns` | Coach de chaque magasin à partir d'une date (effet le 1er du mois ; `date` en texte AAAA-MM-JJ) | `id` ; `store`, `cs`, `date` |
| `cs_overrides` | Coachs : téléphone, courriel, ville, couleur, `tech` (Technicien) ; `id` héritée de l'ancienne app, numérotée automatiquement depuis 0052 | `cs_name` |
| `recruits` | Recrues à venir ou fictives (simulation de charge) | `id` |

Exception : toute l'équipe écrit la clé `bonnes_pratiques` d'`app_config`.

### Fiches des personnes (Directeur : tout ; Coach et RR : l'équipe et les franchisés de leurs magasins)

| Table | Contenu | Clé |
| --- | --- | --- |
| `fiches_personnes` | Fiche personnelle (prénom, nom, naissance, arrivée, ville, courriel, téléphone, `depart` : dernier jour d'un Coach ou d'un Responsable Régional, vide s'il est en poste) en JSON. Clé : `directeur`, `rr:<identifiant>`, `coach:<nom>`, `franchise:<nom>`. Avant `0015`, clé `fiches_personnes` d'`app_config` | `cle` |

Un franchisé est « de mes magasins » (`franchise_de_mes_magasins`) s'il est inscrit sur un de ces magasins
(`store_overrides.resp` ou `store_adds`), s'il en est associé (`suivi_magasins`, rubrique `associes`) ou si son
compte franchisé porte sur l'un d'eux. Seul le Directeur écrit.

### Préférences de chaque compte (équipe : sa seule ligne ; franchisé : aucun accès)

| Table | Contenu | Clé |
| --- | --- | --- |
| `preferences` | `valeur` en JSON : `suivis` (favoris, fiches récentes), `vues` (vues enregistrées de Magasins), `reseauVu` (dernière ouverture du canal Réseau), `tachesVues` (tâches déjà vues, pour le compteur de l’onglet Tâches), `epingles` (conversations épinglées en tête de Messages), `pratiquesVues` (bonnes pratiques déjà vues, pour le compteur Infos réseau), ajoutées sans migration. Reprise de l'appareil au premier lancement (0021) | `user_id` |

### Données par magasin (Directeur : tout ; Coach et RR : leurs magasins)

| Table | Contenu | Clé |
| --- | --- | --- |
| `visits` | Visites, appels, audits. `visitor` = participants séparés par « , » ; `sections` = compte rendu en 10 parties ; `action_plan` = plan d'action ; `docs` = photos et liens ; `group_id` relie une tournée ; `prevue` = planifiée, pas encore faite (0017) : ne compte ni dans le rythme ni dans « pas vu depuis » | `id` |
| `store_finance` | **Vide et fermée depuis 0041** (copie dans `archive_store_finance`) ; la caisse fait seule foi. Ancien contenu : chiffres mensuels saisis à la main : `pm_cave`, `flux_cave`, `pm_bar`, `flux_bar`, `ca_ext`, `marge` saisis ; `ca_cave`, `ca_bar`, `panier`, `freq`, `ebitda` hérités. Depuis 0039, un mois importé de la caisse (schéma `pilotage`, tables `reel_mensuel` et `reel_tickets`) passe devant : l'app lit `chiffres_mensuels()`. Table gardée en secours ; copie complète dans `archive_store_finance` depuis 0040 (aucun accès depuis l'app). Vidée et fermée en écriture par 0041 (déclencheur `store_finance_fermee`, `saisie_chiffres_fermee()` pour l'app) | `store_name`, `month` |
| `suivi_magasins` | Suivi par magasin, une ligne par rubrique (`cle`, liste ci-dessous), `valeur` en JSON | `store_name`, `cle` |

Rubriques de `suivi_magasins` (contrainte `suivi_magasins_cle_check`) :

| `cle` | Contenu | Ancienne clé d'`app_config` |
| --- | --- | --- |
| `sante` | Notes nine box datées | `sante_parc` |
| `sante_sauvegarde` | Copie avant « Effacer toutes les notes » | `sante_parc_sauvegarde` |
| `notes` | Carnet du magasin (24/11/2026) : notes « en off » de l'équipe, jamais renvoyées au franchisé. Champs JSON sans migration de structure : `ton` (`alerte`, `surveiller`, `positif`, `info`), `themes`, `mentions` (collègues prévenus, cloche de l'app), `quand` (instant), `reponses` (`[{ id, quand, texte, par, mentions }]`), `close` (`{ par, quand }`), `prise` (`{ par, quand }`, « Je m'en occupe », 25/11/2026) | `notes_magasins` |
| `audits` | Résultats consolidés des audits | `audits` |
| `associes` | Associés et mandats | `associes` |
| `actions` | Tâches hors visite ; `fil` = `equipe` pour une tâche née dans « Équipe seule », jamais renvoyée au franchisé (0019) ; `budget` = tâche née du plan d'action du budget (type d'alerte, année, responsable, valeur de départ, `abandonnee`, `origine` = numéro de l'ancienne action reprise par 0039) ; `exterieur` = `{ cible, nom }` pour une tâche du plan marché extérieur (0049), seule tâche que le franchisé modifie ou supprime, par `tache_exterieur_franchise` | `actions` |
| `deploiements` | État et journal des thématiques déployées ; depuis le 07/12/2026 (suivi des déploiements), `etapes` = `{ <chantier>: { <étape>: { prevu, fait } } }` (AAAA-MM-JJ) ; depuis le 11/12/2026, `{ na: true }` = étape sans objet dans ce magasin (volet non concerné), écartée des comptes et `porteurs` = `{ <chantier>: nom }`, écrits par l'équipe du magasin ; depuis le 08/12/2026, `adhesions` = `{ <chantier>: { adhesion (partant, attente, reticent), raison, cible, commentaire, le } }`, écrit par l'équipe, jamais renvoyé au franchisé ; quand un chantier a des étapes, l'état suit (toutes faites = état « fait », au moins une = état « en partie »), daté du dernier jour fait. Le franchisé lit, pour ses magasins, l'état, les étapes et le porteur des seuls chantiers partagés par `animation_franchise()` (clé `deploiements`, 0057) | `deploiements` (partie magasin) |
| `constats` | Constats de campagne ; chaque point d'une campagne en cours se lit comme une tâche du magasin (faite = point constaté fait) ; le franchisé marque fait ou rouvre ses propres constats par `constat_campagne_franchise` (0051) | `campagnes` (partie constats) |
| `preparation` | Prochaine visite : date, heure, notes ; vague 7 : `sujets` (sujets de l'ordre du jour cochés) et `libres` (sujets ajoutés à la main) | `preparations_visites` |
| `ouverture` | Étapes d'une ouverture (identifiants des étapes de la clé `parcours_ouverture`, au départ `contrat`, `local`, `travaux`, `recrutement`, `formation`), chacune `prevu` (vide = calculée depuis le délai type), `fait` (AAAA-MM-JJ), `qui` et `note` facultatifs, `par`, `maj` ; la dernière étape reste la date d'ouverture du magasin (0035). Depuis le 08/12/2026, `reprise` facultatif : `{ date, repreneur, etapes }` (étapes de la clé `parcours_reprise`), sans migration. Saisie par le Directeur, les RR et les Coachs de leurs magasins. Depuis le 09/12/2026, étape `implantation` (implantation des produits) toujours présente ; sans rien d'enregistré, l'ancienne date `store_overrides.implantation` en tient lieu. Le franchisé lit les `etapes` de ses magasins (jamais `reprise`) par `animation_franchise()` (clé `ouvertures`, 0058) et date ou rouvre une étape qui lui revient par `etape_ouverture_franchise(p_store, p_etape, p_fait)` | `ouvertures_magasins` |
| `concurrence` | Analyse de la concurrence (0038 pour la rubrique ; forme du 08/12/2026, sans migration) : objet `{ rayon, concurrents }`, `rayon` = 2, 5 ou 10 km ; `concurrents` = liste de `{ id, nom, famille, enseigne, activite, adresse, distance, siren, source, tranche, caPublie, caSaisi, complementaire, notes, remarque, par, le }`, `famille` = `gms`, `independante`, `reseau` ou `bar`, `source` = `annuaire` (Annuaire des entreprises, lu depuis le navigateur) ou `saisie`, `tranche` = tranche d'effectif INSEE du site, `caPublie` = `{ montant, annee }` seulement pour une entreprise à un seul établissement, `caSaisi` = € HT corrigé par l'équipe, `notes` de 1 à 5 sur `prix`, `gamme`, `animation`, `surPlace`, `notoriete`, `releves` (10/12/2026) = liste de `{ id, ref, produit, prix, prixVandB, promo, le, par }`, prix en € TTC, `ref` = produit du panier de référence (vide pour un produit libre). L'ancienne forme (`ajoutes`, `masques`, `notes`, `lus` des « Concurrents à 2 km ») est relue : les concurrents ajoutés à la main sont repris. Depuis 0070, le franchisé la lit (`concurrence_franchise()`) et la tient (`ecrire_concurrence()`) sur ses magasins | `concurrents_magasins` |
| `mot_franchise` | Le mot du franchisé avant une visite à venir (0038) : liste de `{ visite, date, marche, bloque, besoin, par, le }`, une entrée par visite, 12 au plus. Écrit par le franchisé avec `ecrire_mot_franchise` ; l'équipe le lit dans son périmètre, seul le Directeur peut le corriger ou l'effacer (contrôle `garde_mot_franchise`) | `mots_franchise` |

| `objectifs` | Objectifs chiffrés du magasin (0042, refonte vague 3) : liste de `{ id, indicateur, mode, depart, moisDepart, cible, echeance, taches, par, creeLe, visite, clos }`. `indicateur` = `pmCave`, `fluxCave`, `caCave`, `pmBar`, `fluxBar`, `caBar`, `caExt` ou `marge` ; `mode` = `valeur` (chiffre du mois) ou `evolution` (écart en % avec le même mois un an plus tôt) ; `taches` = clés des tâches rattachées. L'avancement n'est pas rangé : l'app le calcule sur les chiffres de la caisse. Objectif qualitatif (14/11/2026) : `nature` = `qualitatif`, avec `titre`, `description`, `echeance`, `etat` (vide = avancement lu dans les tâches des priorités, sinon `voie`, `retard` ou `atteint` réglé à la main) ; absent = chiffré. Équipe seulement, jamais renvoyé au franchisé | `objectifs_magasins` |

| `plan` | Plan d'action du magasin (0043, refonte vague 4) : 3 priorités au plus, liste de `{ id, titre, objectif, statut, bilan, creeLe, par, closLe, revueLe }` ; `objectif` = numéro d'un objectif chiffré du magasin ; `statut` = `active`, `atteinte` ou `abandonnee`. Les tâches s'y rattachent par leur champ `priorite`. Mesure en caisse facultative (0047, choix 184) : `mesure = { indicateur, attendu, depuis, source }`, `indicateur` = `ca`, `caCave`, `caBar`, `caExt`, `fluxCave`, `fluxBar`, `pmCave`, `pmBar` ou `marge`, `attendu` = gain par mois, `depuis` = AAAA-MM (mois qui suit la création). Le franchisé lit titres, statuts et mesure par `plans_franchise()`, jamais l'objectif | `plans_magasins` |

| `integration` | Parcours d'intégration du magasin (0044, refonte vague 5) : `{ etapes: { <id d'étape>: { faite, par } } }`, `faite` = AAAA-MM-JJ. Les étapes elles-mêmes sont la clé `parcours_integration` d'`app_config`. Le franchisé le lit par `animation_franchise()` | `integration_magasins` |

| `equipements` | Équipements mis à disposition du magasin (0046, Joseph 14/11/2026) : liste de `{ id, categorie, precision, quantite, annee, valeur, note, par, le }` ; `categorie` = `tireuse`, `froid`, `barnum`, `stand`, `mobilier`, `camion`, `remorque`, `manutention`, `electricite`, `glacieres`, `paiement`, `signaletique`, `verres` ou `autre` ; `valeur` = prix d'achat HT de la ligne. Tenue par l'équipe ; le franchisé la lit pour ses magasins par `animation_franchise()` (clé `equipements`) et la modifie par `ecrire_equipements(p_store, p_liste)` (ses magasins seulement, liste entière, 200 lignes au plus). Le nombre de tireuses préremplit le simulateur du parc | `equipements_magasins` |
| `operations` | Journal des opérations commerciales (0047, choix 185, Joseph 15/11/2026) : liste de `{ id, type, titre, jour, univers, cout, note, par, le }` ; `type` = `degustation`, `soiree`, `promotion`, `evenement`, `partenariat`, `communication` ou `autre` ; `univers` = `tout`, `cave`, `bar` ou `exterieur` ; `cout` = coût HT. Bilan calculé à l'écran (caisse du mois face à l'an passé, moins la tendance des 3 mois d'avant). Tenu par l'équipe ; le franchisé le lit par `animation_franchise()` (clé `operations`) et le modifie par `ecrire_operations(p_store, p_liste)` (ses magasins seulement, liste entière, 300 lignes au plus) | `operations_magasins` |
| `exterieur` | Plan d'action « Marché extérieur » (0048, Joseph 16/11/2026) : objet `{ rayon, objectif, cibles, centre, communes }`, `centre` = `{ adresse, lat, lon }` facultatif, autre point de départ du repérage (adresse d'un concurrent, par exemple) ; `communes` = codes INSEE des communes prospectées, choisis à la main (16/12/2026, sans migration ; absent = proposition de l'app, les communes du rayon plus proches de ce magasin que de tout autre V and B) ; `rayon` = 5, 10 ou 20 km ; `objectif` = CA extérieur visé sur un an (€ HT) ; `cibles` = liste de `{ id, nom, categorie, detail, adresse, distance, siren, source, contact, membres, caSite, evenements, contrat, notes, caVise, offre, par, le }` (`membres` = salariés du site, licenciés ou membres selon le type ; `caSite` = CA du site saisi, € HT ; `evenements` = événements par an d'une association ou d'un club, 08/12/2026, sans migration ; depuis 0049, les actions d'une cible sont des tâches de la rubrique `actions` ; `contrat` = `{ ca, ecrit }` pour un contrat déjà en cours, CA annuel € HT facultatif, absent sinon ; `lancement` = mois où l'on commence à travailler la cible, `AAAA-MM`, vide = maintenant ; `journal` = notes datées `[{ id, texte, par, le }]`, 100 au plus, 29/12/2026, sans migration), `categorie` = `entreprise`, `prescripteur`, `association`, `sport` (club sportif ou salle de sport, 16/12/2026), `club` ou `chr`, `source` = `annuaire` (Annuaire des entreprises de l'État, lu depuis le navigateur, sans clé) ou `saisie`, `notes` = notes de 1 à 5 sur `potentiel`, `visibilite`, `prescription`, `recurrence`, `cause`, `offre` = simulateur lié (`exterieur`, `remises_b2b`, `soiree` ou vide). Matrice calculée à l'écran. Tenu par l'équipe ; le franchisé le lit par `animation_franchise()` (clé `exterieur`) et le modifie par `ecrire_exterieur(p_store, p_plan)` (ses magasins seulement, objet entier, 300 cibles au plus) | `exterieur_magasins` |

Champs ajoutés aux tâches (rubrique `actions` et plans d'action des visites, sans migration de structure, 0043) : `statut`
(`en_cours`, `bloquee` ; absent = à faire), `raison` (ce qui bloque, 300 caractères), `priorite` (numéro d'une priorité
du plan). Remarques internes d'une visite (Joseph, 10/11/2026) : rubrique `notes`, champs `visite` (numéro de la visite)
et `appreciation` (`satisfaisante`, `mitigee`, `preoccupante`) ; jamais dans le compte rendu ni renvoyées au franchisé.

Ajouter une rubrique = une migration qui remplace la contrainte (modèle : `0011_preparation_visites.sql`).

### Animation de l'équipe et demandes des franchisés (0043, refonte vague 4)

| Table | Contenu | Clé |
| --- | --- | --- |
| `journal_perso` | Mon journal du Directeur (0071) : `user_id` (compte qui l'a écrit, `auth.uid()` par défaut), `store_name`, `vu_le` (date du passage), `commentaire` (5 000 caractères au plus), `cree_le`, `maj_le` ; `photos` (0072) = liste de `{ chemin, taille }`, 12 au plus, fichiers dans le seau privé `journal` sous `<uid>/…`, lus, ajoutés et supprimés par ce seul compte s'il est Directeur. Lecture et écriture : le compte qui a écrit la ligne, seulement s'il est Directeur ; personne d'autre (ni Direction, ni Administrateur, ni un second Directeur). Rien n'en sort ailleurs | `id` |
| `usage_jour` | Usage de l'app (0073) : `user_id`, `jour` (heure de Paris), `rubrique` (clé `a-z0-9-`, la fiche magasin par onglet : `magasin-budget`), `secondes` actives, `ouvertures`. Aucune lecture ni écriture directe : `noter_usage(rubrique, secondes, ouvertures)` ajoute au cumul du compte connecté seul (900 s au plus par envoi, 24 h par jour) ; `usage_comptes(depuis)` rend les cumuls de tous les comptes au Directeur, à personne d'autre | `user_id, jour, rubrique` |
| `entretiens` | Entretien mensuel RR–Coach : `coach`, `mois` (AAAA-MM), `notes`, `engagements` (`[{ id, texte, echeance, tenu }]`, 3 au plus), `remarques` (du Coach), `fait_le`, `par`, `maj_le`. Lecture : Directeur, RR des Coachs qu'il encadre (`coachs_encadres()`), le Coach pour les siens (`mon_coach()`). Écriture : Directeur et RR encadrant ; le Coach écrit seulement ses remarques par `remarque_entretien` | `id` ; unique `coach`, `mois` |
| `demandes` | Demandes des franchisés au siège : `magasin`, `franchise`, `theme` (`achats`, `travaux`, `marketing`, `caisse`, `juridique`, `autre`), `titre`, `statut` (`nouvelle`, `en_cours`, `attente`, `resolue`), `echanges` (`[{ par, role, texte, le }]`), `ouverte_le`, `premiere_reponse_le`, `resolue_le`, `maj_le`. Lecture : Directeur et équipe sur ses magasins ; aucune écriture directe, tout passe par les fonctions | `id` |

### Agenda (toute l'équipe lit et écrit)

| Table | Contenu |
| --- | --- |
| `events` | Événements : réunions, séminaires, formations ; `type` = `event`, `reunion` ou `formation` ; `invites` = magasins invités (0025, posés par le Directeur ou un RR seulement, contrôle `garde_invites`) ; `heure` (HH:MM, heure de Paris) et `html` (contenu mis en forme, 200 000 caractères au plus, nettoyé par l'app à chaque affichage), 0030 |
| `leaves` | Congés d'un Coach (`role` = `cs`) ou d'un RR (`dr`). Plus lue par l'app depuis le 22/10/2026 (absences retirées) ; gardée en base et dans la sauvegarde |

### Agenda dans Google Agenda (aucun accès direct, 0034)

| Table | Contenu | Clé |
| --- | --- | --- |
| `agenda_jetons` | Lien secret de chaque personne de l'équipe (`jeton`, 64 caractères) et son nom tel qu'écrit dans les visiteurs | `user_id` |

`mon_agenda(p_nom, p_nouveau)` (équipe seulement) crée ou renvoie le jeton du compte ; `p_nouveau` le remplace, l'ancien
lien ne marche plus. `agenda_du_jeton(p_jeton)` (rôle `service_role` seulement, appelée par la fonction Supabase
« agenda ») renvoie de 30 jours avant à un an après : les visites où la personne est visiteur, sur ses magasins (tous
pour le Directeur), sans les appels, points et feuilles, avec l'heure de la préparation ; les événements, réunions et
formations du réseau.

### Accès et périmètre

| Table | Contenu | Accès |
| --- | --- | --- |
| `acces_franchises` | Compte franchisé → nom du franchisé → ses magasins | lecture Directeur ; écriture par fonctions |
| `perimetre_equipe` | Pour chaque magasin : son Coach et les RR qui le suivent. Recopié par l'app du Directeur à chaque chargement (`maj_perimetre_equipe`) | lecture Directeur ; écriture par fonction |
| `campagnes_regions` | Campagnes régionales, tenues par leur RR | lecture équipe ; écriture RR auteur ou Directeur |
| `sauvegarde_cloisonnement` | Copie d'`app_config` avant le passage de `0005` (19/10/2026) | lecture Directeur |
| `journal_migrations` | Une ligne par migration passée en ligne, avec sa date | lecture Directeur |
| `acces_temporaires` | Dernier jour d'accès d'un compte (0059) ; le lendemain, `mon_role()` renvoie `expire` et le compte ne lit plus rien | aucun accès direct ; `definir_fin_acces` (Directeur) |
| `droits_reglages` | Interrupteurs du réseau (0059) : `coach_valide_budget` (non par défaut), `controle_gestion_parametres` (oui par défaut) | aucun accès direct ; `droits_du_reseau()` (lecture), `regler_droit` (Directeur) |
| `administrateurs` | Collaborateurs (RR, Coach, Direction) désignés Administrateur par le Directeur (0060) : ils gèrent les utilisateurs, les droits et les process, jamais un Directeur ni un autre Administrateur | aucun accès direct ; `designer_administrateur` (Directeur) |
| `acces_journal` | Journal des accès (0059) : qui, quand, quel compte, quelle action (rôle, coupure, magasins, fin d'accès, contrôle de gestion, interrupteur, et depuis la fonction « comptes » : création, mot de passe, suppression). Écrit par des déclencheurs (sur `auth.users`, `acces_franchises`, `acces_temporaires`, `droits_reglages`, `pilotage.controle_gestion`) | lecture Directeur ; écriture par déclencheurs et fonction « comptes » |

### Échanges (aucun accès direct, fonctions seulement)

| Table | Contenu |
| --- | --- |
| `messages` | Messages : à deux (`destinataire`) ; groupe d'un magasin (`store`, avec `equipe` = fil « Équipe seule », jamais lu par le franchisé) ; groupe libre (`groupe`, et `destinataire` = `groupe:<id>` pour qu'une ancienne version de `messagerie` ne le montre qu'à son auteur, 0018) ; `pieces` = fichiers joints ; depuis 0045 : `repond_a` (message cité, même fil), `modifie_le` (modification par l'auteur dans les 15 minutes), `epingle_le` et `epingle_par` (épingle de la conversation), `demande` (demande au siège née du message), `lot` partagé par un envoi à plusieurs magasins |
| `messages_reactions` | Réactions courtes (0045) : message, compte, nom, `vu`, `merci` ou `accord` ; une par compte et par réaction. Aucun accès direct |
| `messages_lus` | Dernière lecture de chaque compte, par magasin, personne ou groupe (`groupe:<id>`) et par sujet (`messages`, `visites`, `equipe` pour « Équipe seule ») |
| `groupes` | Groupes libres (0018) : nom, `membres` (clés des personnes : `directeur`, `rr:<id>`, `coach:<nom>`, `franchise:<nom>`), créateur. Créés par le Directeur ou un RR ; un RR n'invite que l'équipe et les franchisés de ses magasins |
| `communications` | Communications du réseau ; `magasins` vide = tout le réseau ; `html` = version mise en forme ; `a_la_une` = en tête jusqu'à ce jour inclus (0014) |
| `communications_pouces`, `communications_commentaires` | J'aime et commentaires des communications |
| `communications_lectures` | Première lecture d'une communication par chaque compte franchisé |
| `communications_connaissances` | « J'ai pris connaissance » (0044) : communication, compte franchisé, date ; une seule fois. Demandée par la colonne `communications.connaissance` (posée par l'auteur ou le Directeur). Aucun accès direct |
| `pratiques_lectures` | Première fois qu'un compte franchisé voit une bonne pratique (identifiant de la pratique dans `bonnes_pratiques`), 0023. Aucun accès direct |
| `reunions_presences` | Réponse du franchisé (`present`/`absent`) et pointage de l'équipe pour chaque magasin invité à un événement, 0025. Aucun accès direct |
| `questions_eclair` | Sondages : de 1 à 5 questions (`questions`, chacune oui/non, choix ou note ; 0029), destinataires (`cible` : `franchises`, `equipe`, `tous` ; 0029), magasins visés (vide = tout le réseau), date de fin, anonymat, rôle de l'auteur, 0026. Aucun accès direct |
| `questions_participations` | Qui a répondu à un sondage (compte), sans la réponse ni l'heure, 0026. Aucun accès direct |
| `questions_reponses` | Réponses : une valeur par question (`valeurs`, 0029), rôle du répondant, régions ; nom et magasins seulement pour une question nominative ; identifiant tiré au hasard, 0026. Aucun accès direct |
| `pratiques_proposees` | Bonnes pratiques proposées par un franchisé (magasin, titre, texte), état (`proposee`, `publiee`, `refusee`) et pratique publiée, 0027. Aucun accès direct |
| `challenges` | Challenges du mois : indicateur (`ca`, `pm_cave`, `pm_bar`), mois, magasins en compétition, rang montré ou non aux franchisés, 0028. Aucun accès direct |
| `pratiques_pouces`, `pratiques_commentaires` | J'aime et commentaires des bonnes pratiques |
| `visites_pouces`, `visites_commentaires` | J'aime et commentaires des comptes rendus de visite, depuis le fil d'actualité (0022). Lus et écrits par `reactions_visites`, `basculer_pouce_visite`, `commenter_visite`, `supprimer_commentaire_visite`, seulement sur une visite que le compte voit (`visite_visible` : franchisé = ses magasins hors appels et points, Coach et RR = leurs magasins, Directeur = toutes) |

### Notifications sur le téléphone (aucun accès pour les comptes, 0016)

| Table | Contenu | Clé |
| --- | --- | --- |
| `abonnements_push` | Appareils où une personne a activé les notifications : adresse d'envoi du navigateur (`endpoint`), compte (`user_id`), clés de chiffrement de l'appareil | `endpoint` |
| `cles_push` | La paire de clés d'envoi, créée par la fonction « notifier » à son premier appel | `id` = 1 |

Le compte connecté s'abonne ou se désabonne par `abonner_appareil` / `desabonner_appareil`. Seule la fonction
Supabase « notifier » (`supabase/functions/notifier/index.ts`, clé `service_role` côté Supabase) lit ces tables et
appelle `notifications_a_envoyer` : destinataire d'un message privé de moins de 10 minutes écrit par l'appelant ;
groupe d'un magasin (0018) : franchisés (sauf « Équipe seule ») et Coach du magasin, plus le RR ou le Directeur s'ils sont cités ou ont déjà écrit dans le fil ; groupe libre : tous ses membres ;
franchisés du magasin pour un compte rendu de visite des 7 derniers jours saisi par l'équipe (pas les appels).
`notifications_tache` (0024) : porteurs d'une tâche non faite, créée aujourd'hui ou hier, par un auteur qui voit le
magasin ; chaque porteur doit voir le magasin (une tâche « Équipe seule » ne part jamais vers un franchisé).
`notifications_une` (0024) : franchisés des magasins visés par une communication encore à la une, quand l'appelant est
le Directeur ou le RR qui l'a écrite.
`notifications_animation` (0030) : un nouveau contenu, une seule fois (table `notifications_envoyees`, fermée ; les contenus
d'avant 0030 y sont notés), jamais à son auteur. Sondage de l'appelant encore ouvert : ses destinataires. Réunion ou
formation à venir avec invités, annoncée par le Directeur ou un RR (ses magasins seulement) : franchisés et Coachs des
magasins invités. Communication de l'appelant de moins d'un jour : franchisés, Coachs et RR des magasins visés, et le
Directeur. Bonne pratique existante : tout le réseau. Campagne pas terminée, du Directeur ou du RR qui la tient :
franchisés, Coachs et RR des magasins concernés envoyés par l'app, recoupés avec ceux de l'appelant.

| Table | Contenu | Clé |
| --- | --- | --- |
| `notifications_envoyees` | Contenus déjà notifiés (`genre` : sondage, evenement, communication, pratique, campagne ; `cle` : son identifiant), 0030 | `genre`, `cle` |

### Historique des modifications (aucun accès direct, 0036)

| Table | Contenu | Clé |
| --- | --- | --- |
| `historique_modifications` | Une ligne par ajout, changement ou suppression dans `visits`, `store_finance`, `suivi_magasins` (sauf rubriques `preparation` et `sante_sauvegarde`), `store_overrides` et `reassigns` : quand (`le`), compte, rôle, auteur (nom du Coach, identifiant du RR, nom du franchisé ; vide pour le Directeur), table, opération, magasin, rubrique (clé de suivi ou mois des chiffres), ligne `avant` et `apres` en jsonb, `remis_le`. Un enregistrement qui ne change que la date de mise à jour n'est pas noté. Gardé 12 mois | `id` |

Écrite par le déclencheur `noter_modification` (posé sur les cinq tables, y compris quand l'écriture vient d'une
fonction). Lue par `historique_modifications` et remise par `remettre_modification`, Directeur seul.

### Rapports de l'onglet Pilotage (aucun accès direct, 0050)

| Table | Contenu | Clé |
| --- | --- | --- |
| `rapports` | Un rapport enregistré : `auteur` (compte), `auteur_nom`, `auteur_role`, `titre` (120 caractères au plus), `definition` (jsonb : `lignes`, `indicateurs`, `filtres`, `periode`, `colonnes`, `affichage`, `tri` ; jamais de chiffres), `modele` (proposé par le siège, Directeur seul), `publics` (rôles à qui le modèle est proposé : `rr`, `coach`, `franchise`, au moins un), `partage` (partagé avec l'équipe, équipe seule), `cree_le`, `maj_le`. 200 rapports par compte au plus | `id` |

Chacun recalcule les chiffres avec ses propres droits : un rapport partagé ne montre à personne plus que ce qu'il voit
déjà. Lue par `rapports_du_compte()` (les siens, les modèles du siège dont il fait partie du public (le Directeur les voit tous), et pour l'équipe ceux partagés ; jamais un rapport
de l'équipe pour un franchisé), écrite par `enregistrer_rapport` et `supprimer_rapport` (l'auteur, ou le Directeur pour un
modèle).

### Comptes (fonction « comptes », 23/10/2026 ; tous les comptes depuis le 11/12/2026)

La fonction Supabase « comptes » (`supabase/functions/comptes/index.ts`, clé `service_role` côté Supabase seulement)
crée, réinitialise et supprime les comptes Auth. Elle relit le rôle de l'appelant dans `auth.users` (Directeur seul,
refusé à sa fin d'accès). `creer` refuse un compte de l'équipe, sauf avec `equipe: true` (page Utilisateurs) ;
`reinitialiser` vaut pour tout compte sauf le sien ; `supprimer` refuse le sien et celui d'un Directeur. Chaque action
est notée dans `acces_journal`. Un compte créé reçoit un mot de passe provisoire et
`user_metadata.mot_de_passe_provisoire = true` : l'app impose de le changer à la connexion. L'accès lui-même reste
ouvert par `ouvrir_acces_franchise` ; supprimer le compte efface sa ligne d'`acces_franchises` (`ON DELETE CASCADE`).
Aucun e-mail n'est envoyé par Supabase : le Directeur transmet les identifiants.

## Clés d'`app_config`

| Clé | Contenu | Forme |
| --- | --- | --- |
| `store_adds` | **Liste des magasins** (nom `n`, `code` à 3 chiffres, département, ouverture, adresse, position…) | tableau |
| `store_renames` | Renommages : ancien nom → nouveau nom | objet |
| `store_deletes` | Magasins retirés (fichier de base de l'ancienne app seulement) | tableau de noms |
| `drs_data` | Directeur (`directeur`), RR (`drs`), RR de chaque Coach (`cs_dr`) et ses changements datés (`dr_assigns`) | objet |
| `cs_deletes` | Coachs historiques supprimés | tableau de noms |
| `params` | Réglages de charge : durées, plafonds, poids, seuils | objet |
| `grille_ninebox` | Critères et pondération de la nine box | objet |
| `grilles_audit` | Grilles d'audit : hygiène, excellence, marge et audits ajoutés (`libelle`), `supprimee` = date de retrait (résultats gardés) | objet |
| `bonnes_pratiques` | Bonnes pratiques du réseau (photos, photo d'en-tête `entete` choisie parmi elles, J'aime d'origine) | tableau |
| `campagnes` | Liste des campagnes nationales (constats dans `suivi_magasins`) | objet `{ liste }` |
| `deploiements` | Thématiques suivies, ou chantiers de déploiement (état par magasin dans `suivi_magasins`) ; champs facultatifs depuis le 07/12/2026 : `etapes` (`[{ id, libelle, volet }]`, dans l'ordre, rangées par volet ; `volet` facultatif depuis le 11/12/2026), `magasins` (magasins concernés ; absent = tous), `debut`, `cible` (fin visée), `description`, `franchise` (vrai = partagé avec les franchisés concernés : `animation_franchise()` le leur renvoie sans la liste `magasins`, 0057). Écrit par le Directeur seul | objet `{ thematiques }` |
| `derniere_sauvegarde` | Date de la dernière sauvegarde complète | texte |
| `rituels` | Rituels d'animation suivis (vague 4, 33A) : `[{ type, actif, libelle }]`, `type` = `visite`, `entretien`, `reunion` ; réglés par le Directeur, sans migration | tableau |
| `temps_forts` | Temps forts de l'année (vague 5, 48A) : `[{ id, nom, debut, fin, annonce, detail }]`, `annonce` = jours avant le début (45 par défaut) ; réglés par le Directeur ; le franchisé les lit par `animation_franchise()` (0044) | tableau |
| `parcours_ouverture`, `parcours_reprise` | Étapes d'une ouverture et d'une reprise (08/12/2026 ; `implantation` ajoutée par l'app si absente, 09/12/2026 ; `parcours_ouverture` lu par le franchisé, 0058) : `[{ id, libelle, avant, responsable }]`, `avant` = jours avant la date d'ouverture ou de reprise (0 à 730), `responsable` comme pour `parcours_integration` ; absent = étapes par défaut de l'app ; réglé par le Directeur | tableau |
| `parcours_integration` | Étapes du parcours des 6 premiers mois (vague 5, 50A) : `[{ id, libelle, jour, responsable }]`, `jour` = J+N après l'ouverture, `responsable` = `coach`, `rr`, `directeur`, `franchise` ; absent = parcours par défaut de l'app ; réglé par le Directeur | tableau |
| `campagnes` (champs ajoutés, vague 5) | Chaque campagne peut porter `tempsFort` (identifiant d'un temps fort), `jalons` (`[{ id, type, libelle, date }]`, `type` = `commande_debut`, `commande_fin`, `reception`, `installation`, `facturation`, `autre`) et `univers` (`cave`, `bar` ; absent = tout le magasin) mesuré par l'effet en caisse ; sans migration | — |
| `demandes_themes` | Interlocuteur de chaque thème des demandes des franchisés (vague 4, 37A) : thème → personne ou service ; réglé par le Directeur, sans migration | objet |
| `concurrence_reperes` | Repères de l'analyse de la concurrence (08/12/2026, sans migration) : `caParSalarie` (€ HT par famille `gms`, `independante`, `reseau`, `bar`, pour estimer le CA par l'effectif) et `enseignes` (`[{ nom, famille, caMoyen }]`, `caMoyen` = CA moyen d'une boutique, € HT) et `panier` (10/12/2026, `[{ id, libelle, univers, prixConseille }]`, produits à relever chez les concurrents ; `univers` = `cave`, `bar` ou `exterieur` (11/12/2026, absent = `cave`), `prixConseille` = prix de vente conseillé V and B en € TTC ou `null` ; absent = proposition de l'app, vide = panier vidé par le Directeur). Réglée dans Paramètres › Réglages › Concurrence. Absente = valeurs par défaut de l'app. Écrite par le Directeur | objet |

Clés de l'ancienne app encore en base (constaté le 21/10/2026) mais plus lues : `contacts`, `col_state`,
`cs_arrivees`, `initial_reassign_done`, `initial_reassign_v2`.

## Fonctions

Toutes en `SECURITY DEFINER`, appelables par les seuls comptes connectés, et refusent si le rôle ne convient pas.

| Domaine | Fonctions | Migration |
| --- | --- | --- |
| Rôle du compte | `mon_role`, `est_equipe`, `est_directeur`, `mon_acces`, `mes_magasins`, `mon_rr`, `mon_nom`, `ma_cle` | 0004, 0005, 0006 |
| Périmètre | `magasins_visibles`, `maj_perimetre_equipe`, `magasins_messagerie`, `peut_ecrire_magasin`, `franchise_de_mes_magasins` | 0005, 0006, 0015 |
| Accès franchisés | `ouvrir_acces_franchise`, `maj_acces_franchise`, `couper_acces_franchise`, `liste_acces_franchises` | 0004 |
| Accès de l'équipe | `ouvrir_acces_equipe`, `couper_acces_equipe`, `renommer_acces_coach`, `liste_acces_equipe` | 0005 |
| Espace franchisé | `espace_franchise` (sans les tâches de l'équipe seule depuis 0019, avec `mots_franchise` depuis 0038), `reperes_reseau` (interne : médiane, quart supérieur et, depuis 0020, quart inférieur `quartBas`), `reperes_equipe` | 0004, 0005, 0019, 0020, 0038 |
| Actions du franchisé | `franchise_du_magasin`, `ajouter_action_franchise`, `marquer_action_franchise` (tâche de l'équipe seule introuvable, 0019), `statut_action_franchise` (À faire, En cours, Bloquée avec sa raison, 0043), `tache_exterieur_franchise` (crée, modifie ou supprime une tâche marquée `exterieur` de ses magasins, 0049), `constat_campagne_franchise` (point d'une campagne marqué fait depuis sa tâche, sur ses magasins ; ne rouvre que ses propres constats, 0051) | 0007, 0019, 0043, 0049, 0051 |
| Prise de connaissance | `demander_connaissance(p_id, p_oui)` (Directeur, ou RR auteur), `prendre_connaissance(p_id)` (franchisé, communication visible qui la demande ; vaut lecture), `connaissances()` (franchisé : sa propre date ; équipe : franchisés de ses magasins qui l'ont donnée et ceux qui manquent ; Directeur : tous) | 0044 |
| Animation du franchisé | `animation_franchise()` (franchisé : temps forts, parcours d'intégration et son suivi, équipements de ses magasins depuis 0046, opérations commerciales depuis 0047, plan marché extérieur depuis 0048, chantiers partagés depuis 0057, étapes d'ouverture de ses magasins et modèle des étapes depuis 0058) ; `etape_ouverture_franchise()` (franchisé : date ou rouvre une étape d'ouverture de ses magasins dont il est le responsable) ; `ecrire_equipements()` (franchisé : équipements de ses magasins) ; `ecrire_operations()` (franchisé : opérations de ses magasins) ; `ecrire_exterieur()` (franchisé : plan marché extérieur de ses magasins) | 0044, 0046, 0047, 0048, 0057, 0058 |
| Rapports du Pilotage | `rapports_du_compte()`, `enregistrer_rapport(p_id, p_titre, p_definition, p_modele, p_partage, p_publics)`, `supprimer_rapport(p_id)` (tous les rôles ; modèle : Directeur ; partage : équipe) | 0050 |
| Plan d'action du magasin | `plans_franchise()` (franchisé : titres, statuts, bilans et mesure en caisse des priorités de ses magasins, sans l'objectif chiffré) | 0043, 0047 |
| Entretiens RR–Coach | `coachs_encadres()`, `mon_coach()` (internes) ; `remarque_entretien(p_id, p_texte)` (le Coach, ses entretiens) | 0043 |
| Demandes des franchisés | `creer_demande`, `mes_demandes`, `completer_demande` (franchisé, ses magasins, 20 demandes par jour au plus) ; `repondre_demande` (équipe, ses magasins ; la base pose l'auteur, la première réponse et la résolution) | 0043 |
| Mot avant la visite | `ecrire_mot_franchise` (franchisé, visite à venir de son magasin, hors appels et points) ; `espace_franchise` renvoie la clé `mots_franchise` depuis 0038 | 0038 |
| Messagerie | `messagerie`, `envoyer_message`, `envoyer_a`, `marquer_lu`, `marquer_lu_personne`, `supprimer_message`, `renommer_magasin_messages`, `pieces_propres` | 0006 |
| Échanges en groupe | `peut_inviter`, `creer_groupe`, `modifier_groupe`, `supprimer_groupe`, `quitter_groupe`, `peut_ecrire_fil`, `envoyer_fil`, `marquer_lu_fil`, `compte_lit_magasin` (interne) ; `messagerie` renvoie aussi les groupes (version 4) | 0018 |
| Gestes sur les messages | `ecrire_fil`, `ecrire_a` (envoi avec citation `p_repond_a`, mêmes contrôles qu'`envoyer_fil` et `envoyer_a`), `modifier_message` (auteur, 15 minutes), `epingler_message` (toute personne qui lit le message), `reagir_message`, `peut_lire_message` et `prenom_franchise` (internes) ; `demande_depuis_message` (équipe, message d'un magasin de son périmètre) ; `ecrire_magasins` (équipe, ses magasins, « {prénom} » remplacé) ; `messagerie` en version 5 (nouvelles colonnes et réactions) | 0045 |
| Communications | `communications`, `communication_visible`, `publier_communication`, `supprimer_communication`, `basculer_pouce_communication`, `commenter_communication`, `supprimer_commentaire_communication` | 0008 |
| Lecture des communications | `lire_communications` (franchisé), `lectures_communications` (Directeur, Responsable Régional pour ses magasins) | 0013 |
| Communication à la une | `mettre_a_la_une` (auteur ou Directeur, date entre aujourd'hui et un an), `a_la_une` (communications visibles encore à la une) | 0014 |
| Bonnes pratiques | `reactions_pratiques`, `pratique_visible`, `basculer_pouce_pratique`, `commenter_pratique`, `supprimer_commentaire_pratique` | 0010 |
| Comptes rendus de visite | `reactions_visites`, `visite_visible`, `basculer_pouce_visite`, `commenter_visite`, `supprimer_commentaire_visite` | 0022 |
| « Vu par » des bonnes pratiques | `lire_pratiques` (franchisé, pratiques existantes seulement), `lectures_pratiques` (Directeur, Responsable Régional pour les franchisés de ses magasins), `pratiques_existantes` (interne) | 0023 |
| Réunions et formations | `reunions_franchise` (avec type, heure et contenu depuis 0030), `repondre_reunion` (franchisé, ses magasins invités, réponse jusqu'au dernier jour) ; `presences_reunions`, `pointer_presence` (équipe, ses magasins, pointage dès le premier jour) | 0025, 0030 |
| Sondages | `publier_sondage` (Directeur ; RR sur ses magasins), `supprimer_question`, `resultats_questions` (Directeur ; RR pour ses magasins et sa région, relance des franchisés, Coachs et RR) ; `questions_franchise` (franchisé), `questions_equipe` (Coach ; RR pour les sondages du Directeur), `repondre_sondage` (une réponse par compte, à toutes les questions) ; `publier_question`, `repondre_question` (anciennes écritures d'une question seule) ; `magasins_questions`, `nom_rr`, `destinataire_sondage`, `destinataires_sondage`, `sondages_pour_moi`, `question_valable`, `reponse_valable` (internes ; réponses libres `chiffre` et `texte` des remontées depuis 0043) | 0026, 0029, 0043 |
| Propositions de bonnes pratiques | `proposer_pratique`, `mes_propositions` (franchisé, ses magasins) ; `propositions_pratiques`, `traiter_proposition` (équipe, ses magasins ; Directeur, tous) | 0027 |
| Challenges | `creer_challenge`, `supprimer_challenge` (Directeur ; RR sur ses magasins) ; `challenges_equipe` (équipe, chiffre de ses seuls magasins) ; `challenges_franchise` (rang et podium sans chiffre) ; `classement_challenge` (interne) | 0028 |
| Historique des modifications | `historique_modifications(p_depuis, p_limite)` (Directeur, 90 jours par défaut, sans l'identifiant du compte) ; `remettre_modification(p_id)` (Directeur, une suppression, si rien n'a pris sa place) ; `noter_modification` (déclencheur) | 0036 |
| Campagnes régionales | `campagne_region_permise` | 0005 |
| Fichiers | `photo_visible`, `piece_visible` (fichiers d'une tâche de l'équipe seule refusés au franchisé, 0019) | 0004, 0009, 0019 |
| Notifications | `abonner_appareil`, `desabonner_appareil` (compte connecté) ; `comptes_de_cle`, `notifications_a_envoyer`, `notifications_tache`, `notifications_une`, `notifications_animation`, `notifications_budget` (un commentaire « équipe seule » du budget ne part jamais au franchisé, 0053), `comptes_concernes` (fonction « notifier » seule) | 0016, 0024, 0030, 0039, 0053 |
| Accès Direction (0054) | `est_direction`, `lecteur_reseau`, `lecteur_equipe` ; `ouvrir_acces_direction(p_email, p_nom)`, `couper_acces_direction(p_user)`, `liste_acces_direction()` (Directeur seul). Rôle `direction` (nom dans la clé `direction` d'`app_metadata`) : règle `direction_lecture` (lecture seule) sur les tables de l'équipe, écriture dans `suivi_magasins` rubrique `notes` seulement (`direction_carnet_ajout`, `direction_carnet_modification`), ses `preferences` ; fonctions de lecture de l'équipe réécrites pour l'admettre. Ni messagerie privée, ni accès des franchisés, ni appareils abonnés | 0054 |
| Utilisateurs et droits (0059) | `liste_utilisateurs()`, `definir_role(p_user, p_role, p_nom)` (rôles `directeur`, `rr`, `coach`, `direction`, `controle_gestion` ; nom rangé sous la clé du rôle), `couper_acces(p_user)` (rôle `sans_acces`, rôle d'avant dans `role_avant`, magasins d'un franchisé dans `magasins_avant`), `rouvrir_acces(p_user)`, `definir_fin_acces(p_user, p_fin)`, `regler_droit(p_cle, p_actif)` : Directeur seul, jamais sur son propre compte, jamais zéro Directeur sans date de fin (`autres_directeurs`). `mon_role()` renvoie `expire` après la fin d'accès ; `mon_acces()` donne `fin_acces` et le nom d'un Directeur (`directeur`). `droit_actif(p_cle)`, `droits_du_reseau()` (lecture des interrupteurs). Schéma `pilotage` : `est_controle_gestion()`, `peut_valider_budget()`, `mes_droits()` (clé `valider_budget`), règle `coach_validation` sur `pilotage.budgets` et `garde_budget()` (le Coach dans la branche du RR quand l'interrupteur est ouvert) | 0059 |
| Administrateur et process (0060) | `est_administrateur()` (désigné, rôle `rr`, `coach` ou `direction`, ni coupé ni arrivé à sa fin), `gere_utilisateurs()` (Directeur ou Administrateur), `garde_administrateur(p_user)` (interne : refuse `compte_reserve` sur un Directeur, même coupé, ou un autre Administrateur), `designer_administrateur(p_user, p_oui)` (Directeur seul). Les fonctions de 0059 et celles des accès franchisés de 0004 passent à `gere_utilisateurs()` ; seul le Directeur nomme un Directeur (`directeur_reserve`). `mon_acces()` donne `administrateur`. Règles `administrateur_lecture` sur `acces_journal` et `acces_franchises`. `regler_process(p_process, p_reglage)` écrit la clé `process` d'`app_config` (`ouvertures` : `prevenus` parmi `directeur`, `rr`, `coach` ; `deploiements` : `porteur` `coach` ou `rr`, `prevenus` parmi `rr`, `directeur`) et la note au journal ; aucune écriture directe de la clé | 0060 |
| Notifications des process (0061) | `regler_process('notifications', {événement: [rôles]})` : événements `tacheRetard` (`porteur`, équipe), `visiteRetard`, `nineBox`, `alerteCarnet`, `rapportMois` (équipe : `directeur`, `direction`, `rr`, `coach`), `compteRenduVisite`, `compteRenduEchange`, `alerteBudget`, `commentaireBudget` (équipe et `franchise`), `clotureMois` (`franchise`, `coach`, `rr`) ; rangé dans `process.notifications` d'`app_config`. `notifications_franchise()` : renvoie ces seuls réglages à tout compte ouvert (le franchisé ne lit pas `app_config`). 0063 : `administrateur` accepté pour tous les événements de l'équipe (pas `clotureMois`). 0064 : `franchise` accepté pour `compteRenduVisite` (le compte rendu officiel lui est déjà renvoyé par `espace_franchise()`) | 0061, 0063, 0064 |
| Pages cachées (0069) | `regler_process('menus', {chemin: [rôles]})` : pour chaque page du menu, les rôles qui ne la voient pas (`directeur`, `direction`, `rr`, `coach`, et `franchise` seulement pour `/taches`, `/pilotage`, `/budgets`, `/simulateurs`, `/gamme`, `/marche-exterieur`, `/concurrence` (0070), `/infos`, `/demandes`) ; autres pages : `/plus/agenda`, `/plus/sante`, `/visites`, `/carnet`, `/performance`. Accueil, Magasins et Réglages jamais. Rangé dans `process.menus` d'`app_config`. `menus_caches()` : renvoie ce seul réglage (ou NULL) à tout compte ouvert. L'app cache la page (menu, recherche, adresse) ; les droits sur les données ne changent pas | 0069 |
| Concurrence du franchisé (0070) | `concurrence_franchise()` (franchisé) : `{ analyses, reperes }`, la rubrique `concurrence` de ses magasins et la clé `concurrence_reperes`. `ecrire_concurrence(p_store, p_analyse)` (franchisé, ses magasins) : objet entier réécrit, 300 concurrents au plus, 300 000 caractères au plus ; sans concurrent, la ligne est retirée. `releves_enseignes()` (tout compte ouvert, franchisé compris) : relevés de prix des 12 derniers mois chez une enseigne connue (`enseigne` non vide), dans tout le réseau, réduits à `{ enseigne, famille, dep, ref, produit, prix, promo, le }` : ni magasin, ni prix V and B, ni auteur, ni nom ou adresse du concurrent ; `dep` = département du code postal relevé, sinon celui du magasin (`store_overrides.dept`) | 0070 |
| Chiffres mensuels | `couverture_caisse()` (Directeur et éditeur SQL : mois saisis couverts ou non par la caisse, 0040) ; `chiffres_mensuels()` (équipe : ses magasins, tous pour le Directeur ; rien pour les autres comptes) ; `chiffres_mensuels_internes` (interne : repères, challenges, espace du franchisé). La caisse passe devant la saisie, mois par mois | 0039 |
| Outil | `json_sur` (lit un texte JSON sans jamais échouer) | 0004 |

## Fichiers (Supabase Storage)

| Espace | Contenu | Limite | Lecture |
| --- | --- | --- | --- |
| `photos` | Photos des visites, audits et bonnes pratiques (JPEG) | 5 Mo | équipe ; franchisé pour ses visites et les bonnes pratiques |
| `pieces` | Fichiers joints aux messages, tâches et communications (JPEG, PDF, Office, texte, CSV), rangés sous `<identifiant du compte>/…` | 10 Mo | auteur et qui voit l'élément qui les cite |

Les deux espaces sont privés : l'app lit les fichiers par liens temporaires.

## Points connus

- La liste des magasins est un texte JSON (`store_adds`) complété par trois couches (`store_renames`,
  `store_deletes`, `store_overrides`) ; il n'existe pas de table des magasins avec un identifiant stable.
- Depuis `0015`, les fiches des personnes ne sont plus lisibles par toute l'équipe. Restent visibles de toute
  l'équipe : le nom, le téléphone et le courriel du franchisé recopiés sur chaque magasin (`store_overrides.resp`,
  `tel_resp`, `email_resp`), lus par la carte et la liste de tout le réseau.
- L'app sait encore lire le suivi rangé dans `app_config` si `0005` n'a pas été passée (`src/data/suivi.ts`).
