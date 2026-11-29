# Journal des versions

Ce qui a changé dans l'app, sprint par sprint, du plus récent au plus ancien.
Chaque ligne renvoie à sa demande de fusion (#n). La colonne « Base » signale les migrations
à passer dans Supabase (voir [supabase/README.md](supabase/README.md)).

Reconstitué le 21/10/2026 à partir de l'historique des demandes de fusion et des propositions de sprint.
Les sprints 0 à 4 (14/10/2026) ont précédé le transfert du dépôt et n'ont pas de demande de fusion ici.

## À venir

- Bilan des événements (Joseph, 29/11/2026) : une simulation gardée de soirée, contrat extérieur, gros marché, dimanche
  ou jour férié reçoit son réalisé après l'événement (CA HT, taux de marge, coûts HT, ce qu'on retient), comparé au
  prévu (CA, marge, taux, coûts, résultat, écarts) et à l'édition de l'an passé du même événement (même nom, année
  d'avant). Le prévu est relevé au moment de « Garder » ; pour une simulation gardée avant, il se reprend à la main.
  **Migration à passer : `0056_bilan_evenements.sql`** (sans elle, les simulateurs marchent, sans bilan).

- Barre du bas de l'équipe sur téléphone (Joseph, 25/11/2026) : Accueil, Magasins, Visites, Carnet, Tâches. L'Agenda
  passe dans le menu du compte (rubrique « Mon travail ») ; Visites et Carnet en sortent. Barre du franchisé inchangée.
  Sans migration.
- Visite non prévue (Joseph, 25/11/2026) : bloc « Au carnet du magasin » dans la saisie ; les notes partent au carnet,
  liées à la visite, à son enregistrement. Fiche du magasin : plus d'« Écrire un message ». Sans migration.
- Carnet plus simple à écrire (Joseph, 25/11/2026). Barre d'écriture compacte en style messagerie
  (texte, micro, envoyer ; ton en pastille ; thèmes et collègues dans des menus, « @ » ouvre les collègues ;
  Ctrl+Entrée envoie), aussi pour répondre et dans la fenêtre « Nouvelle note ». Sur la page d'une visite, « Au carnet du
  magasin » remplace les remarques internes : 2 ou 3 notes ajoutées d'affilée, liées à la visite.
  Plus de « Note » à la volée dans le « + » ni la recherche : « Note au carnet » ouvre le carnet prêt à écrire (note
  gardée sur l'appareil sans réseau). « Appel » devient un compte rendu d'échange léger (Appel ou Point, date, texte ;
  ni signature ni envoi), lu dans le carnet et par le franchisé dans son espace, sans PDF.
  **Migration à passer : `0055_echanges_franchise.sql`** (appels et points dans `espace_franchise()`).
- « Mon point du jour » et « Aujourd'hui » recentrés sur l'action terrain (choix 429 à 436, Joseph, 25/11/2026).
  **Sans migration.** Plus de chiffre d'affaires, de magasins qui décrochent, de santé du parc ni de période Mois/Cumul
  sur l'Accueil. Ma journée (aujourd'hui et demain, Faite, Reporter), puis quatre familles de cinq lignes : comptes
  rendus, tâches, carnet (avec « Je m'en occupe »), magasins à visiter. Le RR et le Directeur voient une ligne par
  personne pour les retards de leur équipe. Intégrations, demandes, contrats, campagnes et entretiens restent dans leurs
  pages.
- Fiche d'un Coach ou d'un Responsable Régional : la fiche personnelle quitte la Vue d'ensemble et s'ouvre par le picto (i)
  de l'en-tête (« Fiche personnelle » sur PC), dans un panneau à droite, comme « Infos du magasin » (Joseph, 25/11/2026).
  Sans migration.
- Carnet du réseau (Joseph, 25/11/2026). **Sans migration.** Page « Carnet » dans la rubrique Réseau : les notes des
  carnets du périmètre (tout le réseau pour le Directeur et la Direction, le secteur d'un RR, les magasins d'un Coach),
  ce qui reste à traiter en tête avec « Je m'en occupe », le fil filtré Tout / À clore / Me concernent, répondre et clore
  sur place. Plus de mention « Équipe seule » dans le carnet ; les commentaires du budget sont toujours lus par le
  franchisé (choix « Équipe seule » retiré).
- Équipements lisibles sur téléphone (Joseph, 25/11/2026) : nom et compteur sur la même ligne, année et prix en
  dessous seulement pour un équipement présent, libellés courts (« Année », « Prix HT ») qui ne passent plus sous le €.
  Rendu PC inchangé. **Sans migration.**
- Pilotage et Réseau réunis dans ce dépôt, documentation pour un développeur (Joseph, 25/11/2026). **Sans migration à
  passer** : les 38 migrations du schéma `pilotage` sont rangées à l'identique dans `supabase/migrations/pilotage/`
  (historique figé), et toute nouvelle migration prend le numéro suivant de la série unique (prochaine libre 0055).
  `npm run test:base` contrôle les deux séries, seules puis ensemble. Nouveaux documents : `docs/regles-metier.md`,
  `docs/deploiement.md`, `docs/tests-et-ci.md`, `docs/base-pilotage.md`, `docs/import-caisse.md` ; README refait ;
  modèle de description des demandes de fusion.
- Accès « Direction » en lecture (Joseph, 24/11/2026, lot 2 après le carnet). **Base : réseau 0054
  (`0054_acces_direction.sql`) et pilotage 0038 (`0038_acces_direction.sql`, dépôt du pilotage), dans l'ordre qu'on veut,
  après 0053.** Un DG ou un autre accès donné par le Directeur (Équipe › Organisation › « Accès Direction ») lit tout le
  réseau comme le Directeur, carnets et budgets compris, et n'écrit que dans le carnet des magasins. Pas de réglages,
  pas de « + », pas de messagerie privée ; jamais vu du franchisé.
- Carnet du magasin et commentaires du budget en marge (Joseph, 24/11/2026, proposition A). **Base : pilotage 0037
  (`0037_commentaires_equipe.sql`, dépôt du pilotage) PUIS réseau 0053 (`0053_notes_equipe.sql`).** Onglet « Carnet »
  sur la fiche : notes en off de l'équipe (ton Alerte, À surveiller, Positif, Info ; thèmes ; collègues prévenus ;
  réponses ; clore), mêlées aux comptes rendus, jamais lues par le franchisé. Alertes ouvertes dans « À traiter » ;
  mentions, réponses et nouvelles alertes (RR, Directeur) dans la cloche. Budget : commentaires dans la marge à côté de
  leur ligne sur PC, volet sur téléphone ; « Équipe seule » par défaut, sans notification au franchisé ; mentions dans
  la cloche. Messagerie retirée des menus (ses adresses restent).
- Fiche d'un Coach ou d'un RR plus visuelle (Joseph, 24/11/2026, choix 413 à 420), sans migration. Vue d'ensemble : phrase
  de lecture, portefeuille en cartes chiffrées avec l'écart au réseau ou à la région en flèche, répartition des magasins
  en 4 tons, jauge du rythme de visite de l'année avec le trait « à date ». Magasins (PC) : tableau en couleurs, médiane de
  ses magasins en première ligne, écart face à la médiane, interrupteur « Couleurs » ; Coachs d'un RR avec deux jauges
  (charge, rythme de visite). Activité du Coach : cartes des tâches et avancement de l'année, visites des 12 derniers mois
  par type (un clic limite la liste au mois), magasins pas vus avec la barre du retard. Revue du mois du RR : cartes en
  couleur et jauge par Coach. Les calculs des deux fiches ne se refont plus à chaque affichage.
- Simulateurs, point mort (Joseph, 24/11/2026 : « le point mort est marqué à 0 € »), sans migration. Le trait pointillé
  du compte marque 0 € (gain à droite, perte à gauche) ; le point mort en fûts est écrit sous le compte dans Prix du fût
  d'un gros marché et Contrat extérieur. Plus de trait dans Coût de la formation et Consignes, sans gain possible.
- Pages plus rapides (Joseph, 24/11/2026, « trop de latence sur chaque page »), sans migration ni changement à l'écran.
  Ouverture de l'app : les chiffres de la caisse, les visites, le suivi et les fiches se lisent par pages de 1 000 lignes
  parties ensemble (le nombre de lignes est demandé avec la première), au lieu de l'une après l'autre. Pilotage : les courbes
  des cartes de rapports (377) rangent les visites par magasin une fois, au lieu de parcourir toutes les visites pour chaque
  magasin et chaque mois (2 s de calcul à chaque ouverture sur un réseau de 280 magasins). Budgets du réseau (fiche magasin,
  Pilotage, Budget prévisionnel) gardés 5 minutes au lieu d'une, comme les données du réseau ; toute écriture les relit ;
  le calcul des budgets de Pilotage est gardé tant que ses lectures n'ont pas changé. Mesuré sur un réseau fictif de 280
  magasins, 6 000 visites et 150 ms par requête : ouverture 2,0 s → 1,1 s, Pilotage 2,6 s → 1,3 s (retour 1,4 s → 0,5 s),
  fiche magasin 2,4 s → 0,7 s.
- Écrans encore peu visuels (Joseph, 24/11/2026, choix 406 à 412), sans migration. Tâches : quatre cartes chiffrées (à faire,
  en retard, bloquées, faites sur 30 jours face aux 30 jours d'avant) et, par magasin ou par personne, une barre d'avancement.
  Visites › Historique : visites par mois et par type (12 mois sur PC, 6 sur téléphone), un clic limite la liste au mois.
  Santé du parc : répartition en 4 tons et évolution sur 6 mois, sous la nine box. Simulateurs : chaque ligne du compte porte
  sa marche de cascade, point mort (0 €) en pointillés. Agenda : charge du jour en pastille (orange dès 3 rendez-vous).
  Paramètres du budget : une carte par rubrique, « Réglé » ou « À régler ». 410 existait déjà (thèmes prêts du budget).
- Écrans à graphes visuels comme Pilotage (Joseph, 24/11/2026, choix 393 à 405), sans migration. Face au budget : tableau
  coloré (bouton « Couleurs »), phrase de lecture, vue « Face au budget » avec marge, EBE sur CA et % FP en points face au
  budget, regroupement par RR puis par Coach (un clic descend, « Revenir » remonte), affichage Carte, mode présentation.
  Chiffres des magasins : phrase, colonne « Face à la médiane », couleurs, Carte, présentation. Évolution du parc : phrase
  et présentation. Fiche magasin : médiane du réseau en trait jaune sur les courbes Marge et % FP (équipe seulement),
  phrase du suivi avec % FP et EBE à date dès qu'un quadrimestre est saisi, Mois par mois et cumul du quadrimestre en
  couleurs, marge et % FP du quadrimestre face au budget, place du magasin sur une barre dans « Face au réseau », clic sur
  un mois de « Évolution du CA » pour ouvrir Mois par mois.
- Pilotage encore plus visuel (Joseph, 24/11/2026, choix 385 à 392), sans migration. Tableau coloré selon l'écart ou le
  rang (bouton « Couleurs »), phrase de lecture en tête du rapport, médiane en trait jaune sur les graphes de l'équipe,
  clic sur un groupe (tableau ou barre) pour voir ses magasins et « Revenir », affichage « Carte » des magasins,
  mode présentation plein écran, courbe des cartes chiffrées aussi sur téléphone. Le budget se compare désormais au CA
  Cave, Bar et Extérieur, à la marge, à l'EBE, à l'EBE sur CA et au % de frais de personnel, plus seulement au CA.
- Accueil sans saut au chargement (Joseph, 24/11/2026), sans migration. Pendant la lecture des « J'aime », un compte rendu
  ou une bonne pratique du fil montre déjà sa barre « J'aime » / « Commenter », inactive, au lieu d'un bouton « Voir le compte
  rendu » remplacé une seconde plus tard.
- Pilotage plus visuel et plus simple (Joseph, 24/11/2026, choix 377 à 384), sans migration. Rapports de la liste en
  cartes avec leur chiffre clé et leur courbe sur 12 mois ; cartes chiffrées en tête de chaque rapport (total, écart à l'an
  dernier ou au budget, courbe) ; période en pastilles (Mois dernier, Depuis janvier, 12 mois glissants, Quadrimestre,
  Année dernière) ; magasins en pastilles (Tous, Responsable Régional, Coach, groupe budgétaire, typologie…) ; « Comparer
  à » Rien / An dernier / Budget (écart sous chaque chiffre, référence en pointillés sur les graphes, colonnes en plus dans
  l'Excel) ; type de graphe en pictos sur chaque graphe ; Top / Flop des 5 meilleurs et 5 moins bons ; export PDF et
  « Envoyer à mes RR ou Coachs » par la messagerie.
- Rythme de visite par Coach plus visuel (Joseph, 23/11/2026), sans migration. Une ligne par Coach, moitié moins haute :
  taux de l'année en gros (« 130 % ») et « 70 / 54 », jauge colorée selon l'avance sur le rythme attendu à date (rouge sous
  50 %, orange sous 80 %, vert au-delà), trait « à date » sur la jauge, dépassement visible au-delà de 100 % ; Coachs les plus
  en retard en tête ; « j par an » retiré. Sur PC, plusieurs Coachs par ligne (deux colonnes, trois sur grand écran).
- Vue d'ensemble de l'onglet Chiffres plus visuelle (Joseph, 23/11/2026, choix 1 à 5), sans migration. Courbes sur les
  cartes CA, Marge et % FP, l'an dernier en pointillé ; écarts en flèche de tendance comme la page Chiffres, marge face à
  l'an dernier sans budget ; barre « Atterrissage : … déjà fait » dans la carte CA ; Fiche de visite (et objectifs du mois
  en picto) sur la ligne de « Clôturer », plus de ligne vide ; graphes « CA par univers » et « Évolution du CA » (6 derniers
  mois face à l'an dernier) sous les cartes. Calculs dans le moteur (`vueEnsemble`, `src/pilotage/moteur/sante.ts`).
- Budget prévisionnel et Face au budget plus rapides à ouvrir (Joseph, 23/11/2026), sans migration. Les lectures par
  pages (frais, équipe, prêts, quadrimestres) demandent le nombre de lignes et lisent les pages restantes ensemble au
  lieu de l'une après l'autre ; équipe, frais et prêts lus une fois pour les deux années (suivi et campagne) ; stocks du
  réseau lus avec le reste ; années et droits du compte lus ensemble, puis plus relus avant d'afficher (ils le sont
  derrière, l'écran ne se recharge que s'ils ont changé) ; fichier du budget préchargé en tâche de fond. Mesure locale,
  280 magasins à 40 lignes de frais, 150 ms par requête : 3,0 s → 1,35 s (Budget prévisionnel), 3,5 s → 1,35 s (Face au
  budget), 0,6 s à la réouverture dans la minute.
- Mise en page rééquilibrée (Joseph, 23/11/2026), sans migration. Fiche magasin, Vue d'ensemble : sur PC, les tuiles
  Budget et Déploiements et le dernier échange passent sous les objectifs, « Comment va le magasin » reste seul à droite
  (plus de grand vide en bas à gauche) ; sur téléphone, l'ordre ne change pas. Onglet Nine box : les déploiements passent
  sous la grille, à côté de la santé. Chiffres › Face au budget prend la structure de « Chiffres des magasins » : barre
  de recherche et filtres en puces (Groupe, Coach, Responsable Régional, plusieurs choix), quatre cartes chiffrées à
  picto, tuiles qui filtrent par écart au budget (Sous le budget, Léger retard, Au budget ou au-dessus, Sans
  comparaison), tableau ; vue du classement, export et impression au bout de la barre ; causes des écarts et Ma semaine
  sous le tableau. Évolution du parc quitte les onglets de Chiffres pour la rubrique Réseau du menu, sous Visites
  (`/evolution`, Directeur ; les anciennes adresses y mènent). Puces de filtre à 48 px sur téléphone.
- Campagne des budgets plus lisible (C1 à C8, Joseph, 23/11/2026), sans migration. L'avancement en cartes chiffrées qui
  filtrent la liste (À proposer, Chez le franchisé, Retour du franchisé, Validés, En retard, CA HT budgété) à la place de
  la phrase de statut et de la barre ; l'échéance et son compte à rebours sous le titre ; détail et actions en série en
  boutons discrets à droite ; plus de ligne « magasins en alerte » dans « À traiter » ; une seule rangée de pastilles,
  l'équipe et les frais à renseigner dans la liste « À renseigner » ; colonnes CA, EBE / CA et point bas masquées tant
  qu'aucun magasin affiché n'a de budget ; « Réel en retard » en gris (retard de saisie), le rouge reste aux alertes de
  performance ; « Pas de budget » en texte gris au lieu d'une pastille.
- App plus rapide (choix 369 et 370, Joseph, 23/11/2026), sans migration. 370 : après un enregistrement, l'app ne relit
  plus les douze tables du réseau mais seulement celles qui ont été écrites, et pour le suivi des magasins seulement la
  rubrique touchée (une tâche ajoutée : 1 lecture au lieu de 12). Les écritures sont notées au passage par le client
  Supabase (`src/lib/tablesTouchees.ts`) ; une fonction de la base qui écrit dans ces tables ou une écriture inconnue
  fait tout relire, et tout est relu après 5 minutes ou au changement de compte. 369 : le cadre du budget
  (`src/pilotage/ZonePilotage.tsx`) est séparé de ses pages et les simulateurs se téléchargent à leur ouverture :
  la première ouverture de Chiffres, Pilotage ou Paramètres télécharge environ 200 Ko de moins, l'onglet Budget environ
  100 Ko de moins.
- Simulateur « Mix produit » (ex « Mix Cave et Bar », Joseph, 23/11/2026), sans migration : nouveau mode « Entre familles
  de la gamme » par univers (Cave ou Bar, jamais additionnés) : CA et taux de marge de chaque famille repris du budget,
  parts visées, points de marge gagnés à CA égal, effet de chaque famille et repère « 1 point de part déplacé ». Le mode
  Cave et Bar reste, les simulations déjà gardées s'y rouvrent.
- Prix du fût d’un gros marché : chaque coût annexe se dit payé « par an » ou « une fois » sur le contrat (réparti sur
  ses années) (Joseph, 20/11/2026), sans migration.
- Prix du fût d’un gros marché, suite (Joseph, 20/11/2026), sans migration : durée du contrat (masse de marge sur le
  contrat, tireuses payées sur sa durée et reste non amorti), reversement au client par fût, tireuses achetées, livraisons
  (kilomètres × indemnité kilométrique) et heures de l'équipe, autres coûts ligne par ligne, consignes (trésorerie bloquée
  au plus fort, case « payées par le client »).
- Simulateurs : « Prix du fût d’un gros marché » (Joseph, 20/11/2026), à côté du Contrat extérieur. On saisit les fûts
  prévus, le prix d'achat, chaque coût annexe du marché (livraison, PLV, stand, entretien et achat de tireuses, achats
  annexes…), le billet d'entrée (don avec case reçu Cerfa, 60 % de réduction d'impôt, ou sponsoring) et la marge
  souhaitée (en % du CA HT, en € par fût ou au total) : l'outil donne le prix du fût HT et TTC, la masse de marge, le prix
  plancher, le seuil d'équilibre et la masse de marge si l'on vend moins de fûts. Base : passer la migration du pilotage
  `0036_simulations_prix_fut.sql` (dépôt vandb-pilotage) pour pouvoir « Garder » la simulation ; sans elle, le calcul marche.
- Équipements : plusieurs achats d'un même équipement (Joseph, 19/11/2026), sans migration. Lien discret « Ajouter un
  achat » sous chaque ligne ; chaque achat a sa quantité, son année et son prix HT, la ligne affiche le total. Un achat
  ramené à 0 disparaît, la ligne redevient simple quand il n'en reste qu'un.
- Contrat extérieur : gaz, consignes et gratuité de fût (Joseph, 19/11/2026), sans migration. Bloc « Remise ou fûts
  offerts » mis en avant (remise en % ou en prix facturé, ou fûts offerts), avec la marge des fûts sans et avec et le coût
  du geste. Nombre de tireuses et bouteilles de CO2 saisis à part (une bouteille de plus que de tireuses par défaut),
  vendues 40 € TTC à 40 % de marge sur le HT : le CO2 n'est plus un coût par fût du contrat. Bloc « Consignes
  (trésorerie) » : fût 60 €, bouteille 85 €, sorties, rentrées et montant bloqué au plus fort, case « Consignes payées par
  le client ». Ces quatre valeurs sont des repères réglables dans Paramètres › Simulateurs. Coûts fixes, coût du don et
  reste non amorti en négatif et en rouge. Exemple : fût vendu 83 € TTC (69,17 € HT facturé), acheté 42 € HT.
- Ajout d'un Coach réparé (Joseph, 18/11/2026) : la base en ligne refusait un nouveau Coach (« la base n'a pas toutes
  les colonnes attendues ») car la colonne `id` héritée de l'ancienne app n'avait pas de numéro automatique. Le message
  brut d'un refus est désormais gardé dans la console du navigateur. **Migration 0052_ajout_coach à passer.**
- Équipe : départ d'un Coach ou d'un Responsable Régional et remplacement (Joseph, 18/11/2026), sans migration. Picto
  « Départ et remplacement » sur sa fiche (Directeur) : dernier jour, remplaçant en poste ou nouveau (créé sur place, poste
  à pourvoir possible), reprise à partir d'un mois de ses magasins (ou Coachs et magasins en direct), des visites prévues
  après son départ et de ses tâches en cours, chaque bloc décochable. Le dernier jour passé, il sort de l'équipe et des
  listes ; « Équipe › Personnes › Anciens » le garde avec sa fiche et son historique ; « Postes à pourvoir » montre les
  départs prévus et ce qui reste à reprendre. Date rangée dans `fiches_personnes` (champ `depart`).
- Fiche magasin, onglet « Équipements » en tableau prérempli (Joseph, 18/11/2026), sans migration : chaque type a sa ligne,
  quantité −/+ (ou tapée), année et prix d'achat HT saisis sur la ligne et enregistrés seuls ; « Ajouter un autre équipement »
  pour le reste ; crayon pour la précision, la note ou le retrait.
- Tâches des campagnes (Joseph, 18/11/2026) : chaque point d'une campagne devient une tâche de chaque magasin concerné,
  portée par son franchisé, pour la fin de la campagne, avec la puce « Campagne : nom » (onglet Tâches de la fiche,
  listes Tâches, accueil, espace du franchisé). Rien n'est recopié : « Fait » constate le point, « Rouvrir » le remet à
  constater ; un constat fait en visite ou dans la campagne coche la tâche. Tâches visibles du début de la campagne
  jusqu'à 30 jours après sa fin, sans statut (en cours, bloquée). Le franchisé marque un point fait depuis sa tâche et
  ne rouvre que ses propres constats. **Migration 0051_taches_campagnes à passer.**
- Fiche magasin : picto « Avis Google » distinct de l'étoile des favoris (bulle d'avis) ; onglet « Équipements » avant l'Historique, équipements retirés d'« Infos du magasin » (équipe et franchisé) (Joseph, 18/11/2026), sans migration.
- Simulateurs (Joseph, 18/11/2026), sans migration. « Me rémunérer » part de la cible : ce que je veux garder par mois
  après impôts donne le montage recommandé, qui préremplit ma répartition (étiquette « recommandé ») ; la répartition
  s'ajuste à la main, « Revenir à la recommandation ». Frais en négatif partout : sous-totaux de frais avec le signe −
  et en rouge, lignes de coûts en rouge dans les comptes. « Former un collaborateur » : budget OPCO de l'année simulé
  (L'Opcommerce, commerce de détail alimentaire spécialisé IDCC 3237 : 2 000 € sous 11 salariés, 3 500 € de 11 à 49,
  prix de la formation jusqu'à 100 %, salaire 13 € par heure), taille repérée dans l'équipe du budget, reste du budget
  avant et après la formation ; nouveaux repères dans Paramètres (les anciens plafonds AKTO ne s'appliquent plus).
- Revue de tous les écrans, propositions 293 à 360 en un seul lot (Joseph, 18/11/2026), sans migration.
  Défauts : sélecteur « Choisir un magasin » du franchisé, tuiles Mes chiffres en lignes, repères réseau sur deux lignes,
  « vs septembre 2025 » dans les entretiens, menu PC plus serré, Pilotage aux couleurs V and B, meilleur levier sans budget
  2026, un seul statut du budget, marge sous le « + » flottant (retiré de Tâches, qui a son bouton), chiffres
  absents dits en clair ; test de charte des couleurs. Navigation : fil d'Ariane partout sur PC (Bilan, Charge des
  Coachs, Import et export, fiche Directeur), mêmes noms d'onglets PC et téléphone, Équipe et Paramètres dans le menu du
  Directeur (« Réglages »), périmètre en puce sur téléphone, page « Plus » sans Magasins. Fiches : en-tête magasin à
  quatre actions (message et « Montrer au franchisé » dans « ⋯ »), sans étiquette d'alerte ni ligne nine box, visite en
  picto sur téléphone ; fiche du franchisé au modèle 264 (À faire, Comment va le magasin, Infos du magasin, onglets
  Tâches et Historique) ; champs vides des fiches personnes comptés en une ligne ; Portefeuille en carte titrée ; fiche
  Directeur au gabarit des autres. Listes : blason partout, statut d'ouverture sur la ligne du nom, colonnes resserrées,
  magasins sans chiffres repliés en bas (Magasins, Pilotage), « 0/10 » et « À compléter » d'office dans Évaluer, rythme
  de visite en tableau trié par retard, filtre Magasin en puce et tâches faites dans la même carte, « À faire » retiré
  des lignes, statuts du budget séparés des manques, légende des Clôtures, actions du Pilotage dans « ⋯ », compteur pour
  les statuts, Coach sans magasin gardé dans la Charge. Chiffres : tuile commune dans
  la Revue du mois, nine box teintée dans la fiche, Marché extérieur sans tuiles vides, audits en tuile, santé en point
  et mot, légende de l'Évolution du parc. Parcours : étapes communes (budget, visite, marché extérieur), boutons jamais
  grisés (un clic dit ce qui manque), étapes du budget compactes sur téléphone, « À
  compléter » sur les cartes du budget, segments lisibles. Accueil franchisé sans
  blocs vides, visites en une ligne, À faire sans doublon ; À traiter sur deux lignes ; Messages avec un seul état
  vide ; Animation sans second bouton « Publier » ; Agenda : aujourd'hui en rond noir ;
  Charge des Coachs et Import et export dans le panneau des Paramètres, Import et export en tableau.

- Simulateurs du franchisé (Joseph, 18/11/2026) : « Me rémunérer » corrigé (impôts et cotisations en négatif, flat tax
  à part, non salarié ou assimilé salarié, capital, primes d'émission et comptes courants d'associés à part, impôt sur le
  revenu au barème 2026 avec les parts et autres revenus du foyer, pourcentages et explications de chaque ligne, montage
  recommandé pour ce que je veux garder par mois, net après impôts) ; nouveau « Former un collaborateur » (temps payé,
  prix de la formation, indemnités kilométriques, hôtel, repas, remplacement, OPCO, CPF, aide à l'apprentissage).
  Repères 2026 réglables dans Paramètres, Simulateurs. Base : migration pilotage `0035_simulations_formation` (dépôt du
  pilotage) pour garder les simulations de formation ; sans elle, il calcule mais ne se garde pas.
- Pilotage (Joseph, 18/11/2026), sans migration : type de graphe au choix dans le rendu (Automatique, Barres, Bâtons,
  Courbe, Camembert), gardé dans la définition du rapport ; le rapport suit le périmètre choisi (région, magasins d'un Coach).
- Simulateurs du franchisé (Joseph, 18/11/2026, choix 287, 291, 292) : « Me rémunérer » (salaire ou dividendes : ce que
  je garde par mois, impôts et cotisations, ce qui reste dans la société et sort de sa trésorerie, gérant majoritaire ou
  président de SAS), « Mon loyer » (poids dans le CA, hausse, reste du bail, CA pour l'absorber, repère du siège),
  « Mix Cave et Bar » (CA déplacé, marge, heures selon la grille de productivité). Règles sociales et fiscales 2026 et
  repère du loyer réglables dans Paramètres, Simulateurs. Base : migration pilotage `0034_simulations_remuneration_loyer_mix`
  (dépôt du pilotage) pour garder ces simulations ; sans elle, ils calculent mais ne se gardent pas.
- Fiche magasin, onglet Tâches : filtre « En cours » (tâches passées en cours par leur puce de statut), sans migration
  (Joseph, 18/11/2026).
- Fiche magasin, onglet Tâches (Joseph, 17/11/2026), sans migration : toutes les tâches du magasin en puces À faire,
  En retard, Bloquées, Faites (à faire rangées par échéance), bouton « Ajouter une tâche », campagnes repliées dessous.
  L'Activité devient « Historique », en dernier onglet, sans le bloc « À faire ». Téléphone : tous les onglets dans une
  bande qui défile (plus d'onglet dans le « ⋯ »). Pictos Avis Google et Itinéraire (Google Maps en mode trajet) en haut
  à droite de l'en-tête. Déploiements : tuile dans la Vue d'ensemble et onglet « Nine box et déploiements ». Tâches :
  bouton « Fait » (et « Rouvrir ») à la place de la case à cocher, partout. Opérations commerciales (185) retirées
  (chiffres du magasin, espace franchisé, Performance, rapports) ; rubrique `operations` et `ecrire_operations` laissées
  en base, vides.
- Audits paramétrables (Joseph, 17/11/2026), sans migration : dans Paramètres › Audits, le Directeur ajoute un audit
  (nom, seuil, thèmes et points) ou en supprime un ; un audit déjà rempli est gardé pour ses résultats (« Audits
  supprimés », avec « Rétablir »), un audit jamais servi disparaît. Pendant une visite d'un magasin, bloc « Audits » :
  « Ouvrir un audit » propose toutes les grilles actives, remplies comme la grille d'audit (oui, non, sans objet, écart,
  photos) et rangées à la date de la visite ; un audit supprimé n'est plus proposé, ni comme type de visite. Les audits
  ajoutés apparaissent dans la fiche magasin, le journal et le bilan de l'année.
- Pilotage : construction du rapport repliée à l'ouverture (Joseph, 17/11/2026) : le tableau et les graphes s'affichent
  d'abord, « Modifier le rapport » ouvre les lignes, colonnes, indicateurs, filtres et la période ; ouverte d'office sur un
  nouveau rapport. Sans migration.
- Pilotage : favoris et rapports masqués, public des rapports du siège (Joseph, 17/11/2026), **migration `0050_rapports_pilotage.sql`
  à passer (ou à rejouer si elle est déjà passée : elle ajoute le public)** : chacun met ses rapports en favoris (étoile,
  en tête de liste, ouvert par défaut) et masque ceux qui ne lui servent pas (réaffichables) ; favoris et masqués suivent le
  compte de l'équipe, restent sur l'appareil pour un franchisé. Le Directeur choisit à qui il propose un rapport :
  Responsables Régionaux, Coachs, franchisés ; le modèle est rangé avec les rapports de ce public.
- Onglet « Pilotage » (Joseph, 17/11/2026, propositions 286 à 292), **migration `0050_rapports_pilotage.sql` à passer** :
  nouvelle entrée du menu (équipe et franchisé) pour faire ses rapports, graphes et tableaux croisés sur tous les sujets :
  ventes de la caisse (Cave et Bar séparés), budget et résultat (écart au budget, EBE, % frais de personnel, stock),
  marché extérieur, nine box et santé (équipe seule), animation (visites, tâches ouvertes, en retard, bloquées, faites à
  l'heure, priorités, opérations). Regroupement et filtres par magasin, RR, Coach, groupe budgétaire, typologie, zone de
  chalandise, licence, franchisé ou intégré, ancienneté, département, statut du budget, case de la nine box. Période : le
  mois, depuis janvier, 12 mois, quadrimestre ou année, avec les mois ou quadrimestres en colonnes. Indicateurs en
  parallèle (un graphe chacun), glisser-déposer sur PC, rapports proposés par le siège, rapports de chacun enregistrés
  et partagés avec l'équipe, lien à partager, export Excel, impression. Le franchisé n'a que son magasin, sans nine box
  ni axes de l'équipe.
  Engagement du franchisé (équipe seule, 90 jours, mêmes repères que sa fiche) : communications lues, tâches tenues dans
  les délais, réunions suivies, jours depuis son dernier message, magasins au franchisé peu engagé, et axe « Engagement du
  franchisé ». Rapports de départ modifiables par public : Responsables Régionaux, Coachs, franchisés (« Pour bien démarrer »).
  Déploiements : pour chaque thématique, part déployée, état, magasins en cours et pas démarrés, et regroupement ou filtre
  « Déploiement : … » (équipe seule).

- Fiche magasin cohérente (Joseph, 17/11/2026), sans migration : « À faire » est le même bloc dans la Vue d'ensemble
  et dans l'Activité (même source : visite à venir, rendez-vous prévus, mandats et fiche à compléter, tâches hors
  priorités, cochables aux deux endroits ; les 3 plus urgentes dans la Vue d'ensemble, toutes et les campagnes dans
  l'Activité). « Toutes les tâches » n'apparaît que si la liste est coupée. Une seule carte de bloc (`Section`) dans
  toute l'app : mêmes marges, titre au même retrait, bouton qui passe sous le titre sur téléphone au lieu de le couper.
  Chiffres des indicateurs du Marché extérieur à l'échelle commune.
  Choix 1 à 6 (Joseph, 17/11/2026) : « À faire » de l'espace franchisé dans la même carte et les mêmes lignes que la
  fiche ; cartes de Paramètres, Direction, Données, Équipe, Évolution sur la carte commune ; intertitres des cartes en
  un seul style (`styleIntertitre`) ; liste vide dans un bloc = une ligne grise (`LigneVide`), l'illustration restant
  pour un écran vide ; chiffre de « Mon mois » à 22 px ; visite repérée par un calendrier dans « À faire ».
- Proportions des chiffres (Joseph, 17/11/2026), sans migration : dans « Le point » (Mon point du jour sur téléphone,
  colonne de l'accueil sur PC), les valeurs sont à la taille de leur libellé ; dans l'offre 5 + 1, « 1 client sur X
  suffit » passe à la taille des chiffres clés (20 px téléphone, 22 px PC) ; sur téléphone, le bandeau de synthèse
  des simulateurs, plus petit et à l'écart du bouton « + », rentre dans le flux dès que le bloc Résultat est à l'écran.
- J'aime retiré (Joseph, 17/11/2026), sans migration : le bouton « J'aime » ne se grise plus pendant l'envoi (il
  restait gris sur téléphone si la réponse tardait) ; il change tout de suite, le décompte suit, des gestes rapides
  finissent sur l'état voulu, et une réponse qui ne vient pas libère le bouton au bout de 15 s avec un message.
  Communications, bonnes pratiques et comptes rendus.
- Accueil téléphone au plus près de la maquette 278 (Joseph, 17/11/2026), sans migration, rien ne change sur PC : le
  nombre rouge du picto « Mon point du jour » ne compte que les urgences ; plus de titres « Accueil » et « Actualités »
  visibles, le périmètre en puce d'une ligne ; « Partager » réduit à un champ (Bonne pratique ou Communication au
  toucher) ; filtres du fil derrière un picto ; publications bord à bord séparées par un fin espace.
- Marché extérieur (Joseph, 17/11/2026), sans migration : une tâche née du plan porte l'étiquette « Marché extérieur :
  cible » dans les listes de tâches, et la mention dans les lignes compactes (Accueil, espace du franchisé).
- Vue d'ensemble de la fiche magasin allégée, maquette 264 (Joseph, 17/11/2026), sans migration : à gauche « À faire »
  (visite, trois prochaines tâches, mandats et fiche à compléter, en une seule liste) puis les objectifs ; à droite
  « Comment va le magasin » (CA de l'année face à N-1, CA du mois, alertes de caisse et de santé), le budget et le
  dernier échange. Équipe, adresse, carte, avis Google, exploitation, équipements et concurrents passent dans le panneau
  « Infos du magasin » de l'en-tête. Panier et marge restent dans l'onglet Chiffres ; compteurs de l'en-tête retirés.
  Onglet Activité, maquette 265 : « À faire » en tête sur toute la largeur, puis l'historique en tableau sur PC (date,
  type, quoi, par qui, compte rendu en icône), en lignes sur téléphone, 30 éléments puis « Voir plus ».
- Accueil sur PC (Joseph, 17/11/2026), sans migration : le fil et la colonne de droite s'alignent à gauche sous le titre,
  24 px entre eux ; le fil va jusqu'à 760 px et la colonne de droite prend le reste de la largeur. Téléphone inchangé.
- Accueil sur téléphone, choix 278 (Joseph, 17/11/2026), sans migration : le fil seul, façon LinkedIn ; la bande
  « Mon point du jour » devient un picto dans la barre du haut avec le nombre à traiter en rouge. Il ouvre une page :
  Ma journée, la période, « Le point » en quatre lignes comme sur PC (plus de « Mes indicateurs » replié), sondages,
  puis À traiter groupé par sujet, Tâches, Semaine et Contrats en onglets.
- Marché extérieur (Joseph, 17/11/2026), sans migration : la liste du repérage se trie et se filtre par colonne
  comme les autres tableaux (nom, type, activité, effectif du site, chiffre d'affaires en k€, distance en km) ;
  « Trier par » sur téléphone. Titre « Retenir » en entier.
  Repérage autour d'une autre adresse que celle du magasin (les extérieurs d'un concurrent, par exemple), saisie au
  point de départ, « Revenir au magasin » pour reprendre le magasin comme centre.
- Simulateur Contrat extérieur (Joseph, 17/11/2026), sans migration : la remise se saisit en « Prix facturé après remise HT »
  (un prix remisé tapé dans l'ancien champ « Remise accordée » était lu comme une remise : 70 € et 68 € donnaient 2 € par fût).
  La remise en € et en % s'affiche sous les recettes ; la remise maximale donne aussi le prix facturé minimum.
- Accueil, choix 271 (Joseph, 17/11/2026), sans migration : fil d'actualité façon LinkedIn sur 600 px (photos en grand,
  une grande et deux petites à partir de trois), compte rendu et autres pièces jointes non photo en ligne avec picto au
  lieu d'un grand carré. À droite sur PC, « Le point » en quatre lignes qui disent quelque chose (dernier mois comparable
  à N-1 au lieu de « — », « Aucun » au lieu de « 0 », visites en avance ou en retard sur le repère, parc « À classer »)
  et « À traiter » regroupé par sujet (intégrations, magasins à visiter, demandes…), chaque groupe se déplie.
- Offre 5 + 1 simplifiée (Joseph, 17/11/2026), sans migration : dans « Promo, prix, remises », un choix « Offre 5 + 1
  ou 4 + 2 » (par défaut) à part de « Une remise ». L'offre se choisit une seule fois (5 + 1 ou 4 + 2) ; restent le taux
  de marge du vin, le prix moyen de la bouteille, les clients cave du mois, ceux qui prennent le lot au lieu de 2
  bouteilles et ceux qui en prenaient déjà presque autant. Résultat en tête : « 1 client sur X suffit », puis la masse
  de marge du mois, de l'année et par client. Retirés : remise en % en double, bouteilles payées/offertes, client du
  milieu, panier, bascule de 4 à 5 + 1 (comptée avec les clients qui en prenaient déjà, hypothèse prudente).

- Remises entreprise au bar (Joseph, 17/11/2026), sans migration : on part des venues habituelles de la société, sans
  remise ; pour chaque remise testée (0,50 €, 1 € par produit ou par panier), les venues en plus qu'il faut pour garder
  la même masse de marge, donc le seuil du palier (en théorie). Les simulations gardées se relisent. Cave inchangée.
- Marché extérieur et fiche magasin (Joseph, 17/11/2026), sans migration : une cible se marque « Contrat en cours »
  (contrats d'avant l'app), avec son CA annuel facultatif et la mention écrit ou non ; visible au repérage, aux cibles
  et au plan, CA sous contrat au point de départ. L'implantation des produits quitte la fiche d'un magasin ouvert
  (elle reste une étape d'ouverture et se saisit tant que le magasin n'est pas ouvert).
- Marché extérieur (Joseph, 17/11/2026), **migration 0049 à passer** : plusieurs actions par cible, chacune devient une
  tâche du magasin (liste Tâches, étiquette `exterieur`), cochée et suivie comme les autres ; le franchisé crée,
  modifie et supprime les tâches de son plan seulement (`tache_exterieur_franchise`). Les actions déjà saisies dans les
  plans sont reprises en tâches. Repérage : un cœur et la raison signalent les cibles conseillées (grands sites,
  prescripteurs d'au moins 500 k€ de chiffre d'affaires ou 10 salariés, associations employeuses, réseaux de
  dirigeants, hébergements et CHR de 10 salariés et plus), puce « Conseillées » ; toutes restent listées. Chiffre
  d'affaires de la dernière année publiée par l'Annuaire (sociétés qui déposent leurs comptes).
- Marché extérieur (Joseph, 17/11/2026), sans migration : le Diagnostic devient la liste des cibles avec leurs cinq
  notes et leur case de la matrice ; « Noter » ou « Modifier » ouvre le panneau de notation, chaque cible se retire
  (« Annuler » possible). Plus de « Cible suivante ». La frise montre les titres des étapes, sans numéros.
- Remises entreprise au bar (Joseph, 17/11/2026), sans migration : le simulateur « Remises entreprise par paliers »
  a un choix « Cave, une commande » / « Bar, des venues ». Au bar, le palier se lit sur les venues de la société par
  semaine ou par mois, la remise est un montant TTC par produit (conseillé) ou par panier ; elle porte sur tout le
  panier type (food, softs, alcool), jamais sur l'alcool seul (loi Évin, alerte si le panier n'a que de l'alcool).
  Résultats : masse de marge avec et sans remise, coût sur l'année, venues en plus pour la payer, creux entre paliers,
  remise maximale TTC par produit au plancher. Moteur `simulerRemisesBar`, testé à la main.
- Marché extérieur (Joseph, 16/11/2026), sans migration : entrée « Marché extérieur » dans le menu, comme les
  Simulateurs (l'équipe choisit le magasin ; le franchisé arrive sur le plan de son magasin). Repérage refait : la
  recherche « autour d'un point » de l'Annuaire ignorait le filtre d'effectif (les grands sites, Thales à Vendôme par
  exemple, n'apparaissaient pas) ; on cherche maintenant par codes postaux des communes du rayon (Géo de l'État), avec
  le filtre d'effectif, chaque site dans le rayon, les plus gros en tête, l'effectif du site (« non publié » s'il manque)
  et non celui du groupe. Filtres de la liste : effectif du site, distance, nom ou activité. Champ « Salariés,
  licenciés ou adhérents » sur chaque cible (aucune source publique des licenciés par club).
- Mise en ligne en 5 minutes après une fusion (Joseph, 16/11/2026), sans migration : la série complète des tests
  navigateur tourne sur chaque demande de fusion ; après la fusion, seuls les contrôles de la base et la construction
  repassent avant la mise en ligne. Le lancement manuel garde ses tests au choix.
- Simulateur « Promo, prix, remises » : l’offre en lot se lit en masse de marge sur le mois (Joseph, 16/11/2026),
  sans migration. « 1 client sur X suffit » en grand (clients du milieu qui passent de 2 bouteilles au lot pour rembourser
  les bouteilles offertes), masse de marge du mois et de l’année, taux de marge qui baisse quand la masse monte,
  équivalent « une bouteille de plus à 1 client sur Y », tableau selon le nombre de clients qui montent, panier et
  bouteilles par ticket. Clients et panier cave lus en caisse (12 derniers mois clos) ; coût de l’offre = clients qui
  prenaient déjà le lot + clients qui passent de 4 à 5 + 1.
- Onglet « Marché extérieur » de la fiche magasin (Joseph, 16/11/2026), pour l'équipe et le franchisé.
  **Migration à passer : `0048_marche_exterieur.sql`.** Plan d'action en 6 étapes : point de départ (rayon, objectif,
  CA extérieur de la caisse), repérage autour du magasin dans l'Annuaire des entreprises de l'État (entreprises par
  effectif, traiteurs et salles, associations et clubs, organisations patronales, cafés-hôtels-restaurants ; gratuit,
  sans clé), cibles retenues ou ajoutées à la main, diagnostic noté de 1 à 5 sur 5 critères, matrice des opportunités
  (Priorité, Client à signer, Partenaire relais, Plus tard), plan d'action avec lien vers les simulateurs Contrat
  extérieur, Remises entreprise et Soirée. Sur téléphone : menu « ⋯ » (équipe) ou bouton du haut (franchisé).
- Simulateur « Investir » recentré sur les travaux et équipements (Joseph, 16/11/2026), sans migration. Tireuse retirée
  (Contrat extérieur, Parc de tireuses) ; projets préréglés Terrasse, Concept 2.0, Four et offre food, Corner alimentaire,
  Marché extérieur (gardé : tireuses, véhicule, stock déporté), ordres de grandeur fictifs ; exemple = travaux terrasse
  (25 000 €, remboursé en 4,6 ans) au lieu d'un marché extérieur sans préconisation (15 000 € pour 31 000 € d'EBE).
  Jours de fermeture : marge perdue (CA d'un jour du budget × marge du magasin) ajoutée au délai de retour et à l'année 1.
- Promo, prix, remises (Joseph, 16/11/2026), sans migration : en parallèle des ventes en plus nécessaires pour une remise
  sur tout, l'offre en lot (5 + 1, 4 + 2 ou au choix) : marge gagnée pour 100 clients si X clients montent d'un cran au
  lot (de 4 à 5 + 1, de 3 à 4 + 2, modifiable), clients à faire monter pour couvrir ceux qui prenaient déjà 5,
  marge minimale pour que le lot rapporte, tableau avant/après (bouteilles, panier moyen,
  marge par ticket, marge totale). Moteur `simulerLot`.
- Simulateur « Contrat extérieur » (Joseph, 16/11/2026), sans migration : la « Livraison facturée HT » quitte les
  Recettes (la livraison n'est plus comptée qu'une fois, en coût, bloc Livraisons) ; grille de livraison du siège et
  prix plancher retirés. Prix de vente, remise, achat, CO2 et rétrocession saisis en « €/fût ». Case « Reçu Cerfa
  demandé » proposée sur chaque don (60 % de réduction d'impôt), avec le coût réel du don sous la saisie ; le réglage
  « Don traité comme un don » quitte Paramètres.
- Simulateur « Contrat extérieur » : gobelets réutilisables comptés par contrat (Joseph, 16/11/2026), sans migration.
  Nombre de gobelets fournis sur l'année × prix d'un gobelet (exemple 500 × 0,25 € = 125 €), en coût fixe ; le champ
  « Gobelets par fût » disparaît.
- Simulateur « Contrat extérieur » : durée du contrat en années (Joseph, 16/11/2026), sans migration. Une tireuse achetée
  pour un contrat plus court que sa durée de vie se paie sur le contrat (gain, équilibre et remise maximale en tiennent
  compte) ; en plus : reste non amorti si le client part, équilibre si la tireuse ressert ailleurs, gain sur la durée
  du contrat. Exemple prérempli : contrat de 3 ans pour une tireuse de 5 ans.
- Fiches Excel de Joseph comparées aux simulateurs (choix 241, 242, 244, 245 et grille de productivité, Joseph,
  16/11/2026), sans migration. 241 : Soirée, formule « soirée animée sans billet » (CA du bar d'un soir normal et attendu,
  CA à viser pour ne rien perdre). 242 : Embaucher, « Heures sup » (part dans les heures payées, coût majoré, économie
  et seuil d'un extra). 244 : grille d'audit « Audit de marge » toute prête (sa check-list en 6 thèmes), nouveau type
  de visite ; elle n'entre pas dans la note de santé. 245 : vue réseau du Suivi, onglet « Stock » : mois d'achats que
  couvre le stock Cave + Bar du dernier mois saisi, face à la cible pondérée par la part du CA TTC. Paramètres ›
  Simulateurs : « Préparer 3 paliers » (46 % et 53 % de bar) pour la productivité visée, les €/h à saisir.
- Accueil : « Partager une réussite », « Bonne pratique » et « Communication » ouvrent la fenêtre de saisie sur place au
  lieu de renvoyer vers Animation (Joseph, 16/11/2026) ; la communication publiée arrive dans le fil. Le franchisé
  propose sa bonne pratique de la même façon. Sans migration.
- Fiche magasin, Vue d'ensemble plus parlante (choix 254 à 260 bis, Joseph, 16/11/2026), sans migration. 254 : la
  pastille « Fin dans moins de 6 mois » d'un associé passe sous son nom (elle écrasait le mandat, un mot par ligne).
  255 : Exploitation, Équipements et Concurrents passent à droite, sous les échanges. 256 : CA de l'année à fin du dernier
  mois face aux mêmes mois de l'an passé, avec la courbe sur douze mois ; tickets sous le panier. 257 : « Points
  d'attention » en tête (caisse qui décroche ou à surveiller, case faible ou en baisse de la nine box, mandat échu ou à
  renouveler, informations à compléter). 258 : tuile Budget de l'année (statut, CA HT face à l'atterrissage). 259 :
  « Derniers échanges » (trois derniers : visite, appel, note, message, tâche faite) remplace le dernier compte rendu.
  260 bis : bouton « Avis Google » à côté d'« Itinéraire ». La carte Google reste (260 écarté).
- Remises entreprise (Joseph, 16/11/2026), sans migration : par famille, un « % de marge » sur le prix HT avant remise
  remplace l'achat moyen HT (marge HT par unité = prix HT × %, exemple préréglé à 40, 37, 26 et 34 %) ; produit par
  produit, prix public et prix d'achat gardés, marge unitaire affichée. Le simulateur passe dans « Événements et extérieur ».
  Paramètres › Simulateurs : « Coût annuel de l'argent immobilisé (découvert ou placement) », avec une aide (i) sur le taux à mettre.
- Fiche « Rentabilité Extérieur » dans les simulateurs (choix 236, 238 et 239, Joseph, 16/11/2026), sans migration.
  236 : le Parc de tireuses donne ce que rapporte le parc sur l'année (fûts, CA HT, marge, net). 238 : les Remises
  entreprise chiffrent la prospection (heures par semaine × semaines × coût horaire face aux entreprises visées × ticket
  moyen × marge, celle de la commande par défaut) et le nombre d'entreprises qui paie le temps. 239 : le Contrat extérieur
  montre le gain de l'année de 20 à 70 fûts, avec les fûts prévus et l'équilibre.
- Remises entreprise par paliers et fluidité (choix 228 et 232 à 235, Joseph, 16/11/2026). Base : passer la migration
  pilotage `0033_simulations_remises_b2b.sql` (dépôt du pilotage) pour garder ce simulateur ; sans elle, il calcule.
  228 : le fichier « Simulateur remises B2B » de Joseph devient un simulateur (Vendre plus) : paliers de quantité sur le
  total des unités, remise sur toute la commande, plancher de marge, par famille ou produit par produit, prix public TTC
  ramené en HT, remise maximale par produit, unités jusqu'au palier suivant, creux de marge, marge cédée, et ce qu'il
  reste après redevance et publicité. Paliers, remises et plancher en exemple, modifiables dans chaque simulation.
  232 : la recherche (Ctrl K) trouve aussi les pages du menu, chaque simulateur et « Simuler pour » un magasin.
  233 : dans un tableau de montants, Entrée descend d'une ligne (Maj + Entrée remonte) et une colonne copiée d'Excel se
  colle d'un coup. 234 : l'app rouvre sur la dernière page (moins de trois jours, même compte, une fois par onglet).
  235 : « Copier vers… » met une simulation gardée dans les simulations d'un autre magasin du périmètre.
- Tests, correctif (16/11/2026), sans migration : le test des 14 simulateurs cherche le titre exact (« Investir » ne
  confond plus « Investir et trésorerie ») ; le menu attendu suit la rubrique Animation (#189).
- Accueil du franchisé sur téléphone et clôture express (choix 222 et 223, Joseph, 16/11/2026), sans migration. En tête de
  l'accueil du téléphone, carte « Mon mois » : CA HT du dernier mois face à N-1, puis une seule chose à faire (clôture du
  mois si le stock manque, sinon tâche en retard, sinon tâche à rendre dans les 7 jours, sinon « Rien d'urgent »). Le PC ne
  change pas. « Clôturer » ouvre la clôture en trois écrans : stocks Cave, Bar, Extérieur repris du mois précédent en
  gris, vérification (variation de plus de 30 % par univers signalée « À vérifier »), confirmation.
- Accueil, Actualités et Campagnes simplifiés (choix 212 à 219, Joseph, 15/11/2026), sans migration. L'Accueil porte seul
  le fil d'actualité, avec ses filtres (équipe et franchisé) ; l'onglet « Fil » d'Actualités est retiré. Actualités et
  Campagnes ne font plus qu'une page « Animation » (adresse /infos) : Communications, Campagnes (campagnes, déploiements et
  challenges choisis par puces), Bonnes pratiques et, pour le Directeur et les RR, Sondages ; « Envoyer au réseau » en tête.
  Rubrique du menu renommée « Siège » (Animation, Demandes).
  L'onglet « Sondages et rendez-vous » disparaît : lectures, réponses et exécution se lisent sur chaque contenu, présences
  aux formations et réunions dans l'Agenda. On répond aux sondages depuis l'Accueil. Franchisé : l'entrée « Actualités »
  devient « Bonnes pratiques ». Anciennes adresses (/campagnes, /animation, ?vue=fil, /echanges/reseau) redirigées.
  Rituels retirés (onglet de l'Équipe, réglage des Paramètres, section du rapport du mois) ; la clé `rituels` reste en base.

- Simulateurs : un exemple chiffré sur chacun et un bouton « Effacer » (Joseph, 15/11/2026), sans migration. Chaque
  simulateur s'ouvre sur un exemple (étiquette « Exemple »), avec un réalisé du mois à 95 % du rythme du budget. Correctif
  (#190) : carte pression, parc de tireuses et remises reprennent leur exemple d'avant, sur lequel leurs tests sont vérifiés.
  « Effacer » met les saisies à zéro et les textes à blanc (restent les mois, les modes et les réglages du siège), le vide
  est gardé dans le brouillon ; « Revenir à l'exemple » remplace « Revenir aux valeurs du magasin ».
- Fiche magasin, correctif (Joseph, 15/11/2026), sans migration : rouverte sur le dernier onglet utilisé (203), la fiche
  y restait bloquée (Simuler sur iPhone) ; l'onglet retenu n'est plus rouvert qu'une fois, à l'ouverture du magasin.
  Magasin précédent / suivant (202) retiré, au bout du fil d'Ariane comme dans le menu « ⋯ ».
- Fiche magasin repensée, choix 196 à 203 (Joseph, 15/11/2026), sans migration. 196 : sous les indicateurs, une seule
  bande « À faire maintenant » (visite, tâches en retard, prochaine échéance) ; les raccourcis Budget et Clôture du mois
  sont retirés. 197 : chaque objectif tient sur une ligne (jauge, statut, nombre de priorités) et se déplie au clic.
  198 : Activité en deux colonnes sur PC, « À faire » (visites prévues, tâches, campagnes repliées) à gauche, le fil à
  droite. 199 : filtres Tout / Visites / Tâches / Notes et journal ; audits, visites et réunions dans une seule carte ;
  les bonnes pratiques restent dans le fil. 200 : Exploitation, Équipements et Concurrents repliés, carte Google réduite
  dans le bloc Magasin. 201 : une tâche rattachée à une priorité vit sous la priorité, les autres dans « À faire ».
  202 : magasin précédent / suivant (au bout du fil d'Ariane sur PC, dans « ⋯ » sur téléphone), dans la liste filtrée
  de Magasins. 203 : la fiche rouvre le dernier onglet et le dernier filtre de l'Activité.
- Simulateurs structurés pour guider la réflexion (Joseph, 15/11/2026), sans migration. Les 14 simulateurs suivent la même
  trame : étapes numérotées dans des blocs encadrés (point de départ, ce qu'on change, recettes, coûts), chacune avec son
  sous-total, puis un bloc « Résultat ». Contrat extérieur, soirée et dimanche ou jour férié ont leur compte, du CA (ou de
  la marge) au gain, ligne par ligne. Carte pression : la marge se lit par bec, tous formats confondus (demi, 33 cl,
  pinte), en sous-total de chaque bec et dans le tableau (CA HT, marge, taux de marge, coût du litre servi) ; le conseil
  donne la hausse de prix du bec qui ramène sa marge à la cible.
- Fil d'actualité façon réseau social, choix 204 à 211 (Joseph, 15/11/2026, « fais tout »), sans migration. 204 : une
  carte par publication (comptes rendus, bonnes pratiques, communications, temps forts), plus de regroupement par magasin
  et par jour ; l'accueil n'a plus de filtres, ils restent dans Actualités. 205 : l'auteur en gras, puis rôle ou type,
  lieu et moment ; le texte coupé à 4 lignes se déplie sur place (« …voir plus »), la photo en grand. 206 : le décompte
  au-dessus (« 3 J'aime · 2 commentaires »), puis les mêmes boutons sous chaque publication (J'aime, Commenter ; « J'ai
  pris connaissance » pour le franchisé ; « Voir le détail » pour un temps fort). 207 : « Partager » en tête du fil
  (bonne pratique pour l'équipe, proposition pour le franchisé, communication pour le Directeur et les RR). 208 : À la
  une en bandeau compact qui défile sur le côté. 209 : sur téléphone, le point du jour (équipe) ou « Mon magasin »
  (franchisé) se replie en une bande au-dessus d'un fil qui défile sans fin. 210 : cartes blanches en colonne centrée.
  211 : « Nouveau » sur ce qui est arrivé depuis le dernier passage, puis « Vous êtes à jour ».
- Concurrents à 2 km fiables (Joseph, 15/11/2026), sans migration. La liste lue sur OpenStreetMap n'était gardée que
  dans le navigateur de chacun : chaque personne dépendait d'Overpass, souvent saturé. Elle est maintenant gardée avec le
  suivi du magasin dès qu'un membre de l'équipe l'a lue (repli pour tous quand la carte ne répond pas, relue tous les
  30 jours). Miroir sans limite interrogé avant le serveur principal, 20 s par service au lieu de 12, liste vide gardée
  un jour seulement. Magasin placé au centre de son département : plus de recherche trompeuse, message dédié.
- Simulateurs plus fluides, choix 188 à 192, 194 et 195 (Joseph, 15/11/2026), sans migration. 188 : les 14 simulateurs
  en 4 familles (Vendre plus, Événements et extérieur, Équipe, Investir et trésorerie), boutons compacts, les 3 derniers
  utilisés en tête ; sur téléphone, la carte vient sous les doigts. 189 : la phrase de résultat reste en vue (en haut de la
  carte sur PC, en bas de l'écran sur téléphone). 190 : saisies gardées dans le navigateur, simulateur par simulateur,
  « Revenir aux valeurs du magasin ». 191 : source des chiffres préremplis (budget, caisse, équipe, équipements, siège) ;
  « Mon meilleur levier » et « Vente additionnelle » partent des tickets et du panier de la caisse sur les 12 derniers mois
  clos (ou du budget, au choix). 192 : 2 ou 3 simulations gardées comparées côte à côte (chiffres clés gardés avec la
  simulation). 194 : bouton « Simuler » sur les alertes (panier, marge, CA, tickets, trésorerie), simulateur prérempli de
  l'écart. 195 : boutons − et + sur téléphone pour les valeurs qu'on ajuste souvent.
- Pilotage du franchisé, choix 183 à 185 (Joseph, 15/11/2026). **Migration à passer : `0047_operations_mesure_priorites.sql`.**
  183 « Mon meilleur levier », en tête des simulateurs : pour un même petit effort (tickets par jour, euros par panier,
  point de marge, heures en moins), l'EBE gagné par levier, du plus au moins rentable. 184 « En faire une priorité »
  depuis un simulateur (équipe) : la priorité garde ce qu'on attend en caisse chaque mois, et affiche le constaté face à
  l'an passé, pour l'équipe comme pour le franchisé. 185 Journal des opérations commerciales dans les chiffres du magasin
  (franchisé et équipe), avec leur bilan en caisse ; onglet « Opérations commerciales » dans Chiffres pour le réseau.
  Le bloc de la fiche s'appelle « Objectifs {année} et priorités » (« Priorités {année} » pour le franchisé).
- Objectifs qualitatifs (Joseph, 14/11/2026) : « Fixer un objectif » propose Chiffré ou Qualitatif. Un objectif
  qualitatif (« faire monter l'équipe en compétence », « racheter un magasin ») a un intitulé, une description facultative
  et une période ; ses priorités et tâches se rangent dessous comme pour un objectif chiffré. Jauge = part des tâches
  faites dans ses priorités (une priorité atteinte compte pour faite), comparée au temps écoulé ; statut réglable à la main
  (Selon les tâches, Sur la bonne voie, En retard, Atteint). « Priorités sans objectif chiffré » devient « Priorités sans
  objectif ». Sans migration (champs de plus dans la rubrique `objectifs` de `suivi_magasins`).
- Polices à l'ouverture (Joseph, 14/11/2026) : plus de texte qui s'affiche d'abord en police de secours (Georgia, police
  système) puis bascule en Alegreya ou Lato, visible surtout sur les titres (mois de l'Agenda, titres de page et de
  section). Les cinq fichiers de police (jeu latin) sont préchargés dans la page et l'app attend qu'ils soient prêts avant
  son premier affichage (1,5 s au plus). Sans migration.
- Barre du haut sur fond noir (Joseph, 14/11/2026) : sur téléphone, toute la barre est noire (logo sans ovale, recherche,
  cloche et compte en clair), filet jaune et vert dessous ; sur PC, même tête noire en haut du menu latéral.
- Objectifs de l'année et plan d'action en un seul bloc (Joseph, 14/11/2026) : dans l'aperçu de la fiche magasin, le
  bloc « Objectifs 2026 et plan d'action » remplace les cartes séparées Plan d'action et Objectifs. Chaque objectif
  porte sa période (Année, 1er semestre, ou « D'ici » son mois), sa cible, sa jauge et son statut ; dessous, ses
  priorités (3 au plus par objectif), chacune avec ses tâches (échéance, porteur) et « Ajouter une tâche » qui la
  rattache d'office. Priorités sans objectif chiffré à part, tâches hors plan ensuite. Fixer un objectif propose
  l'année ou le semestre. Le franchisé voit toujours ses priorités et ses tâches, jamais l'objectif chiffré. Sans migration.
- Proportions du texte (Joseph, 14/11/2026) : une seule échelle, la même partout. Titre de page 26 (22 sur téléphone),
  chiffre clé 22 (20 sur téléphone, style commun `styleChiffre`), titre de section 18, titre de carte 16, texte et
  onglets 14, légende 13, mention 12. Les chiffres des cartes (accueil, fiche, simulateurs, budget, Santé, bilan)
  passent de 28 à 22 ; titres de section des écrans du budget alignés sur ceux du réseau (18). Test de cohérence à jour.
- Fiche magasin sur téléphone (Joseph, 14/11/2026) : Budget et Simuler dans la barre d'onglets, sans « Plus », dès
  360 px (marges des onglets resserrées à 7 px) ; la Nine box s'ouvre par le menu « ⋯ » de l'en-tête. PC inchangé.
- Simulateurs, HT et TTC (Joseph, 14/11/2026) : CA et prix d'achat toujours HT, prix de vente au client final saisi TTC,
  ce qui est facturé en B2B reste HT (Contrat extérieur : prix du fût, remise, livraison, location). Chaque montant du
  Contrat extérieur étiqueté HT ; coût d'une livraison détaillé sous ses champs (indemnités kilométriques, temps, coût
  annuel, net après la livraison facturée). Coût d'une heure chargée : sans équipe ni repère du siège, 120 % du SMIC
  plutôt que 0 €. Perte pression d'une semaine : CA saisi HT, perte standard des fûts (7 % d'office, réglée dans
  Paramètres › Simulateurs, modifiable), coût et CA manqué calculés sur l'écart seulement. Sans migration.
- Simulateur Parc de tireuses (Joseph, 14/11/2026) : le « Net par fût » saisi est remplacé par le prix de vente du fût
  TTC (prix conseillé) et son prix d'achat HT (repris du Contrat extérieur, modifiables) ; marge par fût en euros HT et en
  pourcentage du prix HT, puis net par fût (après redevance et publicité, CO2 et gobelets) calculés. Contrat extérieur :
  marge par fût en euros et en pourcentage dans les résultats. Coût d'une heure chargée (soirée, contrat extérieur,
  dimanche ou jour férié) : moyenne de l'équipe du magasin par défaut (repère du siège si l'équipe n'est pas saisie), en
  part du SMIC ou montant libre. Sans migration.
- Filtres et Simulateurs (Joseph, 14/11/2026) : les filtres en puces (Activité de la fiche magasin, Actualités de
  l'accueil et tous les filtres en puces) ne ressemblent plus à des sous-onglets : puces cerclées, coche sur la puce
  active, picto filtre en tête. Fiche magasin (équipe et franchisé) : onglet « Simulateurs » à côté de Chiffres et
  Budget, retiré des puces de Chiffres ; anciens liens « vue=chiffres&partie=simulateurs » ouverts sur l'onglet. Sur
  téléphone, six onglets : Aperçu, Activité, Chiffres puis « Plus » à 375 px, Budget visible dès ~410 px. Sans migration.
- Fiche magasin (Joseph, 14/11/2026) : plus d'onglet « Ressources » ; les bonnes pratiques du magasin sont dans son
  Activité (fil « Tout » et filtre « Bonnes pratiques », avec modifier, J'aime et reprises d'autres magasins), l'ajout
  par le « + ». Fiche du franchisé : « Bonnes pratiques » à côté de Visites et Campagnes. Anciens liens « ?vue=pratiques »
  ouverts sur ce filtre. Téléphone : onglets plus serrés, les cinq onglets de la fiche tiennent dès 375 px de large
  (« Plus » seulement sur les écrans plus étroits). Sans migration.

- Simulateurs, vague 10 (Joseph, 14/11/2026, choix 152 à 165, « toutes les recos ») : relecture de tous les Sheets du
  coaching. Entrée « Simulateurs » au menu de l'équipe, sous le Budget prévisionnel : un magasin (le dernier retenu) ou
  un levier sur plusieurs magasins, une région, les magasins d'un Coach (vente additionnelle, panier, tickets, prix ;
  tableau par magasin et total, magasins sans budget à part, jamais montré au franchisé). Soirée : achats des
  participants en cave, bon d'achat, coûts ligne par ligne, heures de l'équipe en place. Contrat extérieur : sponsoring
  (charge pleine) à part du don, matériel, astreinte, livraisons et locations facturées, prix de livraison de la grille
  du siège. Parc de tireuses compté en week-ends loués (90 % et 20 % d'office, modifiables) : fûts et week-ends pour
  payer une tireuse, parc plein. Carte pression : verre de 33 cl, perte réelle d'une semaine. Prix et marge : marge
  visée par famille, plusieurs produits (coffret, planche). Promo : offres 5 + 1 et 4 + 2, remises et offerts face aux
  repères. Embauche : frais d'un CDD, intérim à 1,75, primes par paliers. Investir : modèle Marché extérieur selon la
  préconisation du siège. Nouveaux repères dans Paramètres, Simulateurs.
  Équipements du magasin (Joseph, 14/11/2026) : bloc « Équipements » de la fiche (tireuses, barnums, stands, camion
  frigorifique, chariot, remorque, groupe froid…), quantité, année et prix d'achat HT ; tenu par l'équipe et par le
  franchisé sur ses magasins ; le nombre de tireuses préremplit le parc de tireuses. **Migration à passer : `0046_equipements_magasins.sql`.**
- Boîte à outils du coach, vague 9 (Joseph, 14/11/2026, choix 138 à 147 sauf 148 à 151, « tout le reste, en une fois ») :
  cinq simulateurs en plus. Contrat extérieur (net par fût, coûts fixes de la tireuse et des livraisons, fûts pour
  l'équilibre, remise maximale, prix plancher d'une livraison) avec le don à l'association, réduction mécénat de 60 % si
  le siège le règle et que le reçu Cerfa est demandé (garde-fou dans l'aide) ; parc de tireuses (occupation, marge perdue
  sur les refus, racheter ou remplacer) ; carte pression (marge et coût au verre par bec, jours pour vider un fût, fûts à
  commander, ajouter ou remplacer un bec) ; prix et marge (composition, TVA réglée par le siège) ; ouvrir un dimanche ou
  un jour férié (majorations réglées par le siège). Équipe : productivité visée selon la part du bar et ETP visés ;
  simulateur d'embauche : productivité face à la cible, le même poste en CDD ou en intérim. Comptes du quadrimestre :
  écart de marge sous la caisse, un point en euros et causes de l'audit de marge cochées. Fiche magasin (équipe) : bloc
  Marché extérieur (année, part, évolution, rang parmi les magasins qui en font) et colonne Extérieur dans le tableau des
  magasins ; plan de redressement d'un magasin qui décroche (causes, leviers, tâches du Coach). Repères dans Paramètres,
  Simulateurs. Chaque simulation se télécharge en PDF (la carte seule, avec le magasin et la date), gardée ou non.
  **Base : migration pilotage `0032_simulations_boite_a_outils.sql`** (dépôt du pilotage) ; sans elle, les
  cinq nouveaux simulateurs calculent mais ne se gardent pas.

- Facilité d'usage et simulateurs du franchisé (Joseph, 13/11/2026, choix 114 à 135, « faire tout d'un coup ») :
  travailler sans réseau (visite, note, tâche et photo gardées sur l'appareil, envoyées seules au retour du réseau,
  compteur « N en attente d'envoi » ; fichiers de l'app gardés par le service de l'app) ; « Montrer au franchisé » en
  visite (plein écran, chiffres du magasin seulement) ; revue express du portefeuille pour le RR (un magasin par écran,
  Rien à signaler / Avancer la visite / Tâche au Coach) ; chiffres du franchisé expliqués en phrases écrites par le
  moteur ; clôture du mois en un écran (stock repris du mois précédent, en gris tant qu'il n'est pas confirmé), rappel
  le 2 et relance le 7 dans la cloche ; vitesse mesurée sur une 4G moyenne avec un test qui bloque au-dessus de 2 s.
  Rubrique Simulateurs (franchisé, et Coach depuis la fiche) : embauche, départ ou heures ; promo ou hausse de prix ; coup
  dur de trésorerie ; vente additionnelle (défi ajouté aux Objectifs du mois de l'équipe) ; reste à faire du mois ;
  soirée ; achat en volume ; investissement avec le modèle Corner alimentaire (repères réglés dans Paramètres). « Garder »
  une simulation, « Mettre dans mon budget » tant qu'il n'est pas validé. **Base : migration pilotage `0031_simulations.sql`**
  (dépôt du pilotage) ; sans elle, les simulateurs marchent sans « Garder ».

- Refonte SaaS, vague 8, suite (Joseph, 13/11/2026, « Faire le reste », choix 100, 104, 108, 109) : espace franchisé
  avec sélecteur « Mon magasin » en tête du menu, menu en deux rubriques (Mon magasin, Échanger), À faire regroupé par
  tâche (un bouton par magasin) et Mes magasins en cartes ; actions secondaires d'une page dans « ⋯ » (Évolution du
  parc sur Magasins) ; un seul champ de date partout (`ChampDate`, calendrier de l'appareil, libellé toujours au-dessus) ;
  règles d'écran écrites dans `docs/architecture.md`. Sans migration.

- Titres des tableaux qui passaient par-dessus « Magasin » (Joseph, 11/11/2026, Budget > Tous les magasins sur
  téléphone) : en faisant défiler un tableau vers la droite, les titres des autres colonnes glissaient sur le titre
  figé de la première colonne, alors que les lignes, elles, restaient bien dessous. Le titre figé repasse devant, dans
  tous les tableaux de l'app (budget compris). Sans migration.
- Refonte SaaS, vague 8 (Joseph, 10 au 13/11/2026, cohérence globale, choix 92 à 110) : échelle de texte unique (7 niveaux),
  jetons de couleurs et d'arrondis, l'agenda dans la charte, le budget reprend le thème du réseau ; vues rapides au même
  style partout ; un seul bloc chiffré ; statuts en 4 tons et lexique fermé de 16 mots validé par Joseph (les types en
  étiquette neutre) ; état vide en trois tailles, sans bouton en double ; verbes fixes (Ajouter, Envoyer, Supprimer,
  Retirer, Écrire) ; titre du budget = nom du menu ; signe moins typographique ; fil d'Ariane sur PC ; barre de période
  commune (Mois / Cumul) qui suit d'un écran à l'autre ; bouton Enregistrer jamais grisé (il dit ce qui manque) ;
  téléphone : en-tête allégé, « + » flottant, Actualités dans le menu du compte ; test de cohérence (tailles, verbes).
  Retours de Joseph : actualités en tête de l'accueil, la visite rappelle les chiffres de la caisse sans les faire saisir,
  tâche reliée à une priorité du plan et à son objectif chiffré ; fiche magasin : « Bonne pratique » dans le « + », filtre
  Bonnes pratiques dans l'activité, onglet Nine box avec le chemin du magasin. Sans migration.

- Budget prévisionnel lisible sur PC (Joseph, 10/11/2026) : chaque carte de « Construire » (ventes, frais, investissements,
  équipe…) s'ouvre de la même façon, sur toute la largeur, avec l'Impact en bande collante en haut ; plus de panneau à
  droite. Les tableaux des thèmes tiennent dans la page dès 1 280 px sans défiler vers la droite (un texte caché élargissait
  le tableau des frais à 1 800 px, le bouton « reprendre » recouvrait la valeur 2027) ; le tableau des frais ne défile plus
  dans sa carte. Les budgets quittent l'onglet de Chiffres pour une entrée « Budget prévisionnel » du menu (l'ancienne
  adresse y mène). Budget communication : préconisation du siège (2,5 % du CA), pas une redevance ; dans le budget,
  chaque magasin la règle en % du CA ou en montant et peut revenir à la préconisation (le suivi des frais le permettait
  déjà, « € par an » ou « % du CA »). Sans migration.
- Carte des commerces (concurrents à 2 km) réparée (Joseph, 10/11/2026) : le serveur principal d'OpenStreetMap
  (Overpass) étant souvent saturé, la recherche essaie deux miroirs publics, garde la dernière liste lue si aucun ne répond
  et ne lance qu'une recherche à la fois par magasin. Sans migration.
- Tableaux harmonisés (Joseph, 10/11/2026) : toutes les listes en tableau prennent le rendu de la liste des magasins
  (titres en gras collés en haut, lignes de 44 px, première colonne figée au défilement, avec la case à cocher quand il y
  en a une). Chaque colonne se trie d'un clic sur son titre (flèche) et se filtre par l'entonnoir qui apparaît au survol :
  valeurs à cocher ou bornes « au moins / au plus » pour les chiffres (`src/components/TableauTri.tsx`). Magasins,
  Visites, Charge par Coach, Demandes, Portefeuilles, Santé du parc (Chiffres, Évaluer, Déploiements), constats des
  campagnes, Budgets par magasin, Suivi par magasin, Clôture du mois, Ma semaine, Campagne des budgets. Les tableaux
  financiers gardent l'ordre de leurs lignes, sans tri ni filtre ; ceux qui avaient leur propre style prennent celui du
  compte de résultat. Sans migration.
- Visites et tâches, vague 7 (Joseph, 10/11/2026, choix 79A à 91A). Un seul bouton « Visite » partout (fiche, Visites,
  Ma semaine) dont le libellé dit la prochaine étape : Planifier, Préparer, Commencer, Écrire le compte rendu. Page de la
  visite en trois étapes, Préparer, Visite, Après. Préparer : la date se pose sur la page, ordre du jour proposé à
  cocher (priorités du plan, tâches ouvertes, campagnes, mot du franchisé, objectifs et chiffres pour l'équipe seule),
  sujets libres, notes, envoi de l'ordre du jour au franchisé. Saisie en pleine page avec sommaire et parties
  repliables : sujets traités ou reportés (les reportés restent pour la prochaine visite), revue du plan d'action
  (statut de chaque tâche, priorité toujours d'actualité, atteinte ou abandonnée avec son bilan, tâches ajoutées sous
  chaque priorité ; la visite marque le plan revu), constats, chiffres, photos. Une saisie nouvelle reprend la visite
  planifiée du magasin à 7 jours près. À traiter : visite à préparer 3 jours avant, compte rendu à écrire, signature
  attendue. Compte rendu : plan d'action rangé par priorité, avec ce qui est fait depuis la dernière visite. Tâches :
  priorité en puce, regroupement « Par priorité », filtre « Sans priorité », statut dans la fenêtre de la tâche. Fiche
  du magasin : prochaines étapes en tuiles, plan d'action avec ses autres tâches, un seul jeu d'actions dans l'en-tête
  (Visite, Appeler, Message, « + » pour une tâche, une visite non prévue, un appel ou une note). Espace franchisé : ses
  tâches rangées sous les priorités. Sans migration (sujets de l'ordre du jour rangés dans la rubrique `preparation`).

- Lancement manuel limité de la mise en ligne (Joseph, 10/11/2026) : « Run workflow » de « Tester et publier » prend
  une liste de tests à repasser seulement ; vide, toute la suite. Sans migration.
- Refonte façon SaaS, vague 6 : messagerie, budget et suivi (Joseph, 10/11/2026, choix 57 à 78 sauf 59, 61, 65, 66, 67,
  69, 70, 78). Messages : deux fils en onglets (Avec le franchisé, Équipe seule) avec « Visible par » au-dessus de la
  saisie ; répondre en citant, réactions Vu / Merci / D'accord, modification par l'auteur dans les 15 minutes, messages
  épinglés ; un message du franchisé devient une demande au siège suivie dans Demandes ; message à plusieurs magasins
  avec le prénom du franchisé inséré ; vues Tout, Non lus, Mentions, Demandes et recherche dans les messages (aussi par
  Ctrl K) ; contexte du magasin à droite, fichiers et photos, membres, raccourcis clavier ; brouillon gardé par
  conversation ; la conversation d'un magasin s'ouvre sur le côté depuis la fiche et la visite. Budget : points
  d'attention à justifier avant l'envoi (trésorerie, EBE, marge face à la proposition du siège, frais de personnel hors
  fourchette, échéances, CA), seuils réglables dans Paramètres ; avancement des thèmes et prochaine étape ; sommaire de
  Visualiser ; Budget communication annuel proposé en part du CA HT (taux du réseau dans Paramètres, 0 par défaut :
  aucun budget ne bouge seul). Chiffres en cinq puces et « Clôturer le mois » en action ; causes des écarts du mois
  (météo, travaux, rupture, prix, personnel, événement, autre) saisies à la clôture, lues dans la synthèse, le rapport
  du mois et la vue du réseau. Téléphone : la cloche se referme, un seul « + » sur Magasins, menu du compte en
  rubriques. — Base : `0045_messagerie_vague6`

- Refonte façon SaaS, vague 5 : l'actualité au cœur des accueils (Joseph, 10/11/2026, choix 43A à 56A sauf 47).
  Accueil de l'équipe : À la une en tête, le fil du réseau au centre, « Aujourd'hui » (ma journée, À traiter, mes
  tâches, la semaine, les contrats) à droite. Accueil du franchisé : À la une, le fil au centre ; mon magasin, À faire
  (dates clés des campagnes à 14 jours, temps forts annoncés), mes 6 premiers mois et mon équipe à droite.
  Infos réseau devient Actualités : Fil (visites, bonnes pratiques, communications, temps forts et campagnes, filtres
  par type), Communications, Bonnes pratiques, Sondages. « J'ai pris connaissance » sur une communication : rappel au
  franchisé au bout de 3 jours, dans À traiter de l'équipe au bout de 7 avec la liste de ceux qui manquent, garde-fou
  au-delà de 2 demandes par mois. Temps forts de l'année réglés dans Paramètres › Animation (annonce 45 jours avant),
  frise des douze mois dans Campagnes ; une campagne porte son temps fort, ses dates clés (commande à partir du,
  jusqu'au, réception, mise en place, facturation, autre) et l'univers mesuré ; effet en caisse : évolution vs N-1 des
  magasins qui l'ont exécutée face aux autres, au moins 10 de chaque côté, sur les mois entiers. Parcours d'intégration
  de l'ouverture à J+180, étapes réglées dans Paramètres › Animation, cochées dans la carte Plan de la fiche, dues
  dans À traiter. Menu à dix entrées : Santé du parc devient une vue des Magasins, Budgets et Performance deviennent
  Chiffres, Équipe et Paramètres passent au menu du compte. Accueil et Actualités sans cartouches en capitales ; une
  seule carte d'indicateur cliquable ; « Plus tard » dans À traiter (7 jours, préférences du compte) ; carte Plan
  (prochaines étapes, intégration, plan d'action, objectifs) ; barre du franchisé sur téléphone : Accueil, Magasin,
  Messages, Tâches, Plus. — Base : `0044_actualites_vague5`

- Refonte façon SaaS, vague 4 : animation du réseau et cohérence (Joseph, 10/11/2026, choix 31A à 42A sauf 35, 38B).
  Plan d'action du magasin : 3 priorités au plus, chacune avec son objectif chiffré et ses tâches, revu en visite ; le
  franchisé voit titres et statuts, jamais l'objectif. Tâches à quatre statuts (À faire, En cours, Bloquée avec sa
  raison, Faite) ; page Tâches en vues soulignées (Mes tâches, Franchisés, En retard, Bloquées) et regroupement par
  échéance, magasin ou personne. Remarques internes et appréciation pendant une visite, jamais montrées au franchisé.
  Entretien mensuel RR–Coach dans la fiche du Coach (ordre du jour préparé, notes, 3 engagements repris le mois
  suivant, remarques du Coach). Rituels d'animation réglés dans Paramètres › Animation, taux de tenue dans Équipe ›
  Rituels et le rapport du mois. « Envoyer au réseau » : un seul panneau (Information, Campagne, Sondage, Remontée,
  Réunion, Formation, Bonne pratique) ; la remontée demande un chiffre ou un texte, avec le nom. Demandes des
  franchisés au siège (Mes demandes ; Animation › Demandes : statuts, interlocuteur par thème, délai médian de
  réponse, ouvertes depuis plus de 5 jours). Cloche = ce qui s'est passé, À traiter = ce que je dois faire (demandes,
  tâches bloquées, entretiens du mois), une chose une seule fois. Action principale à droite du titre ; Santé du parc
  sans filtres RR et Coach (le périmètre les choisit). Vocabulaire réservé (Dans la norme, Sans chiffres, Prioritaires,
  À voir, Presque pleine…) et « Vocabulaire de l'app » dans le menu du compte. Magasins avec leur blason et un aperçu
  au survol, personnes avec leurs initiales, dates relatives dans les nouvelles listes. Téléphone : barre Accueil,
  Agenda, Magasins, Tâches, Messages ; « + » dans l'ordre Visite, Appel, Note, Tâche, Photo ; le Coach commence par
  « Ma journée ». — Base : `0043_animation_vague4`

- Refonte façon SaaS, vague 3 (Joseph, 09/11/2026, choix 21A à 29A ; 30 écarté). Périmètre choisi une fois dans le
  menu (Tout le réseau, une région, les magasins d'un Coach), suivi par l'accueil, les listes, l'agenda, Performance et
  Budgets, rappelé à côté du titre. Fiche magasin : vue d'ensemble avec les informations à gauche et la situation au
  centre (quatre indicateurs de la caisse, prochaines étapes, objectifs, dernier compte rendu) ; Activité en un seul fil,
  « À venir » en tête et filtres en puces. Page Visite en quatre étapes (Préparer, Sur place, Compte rendu, Suivi),
  l'étape affichée dans l'historique. Agenda à la semaine (le Coach y arrive), magasins à planifier à glisser sur un
  jour ; Visites garde Rythme de visite et Historique. Objectifs chiffrés par magasin (panier, tickets, CA par univers,
  marge ; valeur ou évolution vs N-1), avancement lu dans la caisse, tâches rattachées. Rubrique Animation (Infos réseau,
  Campagnes) ; Santé du parc garde Nine box et Évaluer ; Messages ne garde que les conversations. Équipe en trois
  onglets (Organisation, Personnes, Revue du mois), fiches des Coachs et des RR en trois onglets. Performance › Rapport
  du mois, annoncé dans la cloche. — Base : `0042_objectifs_magasins`

- Refonte façon SaaS, vague 2, lot A (Joseph, 09/11/2026, choix 10A 11A 12A 14A 15A 16A 17A 20A), sans migration.
  Cloche en haut de l'app et volet des notifications (tâches confiées ou en retard, comptes rendus, commentaires de
  budget), l'état « lu » suivant le compte. En-tête de fiche compact, le nom repris dans la bande collante des onglets
  sur PC. « Clôture du mois » : liste des saisies du mois dans la fiche (réel, stock, frais, comptes du quadrimestre) et
  vue du réseau avec relance des franchisés. Paramètres en quatre groupes (Visites et suivi, Budgets, Données,
  Historique), les réglages des budgets compris. Page Performance sous Finances : chiffres des magasins, face au budget,
  clôtures, évolution du parc. Cases à cocher et barre d'actions en masse (magasins, budgets, clôtures). Silhouettes de
  chargement, « Annuler » après avoir coché une tâche, écrans vides unifiés. Volet du budget : bascule Commentaires /
  Tout, qui mêle commentaires et enregistrements du budget.
  Lot B (Joseph, 09/11/2026, choix 13B 18A 19A), dans la même demande : sur grand écran, le détail d'une carte de
  « Construire » s'ouvre dans un panneau à droite, les cartes restant visibles (l'équipe garde sa pleine page). Sur
  téléphone, le compte de résultat se lit mois par mois (puces des mois, « Année »), le tableau complet à un bouton, et
  les indicateurs du budget défilent en bande. Accueil du franchisé en tableau de bord du magasin : chiffres en haut,
  « À faire » au centre (clôture du mois, budget, mot avant la visite, tâches), visites et actualités à droite, repères
  du réseau repliés en bas. Le volet des commentaires pousse la page sur PC au lieu de recouvrir les étapes du budget.

- Refonte façon SaaS (Joseph, 09/11/2026, choix 1A 2A 3A 4A 5A 6A 7A 8C 9A), sans migration. Coquille : plus de barre
  noire sur PC, menu clair en quatre rubriques (Mon travail, Réseau, Finances, Réglages), recherche et compte dans le menu ;
  Évolution du parc devient une vue de Magasins, Animation réseau un onglet de Messages. Fiche magasin (équipe et
  franchisé) en cinq onglets et deux niveaux au plus : Vue d'ensemble, Activité (tâches et campagnes, visites, journal),
  Chiffres (suivi face au budget, santé et leviers, saisies), Budget (les trois étapes), Ressources. Un composant par
  geste : onglets soulignés, sous-navigation légère, bascule de vue, filtres. Magasins sur PC en tableau triable avec
  vues toutes prêtes et aperçu à droite (téléphone inchangé) ; tableaux d'office ailleurs sur PC. Accueil : période
  Mois / Cumul en tête, CA en montant avec l'écart vs N-1, À traiter au centre et actualités à droite dès l'arrivée.
  Chiffres : k€ sans décimale à partir de 10 000 €, « EBE estimé » au lieu de « ≈ ». Style sobre (titres en casse
  normale, boutons et puces à coins de 8 px, sans cartouche) sauf Accueil, Infos réseau et compte rendu. Ctrl K cherche
  et crée (visite, tâche, message…) ; créer ou modifier s'ouvre en panneau à droite sur PC.

- Tests d'écran de l'ancien pilotage repris dans l'app réseau (`tests/pilotage/ecrans/`, 48 fichiers, PC et téléphone),
  sans migration. Six tests de la navigation propre à l'ancien pilotage (menu, fil d'Ariane, magasin suivant, recherche)
  sont retirés : l'app réseau a les siens. Deux défauts de la fusion corrigés au passage : une saisie du budget non
  enregistrée se perdait sans question en passant par le menu ou les rubriques de la fiche ; la touche Entrée ne
  passait plus au montant suivant. Sur téléphone, ce qu'on fait défiler ne se cache plus sous la barre du bas ; passer
  d'une page du budget à l'autre ramène en haut de la page (onglets visibles), comme dans l'ancien pilotage.

- Budget sur ordinateur (Joseph, 09/11/2026), sans migration : le Suivi en puces (Vue d'ensemble, Mois par mois, Comptes
  et trésorerie, Atterrissage, Stock, Analyse) ; plus de liste du plan d'action pour l'équipe (elle est dans les tâches
  du magasin, « Agir » ouvre toujours le formulaire) ; commentaires dans un volet à la demande ; Impact et bande de
  résultat collés sous les onglets de la fiche ; statut et actions sur la ligne des onglets ; compte de résultat en k€
  d'office ; 1re et dernière échéance dans le tableau des prêts.

- Budgets : stock de l'Extérieur et congés payés (Joseph, 04/11/2026), migration du pilotage `0030_stock_exterieur` à
  passer (dépôt `vandb-pilotage`) :
  - Stock cible de l'Extérieur en fin de mois, en mois d'achats des ventes à venir au prix d'achat (1 mois proposé),
    réglé dans Paramètres réseau > Trésorerie ; il compte dans le graphique du stock et le fonds de roulement, et le
    stock de l'Extérieur se saisit avec la Cave et le Bar. Les paramètres déjà enregistrés gardent 0 jusqu'au réglage.
  - Provision des congés payés dans la masse salariale (10 % proposé), réglée dans Paramètres réseau > Équipe :
    salaire de base des salariés × taux, chargée ; ni gérant TNS, ni extras, ni primes. Ligne « dont congés payés »
    dans l'équipe. Les paramètres déjà enregistrés gardent 0 : aucun budget ne bouge avant le réglage du Directeur.

- Suppression des chiffres saisis à la main (feu vert de Joseph, 04/11/2026), migration `0041_suppression_store_finance`
  à passer après 0040 : elle s'arrête si l'archive n'est pas complète, vide `store_finance` puis la ferme. L'app retire
  la saisie, la modification et l'import des chiffres ; la caisse seule fait foi.

- Fin de la fusion (Joseph, 04/11/2026), migration `0040_archive_store_finance` à passer :
  - Chiffres saisis à la main : copie complète dans `archive_store_finance` et bilan des mois couverts ou non par la
    caisse (`couverture_caisse()`, affiché à la fin du script). Rien n'est supprimé avant le feu vert de Joseph.
  - Sauvegarde complète : les tables du budget y sont (« pilotage.<table> »).
  - « Voir comme » : le budget se voit en aperçu, limité aux magasins de la personne vue, en lecture seule.

- Fusion, suite (Joseph, 04/11/2026), migration `0039_fusion_caisse_budgets` à passer, puis redéployer la fonction `notifier` :
  - Le CA vient de la caisse : un mois importé de la caisse passe devant les chiffres saisis, partout (fiche, santé,
    repères du réseau, challenges, espace du franchisé). Il ne se saisit plus à la main ni ne s'importe par fichier ;
    un mois sans caisse garde la saisie. `store_finance` reste en secours jusqu'à son archive.
  - Commentaires posés sur un budget : notification sur le téléphone des autres comptes du magasin.
  - Fiche du magasin : groupe budgétaire (choisi par le Directeur, lu par l'équipe).
  - Une seule liste de tâches : une action du plan d'action du budget est une tâche du magasin (porteur selon le rôle
    choisi, notification), qui garde l'alerte et la valeur de départ pour mesurer l'effet ; marquée « Budget » dans les
    tâches. Les anciennes actions du budget sont reprises par 0039, puis leur table n'est plus écrite.

- Fusion avec le pilotage financier (Joseph, 03/11/2026, option A ; bascule pendant la campagne des budgets 2027) :
  - Menu « Budgets » sous Santé du parc : budgets de l'année, suivi face au réel, hypothèses du réseau, imports de
    caisse et paramètres réseau, en onglets selon le rôle.
  - Fiche du magasin : onglet « Budget » (suivi, budget et saisies du magasin), pour l'équipe comme pour le franchisé,
    qui a aussi « Mon budget » dans son menu.
  - Contrôle de gestion : un compte sans rôle dans le réseau, désigné dans les paramètres des budgets, ouvre un espace
    réduit aux budgets.
  - « Voir comme » ne montre pas le budget pour l'instant. Pas de migration dans ce dépôt : le schéma `pilotage` reste
    tenu par le dépôt du pilotage (dernière migration : `0029_controle_gestion_chiffres`).
  - Tests : date figée au 27/10/2026 (`tests/horloge.ts`) ; depuis novembre, une dizaine de tests échouaient avec le
    calendrier et bloquaient la mise en ligne.

- Sprint 27 (Joseph, 26/10/2026), migration `0038_concurrents_mot_franchise` à passer :
  - S1 Tâches : les listes sont des puces visibles avec leur nombre de tâches à faire (« Mes tâches », « Franchisés »,
    et pour le Directeur « Équipe » qui ouvre la liste d'un RR ou d'un Coach) ; quand sa propre liste est vide et que
    celle des franchisés ne l'est pas, Tâches s'ouvre sur celle des franchisés.
  - S3 Même nombre de magasins partout : « 27 ouverts · 3 à venir » sur Magasins et Équipe, santé du parc comptée
    sur les magasins ouverts.
  - F3 Concurrents à 2 km sur la fiche magasin et la fiche avant visite : cavistes et caves lus sur OpenStreetMap
    (gratuit, gardés 30 jours sur l'appareil, magasins V and B écartés), complétés par l'équipe (ajout, note, retrait).
    Rubrique `concurrence`, jamais montrée au franchisé.
  - F4 Le mot du franchisé : avant une visite prévue, le franchisé écrit dans son accueil ce qui marche, ce qui bloque
    et ce dont il a besoin ; l'équipe le lit dans la fiche avant visite, le compte rendu et « Ma semaine ». Rubrique
    `mot_franchise`, fonction `ecrire_mot_franchise`. Pas de notification : le Coach le voit en préparant sa visite.
- Mandats dans la fenêtre « Modifier » d'un franchisé (Joseph, 26/10/2026) : sans mandat saisi, les mandats calculés
  (5 ans renouvelés) y sont proposés, du premier au mandat en cours. Enregistrés sans changement, ils restent calculés
  (la reconduction se fait seule) ; une date modifiée les fige comme mandats saisis. Corrige aussi l'effacement de la
  date d'entrée du franchisé à l'enregistrement. Sans SQL.
- Gestion directe par le Responsable Régional (Joseph, 26/10/2026) : un magasin sans Coach géré en direct par son RR
  n'est plus une anomalie. Il affiche « Géré en direct · nom du RR » à la place du Coach (listes, accueil, visites,
  santé du parc, chiffres, campagnes, revue du mois, carte, agenda, journal de la fiche), sort de « À traiter » et
  de l'alerte « magasins sans Coach » de l'équipe, et a son propre choix « Géré en direct » dans le filtre Coach.
  Sans SQL.
- Export des mandats (26/10/2026) : l'onglet « Associés et mandats » donne le mandat en cours de chaque associé
  (début, fin, numéro, saisi ou calculé sur 5 ans, en lecture seule) ; plus de colonne « Fin de contrat » dans l'onglet
  Magasins. Sans SQL.
- Mandats (Joseph, 26/10/2026) : la durée du contrat passe sur les mandats de chaque associé (franchisé ou associé d'un
  intégré) : sans mandat saisi, mandat de 5 ans renouvelé par 5 ans depuis son entrée (ou le passage en intégré ou en
  franchisé, sinon l'ouverture), avec son numéro ; plus de ligne « Fin de contrat » sur le magasin. Accueil : bloc
  « Contrats » dans la colonne de droite (onglet sur téléphone) avec les mandats échus ou qui finissent dans les 6 mois,
  sortis de « À traiter » ; alerte ramenée de 12 à 6 mois. Sans SQL.
- Étapes d'ouverture dans l'import et export Excel (Joseph, 26/10/2026) : une ligne par magasin et par étape (code
  magasin + étape), dates prévue et faite ; les magasins à ouvrir ont leurs étapes exportées vides, à remplir dans le
  fichier (test `import-export.spec.ts`). Avec les nouveautés du 26/10 : « Implantation des produits » parmi les étapes
  (écrite dans la fiche du magasin), horaires par jour et fin de contrat (lecture) dans la feuille Magasins, en-tête
  « Implantation des produits » (l'ancien « Date d'implantation » reste lu) ; la feuille Mandats devient « Associés et
  mandats » : associés des intégrés compris, date d'entrée, associé sans mandat. Déploiements : les 14 thématiques de la
  base, sans changement de code. Sans migration.
- Implantation des produits (Joseph, 26/10/2026) : la date d'implantation est celle de la mise en place des produits
  pendant la pré-ouverture ; libellé corrigé, rangée avec l'ouverture dans la fiche, et ajoutée comme étape (avant
  l'ouverture) au suivi des ouvertures à venir. Sans SQL.
- Fin de contrat (Joseph, 26/10/2026) : la fiche magasin donne la fin du contrat, 5 ans renouvelés par périodes de
  5 ans, comptés depuis la dernière reprise (entrée des franchisés ou associés en place, passage en intégré ou en
  franchisé), sinon depuis l'ouverture ; un mandat saisi l'emporte. Échéance à moins d'un an dans « À traiter » de
  l'accueil et dans Évolution. Plus de « Responsable du magasin » nulle part : un intégré a ses associés (fiche, fiche
  avant visite, compte rendu, nine box, tâches) ; les postes à pourvoir ne comptent que les franchisés. Sans SQL.
- Exploitation du magasin (Joseph, 26/10/2026) : la fiche montre et modifie la typologie (T1 à T3), la zone de
  chalandise, la licence (3 ou 4), la date d'implantation, le compte Instagram et les horaires d'ouverture par jour
  (jours aux mêmes heures regroupés) ; colonnes ajoutées à l'export et à l'import Excel des magasins. Un magasin intégré
  n'affiche plus de « Responsable du magasin » vide : ses associés autres que V and B suffisent. Données reprises du
  référentiel V and B. Base : passer `0037_exploitation_magasins`. « Modifier la fiche » ne garde que le référentiel :
  la santé (nine box) et les déploiements se modifient dans Santé du parc, où mènent les boutons Modifier de la fiche,
  panneau du magasin ouvert. Le Concept 2.0 (fait ou en cours) apparaît en pastille à côté du nom du magasin.
- Parc en fin d'année (Joseph, 26/10/2026) : Évolution du parc montre au-dessus des barres d'ouvertures et de sorties
  la courbe du nombre de magasins dans le réseau à la fin de chaque année (pointillés pour les années à venir). Une date
  d'ouverture posée par défaut à l'import (1er janvier 2027 ou 2020 pour un projet sans date) n'est plus comptée comme
  une ouverture : le magasin est signalé « sans date d'ouverture ». Sans SQL.
- Sprint 26, fluidité et fonctionnalités (Joseph, 26/10/2026) : la recherche de Visites > Historique lit tout le compte
  rendu (six parties et plan d'action), sans tenir compte des accents, et montre le passage trouvé (S1) ; « La dernière
  fois » dans la fiche avant visite : note, parties remplies et plan d'action du dernier compte rendu, PDF compris (S2) ;
  ouvertures : « N étapes sur 6 · prochaine : contrat », étape renommée « Contrat », en rouge à moins de 60 jours sans
  étape faite (S3) ; « Bilan de l'année » d'un magasin depuis le menu de la fiche : chiffres face à N-1, santé, visites,
  tâches tenues, réunions, thématiques et priorités de l'an prochain, en PDF et envoyable au franchisé (F1) ;
  Paramètres > Historique des modifications : qui a changé quoi sur 90 jours, Directeur seul, et « Remettre » une
  suppression (visite, chiffres, tâche, affectation…) (F3). Base : passer `0036_historique_modifications`.
- Nine box : l’axe vertical (Franchisé faible, moyen, fort) s’affiche aussi au téléphone, en colonne étroite à
  gauche des cases (Joseph, 24/10/2026). Sans SQL.
- Tout exporter et réimporter par Excel (Joseph, 24/10/2026) : chaque magasin reçoit un code à 3 chiffres (001 pour la
  plus ancienne ouverture, puis par date d'ouverture ; un nouveau magasin prend le suivant, un code n'est jamais
  réutilisé), posé une fois par l'app du Directeur, visible dans la fiche et modifiable dans « Modifier ». Paramètres >
  Import et export passe de 11 à 19 jeux de données, rangés en Référentiels, Suivi des magasins et Animation du réseau :
  le code magasin remplace le nom comme clé partout ; un N° par ligne pour les mouvements (visites, tâches des plans
  d'action et hors visite, journal, agenda, bonnes pratiques), vide pour ajouter ; code + mois ou date pour les données
  uniques par période (chiffres, historique des Coachs, historique des RR des Coachs, historique de la nine box, notes
  d'audit, situations) ; nouveaux : situations, notes d'audit, tâches, journal, campagnes, constats, agenda, bonnes
  pratiques ; visites avec « Prévue » et les parties du compte rendu ; renommer un magasin par Excel garde son code.
  Les lignes absentes du fichier ne sont supprimées que si la case « Supprimer les lignes absentes du fichier » est
  cochée. Bouton « Tout exporter en Excel » (test `import-export.spec.ts`). Sans migration.
- Sprint 24, fluidité et fonctionnalités (Joseph, 24/10/2026) : Ma semaine sur téléphone propose « Préparer » et
  « Planifier » (ou « Compte rendu ») en mots sous chaque magasin, « Tournée » et « Visite » en haut (S1) ; la fiche
  avant visite montre sur téléphone le dernier mois en tuiles et les deux précédents en lignes, le tableau reste pour le
  PC et le PDF (S2) ; la nine box nomme les Coachs en prénom et initiale (« Noé M. ») au lieu des initiales (S3) ;
  Évolution du parc montre toutes les années, même sans ouverture (S4) ; sur téléphone, à moins de 300 m d'un de ses
  magasins, l'accueil propose « Saisir la visite », « Préparer » et la fiche, position lue avec l'accord du téléphone et
  jamais enregistrée (F1) ; dictée dans les tâches, messages, notes de visite et de préparation, notes du journal et
  commentaires (F2) ; situation du magasin saisie par le Directeur dans la fiche (menu « … », « Changer la situation ») :
  fermeture provisoire du … au … (pastille « Fermé jusqu'au … », pas d'alerte de visite, dans l'agenda), passage en
  intégré ou en franchisé daté, sortie du réseau (fermeture, liquidation, tombée d'enseigne, cession hors réseau) qui
  retire le magasin des listes, de la carte, du rythme et des repères à sa date en gardant sa fiche, soirée
  d'inauguration dans l'agenda ; Évolution du parc compte ouvertures, sorties et solde, et liste ce qui vient sur
  12 mois (ouvertures, inaugurations, fins de mandat, passages, sorties, fermetures provisoires) (F3) ; Équipe > Revue
  du mois : la revue du réseau, une ligne par Responsable Régional puis le détail, téléchargeable en PDF (F4) (test
  `sprint24.spec.ts`). **Migration à passer : `0033_situations_magasins.sql`** (sans elle, tout s'affiche, une
  situation ne peut pas être enregistrée).
- Sprint 23, retouches du quotidien (Joseph, 23/10/2026) : saisir une visite depuis la fiche d'un magasin (ou le compte
  rendu d'une visite prévue) n'affiche plus les champs déjà connus, magasin, date, type et visiteurs tiennent sur une
  ligne avec « Modifier » ; Ma semaine se résume en trois cases (à voir, prévues, route) ; dans Visites > Rythme, la
  ligne de chaque Coach dit « x visites sur y » avec une jauge, sans texte coupé ; une tâche se coche depuis « À
  traiter » et « Mes tâches » de l'accueil, avec « Annuler » pendant 5 secondes ; Messages sans conversation en cours
  et Tâches sans tâche proposent « Nouveau message » et « Nouvelle tâche », franchisé compris (test `sprint23.spec.ts`).
  Sans migration.
- Titres de section en cartouche noir partout (Joseph, 23/10/2026) : cartes des fiches magasin, Coach, RR et franchisé
  (vues aussi par le franchisé), Équipe, Évolution du parc, Données, plan d'affectation, charge des Coachs, imports,
  Messages, réglages du Directeur. Carte : la bulle des magasins grandit avec le zoom. Visages de la charte au choix
  dans la fiche de chaque personne, à la place de ses initiales (initiales tant que rien n'est choisi ; pas encore
  visibles dans l'espace franchisé).
- Carte des magasins : bulles deux fois plus petites, à la taille des anciens points, pour revoir la carte sous un réseau
  de 300 magasins (Joseph, 23/10/2026).
- Blason de ville : une figure au centre, comme dans la charte (voilier, hermine, sapin, sommet, château, beffroi, lavande,
  soleil… vingt figures), en blanc, ou en noir sur le jaune et le crème. Proposée selon le département, réglable dans la
  fiche du magasin. **Migration à passer : `0032_figure_blason.sql`** (sans elle, la figure proposée s'affiche, la figure
  choisie n'est pas gardée).
- Look V and B selon la charte graphique officielle (Joseph, 23/10/2026) : palette en duos de la charte partout (plus de
  bleu ; vert canard, jaune-or, orange, brique, crème), police Lato, titres en Alegreya (police libre proche de Coline,
  capitales pour les titres de page), filet en aplats jaune-or et vert canard, intitulés de section en cartouche noir,
  fond crème clair, connexion sur fond jaune avec les collines de la charte. Illustrations de la charte dans les états
  vides. Blason de ville à la place des initiales des magasins (forme littoral, montagne ou terres, réglable dans la
  fiche ; couleur selon la région). Carte : repères en bulle vide, couleurs de zone de la charte (une couleur enregistrée
  hors charte est remplacée à l'affichage). Compte rendu et fiche avant visite au format « lettre » de la charte. Textes
  des états vides au ton de la marque. Démarrage de l'app installée sur fond jaune, icône inchangée.
  **Migration à passer : `0031_topographie_magasins.sql`** (sans elle, tout s'affiche, la forme choisie n'est pas gardée).
- Animation du réseau : nouvel onglet Animation réseau (Directeur et RR) pour créer et suivre au même endroit
  communications, bonnes pratiques, sondages, formations, réunions et campagnes : quatre repères (lecture, réponses aux
  sondages, réponses aux invitations, exécution des campagnes), une ligne par contenu avec son taux, et le détail (qui n'a
  pas lu, qui a répondu, présences, exécution). Agenda : type Formation (catégorie à part), heure de début et contenu
  mis en forme ou en code HTML, nettoyé à chaque affichage ; le franchisé ouvre ce contenu depuis son accueil.
  Notifications sur le téléphone de chaque nouveau sondage, réunion ou formation, communication, bonne pratique et
  campagne, aux personnes concernées, une seule fois. **Migration à passer : `0030_animation_reseau.sql`, puis
  redéployer la fonction Supabase `notifier`.**
- Espace franchisé aligné sur celui de l'équipe (Joseph, 23/10/2026) : onglet Infos réseau à la place de Bonnes
  pratiques (communications et bonnes pratiques réunies, recherche et filtres, ses propositions), avec le nombre de
  nouveautés ; le canal Réseau V and B quitte ses Messages (ancienne adresse et lien du fil menant à Infos réseau, la
  communication citée gardée). Fiche magasin sans onglet Messages : le picto message ouvre le groupe du magasin, les
  bonnes pratiques du magasin ont leur onglet. Un franchisé d'un seul magasin arrive sur sa fiche par Mes magasins.
  Accueil : Mes chiffres et Repères réseau en tuiles, comme l'accueil de l'équipe. Sans migration.
- Comptes des franchisés créés depuis l'app : dans la fiche du franchisé, « Ouvrir l'accès » crée le compte (email de
  la fiche prérempli) et affiche un mot de passe provisoire à copier ou envoyer par email ; le franchisé choisit son mot
  de passe à la première connexion. « Nouveau mot de passe » remplace la réinitialisation dans Supabase. Retirer un
  franchisé, ou « Supprimer le compte », supprime son compte. Sans migration. **À déployer : fonction Supabase `comptes`
  (`supabase/functions/comptes/index.ts`)** ; tant qu'elle ne l'est pas, l'app garde l'ancien fonctionnement.
- Sondages (suite du sprint 22, A3) : les questions éclair deviennent des sondages de 1 à 5 questions (oui/non, choix
  ou note), posés dans Infos réseau par le Directeur ou un RR aux franchisés, à l'équipe (Coachs, et RR quand le
  Directeur pose) ou aux deux. L'équipe les remplit depuis son accueil et Infos réseau (rubrique Sondages) ; une
  question se répond d'un geste, plusieurs s'envoient ensemble. Résultats question par question, relance de l'équipe
  comprise. **Migration à passer : `0029_sondages.sql`.**
- Résumé automatique des comptes rendus dans le fil d'actualité : en tête de carte, la phrase clé (Synthèse, sinon
  notes, sinon première partie remplie) puis les faits (case nine box notée le jour de la visite, actions au plan,
  actions précédentes faites, sujets abordés). Construit par règles, sans IA ; pas de santé pour le franchisé. Sans migration.
- Challenge du mois (sprint 22, A6) : Santé du parc > Challenges. Le Directeur (réseau, région, liste) ou un RR (ses
  magasins) lance un challenge sur un mois : progression du CA, du panier moyen cave ou bar face au même mois de l'an
  dernier. Classement calculé par la base ; l'équipe voit le chiffre de ses seuls magasins. Si le challenge le prévoit,
  le franchisé voit sur son accueil son rang et le podium, sans aucun chiffre. **Migration à passer : `0028_challenges.sql`.**
- Bonnes pratiques proposées par les franchisés (sprint 22, A4) : dans son onglet Bonnes pratiques, le franchisé propose
  une pratique (titre, texte dicté ou écrit) et suit son état (En relecture, Publiée, Non retenue). Dans Infos réseau,
  l'équipe du magasin relit, complète (photos, thème) et publie au nom du franchisé, ou ne retient pas. Photos ajoutées
  par l'équipe à la relecture. **Migration à passer : `0027_pratiques_proposees.sql`.**
- Questions éclair aux franchisés (sprint 22, A3) : dans Infos réseau, le Directeur (tout le réseau ou une région) ou
  un RR (ses magasins) pose une question oui/non, à choix ou note de 1 à 5, avec ou sans le nom des répondants, ouverte
  jusqu'à une date. Le franchisé répond d'un geste depuis son accueil, une seule fois. Résultats, moyenne, détail par
  région et liste des franchisés sans réponse. Anonymat tenu par la base : la réponse est rangée sans compte ni nom.
  **Migration à passer : `0026_questions_eclair.sql`.**
- Réunions et formations (sprint 22, A2) : un événement de l'agenda invite des magasins (tout le réseau, une région ou
  une liste ; Directeur et RR seulement). Le franchisé répond Présent ou Absent depuis son accueil ; après la date,
  l'équipe pointe les présents dans l'événement. Fiche magasin, onglet Visites : réunions de l'année, « Présent à X sur
  Y ». La présence aux réunions s'ajoute aux repères d'engagement du franchisé. **Migration à passer :
  `0025_reunions.sql`.**
- Engagement du franchisé (sprint 22, A5), équipe seule : dans Équipe > Franchisés et en tête de sa fiche, trois repères
  sur 90 jours affichés tels quels, sans note : communications lues (Directeur et RR), tâches tenues dans les délais,
  dernier message écrit. Filtre « Peu engagés » (au moins deux repères en retrait : moins d'une communication sur deux
  lue, moins d'une tâche sur deux tenue, aucun message depuis 60 jours). Jamais dans l'espace du franchisé. Sans migration.
- Notifications sur le téléphone d'une tâche confiée et d'une communication à la une (sprint 22, F2) : les porteurs
  d'une nouvelle tâche (sauf celui qui l'écrit) la reçoivent ; une communication mise à la une prévient les franchisés
  visés, une seule fois. Les @ dans les groupes étaient déjà envoyés (0018). **Migration à passer :
  `0024_notifications_taches_une.sql`, puis redéployer la fonction `notifier`.**
- Infos réseau, seul endroit des communications et bonnes pratiques pour l'équipe (sprint 22, S1) : les canaux
  « Réseau V and B » et « Bonnes pratiques » quittent Messages, qui ne garde que les conversations ; leurs anciennes
  adresses mènent à Infos réseau, comme les liens du fil vers une bonne pratique. Un seul compteur de nouveautés,
  celui de l'icône Infos réseau. Le franchisé garde le canal Réseau dans ses Messages et son onglet Bonnes pratiques.
  Sans migration.
- Ouverture plus rapide (sprint 22, F1) : chaque grand écran (Magasins, fiches, Visites, Agenda, Santé du parc, Messages,
  Tâches, Infos réseau, Équipe, espace franchisé) a son propre fichier, chargé à la demande puis préchargé en tâche de
  fond ; carte, ligne et contact des fiches dans `src/components/Section.tsx`, calculs de l'agenda dans
  `src/data/agenda.ts`. Fichiers téléchargés avant l'accueil : 442 → 386 ko compressés (−13 %). Sans migration.
- Fiche magasin sans onglet Messages (sprint 22, S2) : le picto message de l'en-tête ouvre le groupe du magasin dans
  Messages ; six onglets, Visites passe dans ceux visibles sur téléphone. Les anciens liens `?vue=messages` mènent au
  groupe. La fiche du franchisé garde son onglet Messages. Sans migration.
- S'inspirer d'un magasin qui réussit (sprint 22, A1) : dans Chiffres et santé de la fiche magasin, sous les leviers,
  les 3 magasins les plus forts sur le levier en retrait sur les 3 derniers mois (panier : valeur moyenne ; flux :
  évolution vs N-1), de la même région d'abord, sinon de tous les magasins visibles du compte ; leur franchisé, leurs
  bonnes pratiques, et un bouton pour lui écrire. Équipe seule (`inspirationsDu` dans `src/data/leviers.ts`,
  test `leviers.spec.ts`). Sans migration.
- Fiche magasin : Journal et Bonnes pratiques ont chacun leur onglet (Joseph, 22/10/2026), au lieu d'être sous la Fiche.
  Les liens du fil vers une bonne pratique ouvrent l'onglet Bonnes pratiques. Sans migration.
- Compte rendu dans le fil d'actualité (Joseph, 22/10/2026) : une vignette carrée « Compte rendu », comme une photo, ouvre le
  compte rendu dans une fenêtre (plein écran sur téléphone) ; la fermer ou revenir en arrière laisse le fil à la même place,
  pour aimer ou commenter. Le bouton PDF mène à la page imprimable. Sans migration.
- « Vu par » des bonnes pratiques (Joseph, 22/10/2026) : comme pour les communications, le Directeur et les Responsables
  Régionaux voient sous chaque bonne pratique combien de franchisés l'ont vue, et lesquels pas encore. Un franchisé qui affiche
  les bonnes pratiques les a vues. **Migration à passer : `0023_lectures_pratiques.sql`.**
- Photo d'en-tête facultative sur les bonnes pratiques (Joseph, 22/10/2026) : affichée en grand au-dessus du titre, comme
  pour une communication, et rangée avec les photos de la pratique (champ `entete` dans `bonnes_pratiques`, les franchisés la
  voient avec les mêmes règles que les autres photos). Sans migration.
- Canaux « Réseau V and B » et « Bonnes pratiques » des Messages présentés comme un groupe (Joseph, 22/10/2026) : les
  publications défilent comme des messages, la plus récente en bas ; seuls ceux qui publient ont le bouton en pied, tout le
  monde aime et commente. Recherche et filtres restent dans Infos réseau. Sans migration.
- Fiche magasin sans fil (Joseph, 22/10/2026) : l'onglet Fil disparaît, la fiche s'ouvre sur l'onglet Fiche, qui reçoit le
  journal (notes, santé, déploiements, Coachs) et les bonnes pratiques du magasin ; même chose pour la fiche du franchisé.
- Onglet Infos réseau (Joseph, 22/10/2026) : toutes les communications et toutes les bonnes pratiques réunies, côte à côte sur PC,
  en deux onglets sur téléphone, avec une recherche et des filtres communs (magasin, thème, période). Icône dans l'en-tête,
  à droite du « + », avec le nombre de communications et bonnes pratiques pas encore vues (préférences du compte, sans
  migration) ; équipe seulement (test `infos-reseau.spec.ts`).
- Épingler une conversation (Joseph, 22/10/2026) : punaise dans l'en-tête de la conversation ; les épinglées passent en tête
  de Messages, sous Réseau V and B et Bonnes pratiques, et suivent le compte du PC au téléphone (préférences, sans migration).
- Messages et Tâches deviennent deux onglets (Joseph, 22/10/2026) : Échanges s'appelle Messages, Tâches a son onglet
  (`/taches`) avec un compteur rouge (tâches en retard et tâches confiées pas encore vues, chacune une fois ; « vu »
  suivi du PC au téléphone par les préférences du compte, sans migration). Téléphone : barre du bas Accueil, Visites,
  Messages, Tâches, Santé ; Magasins passe dans le menu du compte et reste dans la recherche. Franchisé : Messages et
  Tâches séparés aussi (test `onglet-taches.spec.ts`).
- Quitter un groupe : le groupe disparaît aussitôt de la liste (la messagerie est rechargée), avec le message de confirmation.
- Fil d'actualité de l'accueil : seulement les comptes rendus de visite, les bonnes pratiques et les communications
  (plus de messages, tâches ni chiffres ; la fiche magasin garde tout). J'aime et commentaires sur chaque compte
  rendu, pour l'équipe et le franchisé, chacun sur ses magasins. Échanges : les comptes rendus quittent les groupes
  magasin (test `fil-actualites.spec.ts`). **Base : `0022_reactions_visites`.**
- Bouton Créer (22/10/2026) : les choix s'ouvrent en menu juste sous le bouton, plus de fenêtre au centre ;
  absences retirées de l'app (menu Créer, menu des cases de l'Agenda, catégorie Congés, glisser et étirer,
  remplaçant suggéré, Ma semaine de l'Accueil). La table `leaves` reste en base, sans migration.
- Retouches de Joseph (22/10/2026) : plus de puces « Trier par » sur la liste des magasins (téléphone et PC étroit) ;
  Santé du parc > Chiffres, le filtre Alerte rejoint la barre, juste après Coach ; jusqu'à 20 thématiques de
  déploiement lisibles (fiche magasin : avancement puis thématiques rangées par état ; onglet Déploiements :
  avancement en grille sur PC, 5 premières puis le reste sur téléphone, points sur deux rangées) ; Paramètres >
  Import et export, un seul « Importer » par référentiel : le classeur des visites, l'export Asana et l'export mensuel
  des chiffres sont reconnus sur les cartes Visites, Nine box, Déploiements et Chiffres mensuels (section
  « Fichiers de suivi » retirée) ; planifier une visite sans heure, événement Google Agenda à la journée ;
  Échanges, « Avec le franchisé » / « Équipe seule » devient un picto cadenas à côté de l'envoi, le texte commencé
  suit ; bouton « Exporter » retiré de Magasins, Visites et Santé du parc (choix de Joseph), les exports complets
  restent dans Paramètres > Import et export (test `retouches-sante-echanges.spec.ts`). Pas de migration.
- Échanges sur PC : « Mes tâches » s'ouvre aussi quand une conversation est affichée.
- Menu réorganisé : la partie Paramètres passe de sept à trois entrées (Équipe, avec Collaborateurs et Franchisés
  en onglets ; Évolution du parc ; Paramètres, avec Charge des Coachs et Import et export en rubriques). Campagnes
  quittent les Visites pour Santé du parc, à côté de Déploiements ; Bonnes pratiques deviennent un canal épinglé
  d'Échanges, sous le Réseau V and B. Les anciennes adresses mènent au nouvel endroit (test `menu-reorganise.spec.ts`).
  Pas de migration.
- Revue mensuelle du Responsable Régional : nouvel onglet « Revue » de sa fiche. Pour le mois choisi (le mois écoulé
  par défaut) : magasins qui décrochent, visites faites par Coach face à la référence nine box du mois, tâches en
  retard à la fin du mois, changements de case ; téléchargeable en PDF (`src/data/revue.ts`,
  `src/components/RevueRR.tsx`, test `revue-rr.spec.ts`). Pas de migration.
- Favoris, fiches récentes, vues enregistrées de Magasins et lecture du canal « Réseau V and B » suivent le compte :
  rangés dans la base en plus de l'appareil, ils se retrouvent sur le PC comme sur le téléphone ; au premier
  lancement, ce que l'appareil avait déjà est repris (`src/lib/preferences.ts`, test `preferences-compte.spec.ts`).
  Équipe seulement ; le franchisé garde ses réglages sur l'appareil. **Base : `0021_preferences`.**
- Magasins sur PC large (1 100 px et plus) : chaque ligne montre l'alerte, l'évolution du CA vs N-1, la case nine box,
  la dernière visite et les tâches en cours, en colonnes ; un clic sur un titre trie (Magasin, CA vs N-1, Case,
  Vu, Tâches) et remplace les puces de tri. Téléphone et PC étroit inchangés (`src/components/ListeMagasins.tsx`,
  test `magasins-colonnes.spec.ts`). Pas de migration.
- Fiche magasin, un seul fil : le Journal entre dans le Fil (notes, changements de santé, déploiements, Coachs,
  ouverture, mêlés aux visites, tâches et chiffres, du plus récent au plus ancien) ; puce « Journal » pour les voir
  seuls ; « + Note » en tête du fil ; une note ou un classement se modifie d'un toucher. Plus de doublon de la même
  visite. En-tête : les compteurs sans valeur (CA du mois, écart) disparaissent au lieu d'un tiret ; fil pleine
  largeur sur PC (`journalDansLeFil` dans `src/components/Journal.tsx`). Pas de migration.
- Leviers du CA : dans la fiche magasin (Chiffres et santé), panier et flux de la cave et du bar placés face au réseau
  du même mois (moitié centrale du réseau en bande, médiane, écart en %) et au même mois de l'an dernier ; le levier
  le plus en retrait d'au moins 5 % est nommé (panier comparé au réseau, flux comparé à N-1). Magasins : filtre
  Levier (Panier cave, Flux cave, Panier bar, Flux bar), repris dans les vues enregistrées et l'export
  (`src/data/leviers.ts`, test `leviers.spec.ts`). **Base : `0020_reperes_quartiles`** (sans elle, la bande
  part de la médiane).
- Tâches de l'équipe cachées au franchisé : une tâche créée depuis un message du fil « Équipe seule » n'est plus
  renvoyée à l'espace franchisé (ni à l'aperçu « Voir comme »), le franchisé ne peut pas la cocher ni lire ses fichiers ;
  l'équipe la voit marquée « Équipe seule » (test `taches-equipe.spec.ts`, contrôles dans `regles_acces.sql`).
  Correction de sécurité reportée dans 0005, 0007 et 0009. **Base : `0019_taches_equipe`.**
- Tâches à plusieurs porteurs : le champ « Porteurs » accepte plusieurs personnes du magasin (franchisé, Coach,
  RR, Directeur) partout où l'on crée ou modifie une tâche (fiche magasin, compte rendu, Échanges, Mes tâches).
  La tâche figure dans « Mes tâches », l'Accueil et le compteur de chacun de ses porteurs. Rangés dans le champ
  `porteur`, séparés par des virgules : anciennes tâches inchangées, pas de migration (`src/data/actions.ts`).
- Échanges sur téléphone : la conversation tient dans l'écran visible, clavier compris. Le nom du magasin, du
  groupe ou de la personne reste en haut, la saisie tout en bas, et seuls les messages défilent.
- Échanges façon messagerie : un onglet « Échanges » remplace la cloche, Messages, Tâches et Communications.
  Discussions | Mes tâches ; un groupe par magasin avec deux fils, « Avec le franchisé » et « Équipe seule » ;
  comptes rendus et tâches affichés dans le fil ; « En faire une tâche » depuis un message ; groupes libres créés
  par le Directeur ou un RR ; canal « Réseau V and B » épinglé (les communications) ; messages à deux inchangés.
  Prévenus : franchisé et Coach de tout, RR et Directeur s'ils sont cités ou ont déjà écrit dans le fil.
  Barre du bas téléphone : Accueil · Magasins · Échanges · Visites · Santé, « + » dans l'en-tête.
  Anciennes adresses redirigées (`src/pages/Echanges.tsx`, test `echanges.spec.ts`).
  **Base : `0018_echanges_groupes`.**
- Accueil de pilotage : quatre repères en tête (CA vs N-1, magasins qui décrochent, visites de l'année face à la
  référence nine box, santé du parc), Actualités en colonne principale, À traiter, Mes tâches et Cette semaine à
  droite. Téléphone : repères qui glissent, un bloc court à onglets (deux lignes, puces une fois la liste dépliée),
  puis les actualités. Le franchisé retrouve les actualités de ses magasins (test `accueil-pilotage.spec.ts`).
- Téléphone : les onglets affichent autant de rubriques que la largeur le permet avant « Plus » (fiche magasin :
  Fil, Fiche, Tâches et Messages sur les grands téléphones). Magasins : rangée de lettres A, B, C… retirée, les
  intertitres par lettre restent.
- Agenda interactif : cliquer dans une case (ou sur « + » du jour) propose Visite, Absence ou Événement à cette date
  (visite à venir = planifiée, visite passée = compte rendu) ; sur PC, glisser un événement, une absence ou une visite
  prévue change sa date, tirer le bord droit d'un événement ou d'une absence change sa fin ; sur téléphone, « + » sur
  chaque jour et toucher un jour libre de la bande. Les campagnes datées apparaissent dans l'agenda (catégorie
  Campagnes, lien vers la campagne), limitées aux campagnes qui touchent un magasin visible du compte
  (`src/pages/Agenda.tsx`, test `agenda-interactif.spec.ts`). Pas de migration.
- « Actions » devient « Tâches » partout à l'écran : onglet des fiches magasin et Coach, listes en cours et faites,
  fenêtre d'ajout et de modification, messages de confirmation, compte rendu et préparation de visite (« Tâches en cours »,
  colonne « Tâche », « N tâches au plan »), message envoyé au franchisé (« Nos tâches »). « Plan d'action » (titre du
  compte rendu) et « Autres actions » (menu ⋯) inchangés. Code et clés de base inchangés. Pas de migration.
- Recherche globale : en tapant le nom d'une personne (Coach, Responsable Régional, franchisé, responsable de magasin),
  sa fiche passe en tête, avant ses magasins ; elle n'est plus poussée hors de la liste par les magasins qui la citent
  (`src/components/RechercheGlobale.tsx`, test `magasins.spec.ts`). Pas de migration.
- En-tête des fiches (magasin, Coach, RR, personne, espace franchisé) plus bas sur PC : CA du mois, écart vs l'an dernier
  et tâches en cours rangés sur la ligne du nom, entre les infos et les pictos ; téléphone inchangé
  (`ProfilPersonne` dans `src/components/Portefeuille.tsx`, test `entete-compact.spec.ts`). Pas de migration.
- Communications plus rapides : publier, modifier ou retirer ferme la fenêtre aussitôt (la page se met à jour
  sur place et la base suit ; si elle refuse, la fenêtre revient avec ce qui était saisi), sans relire tout le réseau ;
  au retour sur la page, la dernière liste s'affiche sans attendre ; commentaires retirés ou ajoutés sans attente ;
  liens des photos gardés 50 minutes pour qu'elles restent dans le cache du navigateur
  (test `communications-rapides.spec.ts`). Pas de migration.
- Onglets et barres de recherche et de filtres collés sous la barre du haut sur tous les écrans, comme dans les fiches
  (Visites, Magasins, Équipe, Santé du parc, Charge des Coachs, Agenda, Notifications, fil de l'accueil) ; les intertitres
  (mois, lettres, régions) se rangent dessous ; Paramètres : sommaire fixe sur PC, retour fixe sur téléphone
  (`src/components/Collant.tsx`, test `onglets-collants.spec.ts`). Pas de migration.
- Base de données remise en ordre : migrations numérotées dans `supabase/migrations/`, rejouées à chaque
  publication sur un PostgreSQL vide avec contrôle des règles d'accès (`npm run test:base`). Deux anciens
  scripts qui rouvraient les visites et les photos d'audit à tout compte connecté s'ils étaient rejoués sont corrigés.
- Base en ligne : le contrôle du 21/10/2026 a montré que toutes les tables étaient revenues à « tout compte connecté »
  (ancien script repassé) et que la dernière version des communications n'était pas passée. Remise à niveau en
  rejouant 0001 à 0012 — Base : `0012_garde_fous_et_journal` (+ suite complète)
- Documentation : schéma de la base ([docs/base-de-donnees.md](docs/base-de-donnees.md)),
  architecture ([docs/architecture.md](docs/architecture.md)), ce journal.
- Couleurs plus calmes : seul le rouge (Décroche, En retard, dépassement de charge) reste une pastille pleine ;
  orange, bleu et vert deviennent un texte coloré précédé d'un point. Sur téléphone, au-delà de 4 onglets,
  les 3 premiers restent visibles et « Plus » ouvre les autres dans un panneau du bas. « Voir plus » est
  gardé au retour arrière, pour retrouver la ligne quittée (#73)
- Tâches, messages, notifications : les tâches suivent la barre commune (recherche, filtres repliés sur téléphone,
  bouton rond) et sont rangées En retard, Cette semaine, Plus tard, Sans échéance ; bouton « Nouveau message »
  pour écrire à une personne du réseau ; notifications rangées Aujourd'hui, Hier, Cette semaine, puis par mois (#74)
- Écrans plus lisibles : « À traiter » commence par les urgences, avec des puces Urgent, Suivi, À voir pour filtrer ;
  Magasins affiche à droite la dernière visite (« vu il y a 45 j ») ; les photos restent en vignettes carrées, même
  seules, et s'ouvrent en plein écran ; Visites résume l'année en trois compteurs, « pas vus » filtre la liste ;
  nine box : cases vides discrètes et Coachs en initiales (plus de bulle qui recouvrait le libellé au téléphone) ;
  Équipe en liste : un intertitre par Responsable Régional, ses Coachs en lignes avec leur charge.
- Paramètres : un sommaire avec la valeur clé de chaque rubrique (charge maximale, seuils, délais), puis une
  rubrique par écran sur téléphone ; sur PC, le sommaire reste à gauche.
- Communications : le Directeur et le Responsable Régional voient « Lue par X franchisés sur Y » et, d'un toucher,
  qui ne l'a pas encore lue — Base : `0013_lectures_communications`
- Écrans plus compacts : sur téléphone, le compteur passe à droite du titre ; Plus en libellés seuls avec les postes
  à pourvoir ; Paramètres en lignes, le chiffre à droite ; contacts de la fiche à initiales, rôle sous le nom ;
  Magasins triés par nom, dernière visite ou évolution du CA, avec accès direct à une lettre ; fil de l'accueil
  regroupé par magasin et par jour ; Agenda en pastilles neutres et, sur téléphone, une bande des jours du mois ;
  plus de bouton de tournée par Coach dans Visites (la tournée reste dans Semaine) ; écrans peu utilisés chargés
  à la demande (application deux fois plus légère au démarrage).
- Communications : l'auteur ou le Directeur met une communication à la une jusqu'à une date ; elle reste en tête
  des Communications et du fil de l'accueil — Base : `0014_communications_a_la_une`
- Dernières finitions : sur PC, « À traiter » reste visible pendant qu'on fait défiler l'accueil ; sur téléphone,
  les filtres actifs de Magasins restent en puces sous la recherche ; fiche magasin à trois pictos, Planifier,
  Préparer et Modifier dans « Autres actions » ; historique des visites par mois avec vignettes ; postes à pourvoir
  en ligne grisée dans leur région ; absence et événement se créent depuis le bouton Créer.
- Magasins favoris et récents : « Ajouter aux favoris » dans « Autres actions » de la fiche ; favoris et 5 dernières
  fiches ouvertes en tête de Magasins (sans filtre) et de la recherche globale dès qu'on touche le champ. Gardés sur l'appareil.
- Fiches des personnes réservées : le Directeur voit toutes les fiches ; un Coach ou un Responsable Régional, celles
  de l'équipe et des seuls franchisés de ses magasins (préalable à l'ouverture de leurs comptes) — Base : `0015_fiches_personnes`
- Notifications sur le téléphone : « Recevoir les notifications sur cet appareil » dans le menu du compte ; un message
  privé reçu et, pour le franchisé, un nouveau compte rendu de visite arrivent en notification, même app fermée
  (sur iPhone, app ajoutée à l'écran d'accueil) — Base : `0016_notifications_telephone` + fonction Supabase `notifier`
- Visite prévue, visite faite : une visite planifiée ne compte dans le rythme et « pas vu depuis » qu'une fois son compte
  rendu enregistré ou confirmée « Faite » ; le jour J, Ma semaine propose « Faire le compte rendu » (prérempli des notes de
  préparation) ; date passée : ligne dans « À traiter » avec Faite et Reporter. Compte rendu commencé gardé sur
  l'appareil et repris à la réouverture, effacé à l'enregistrement — Base : `0017_visites_prevues`
- Fiche magasin en six onglets au lieu de neuf : Fil (le journal et les bonnes pratiques au bas du fil), Fiche,
  Tâches et campagnes, Messages, Visites, Chiffres et santé ; les anciens liens (santé, campagnes, journal) ouvrent
  l'onglet qui les accueille, à leur partie. Pas de migration.
- Magasins : filtre Alerte (Décroche, À surveiller, Pas vu depuis longtemps) ; une combinaison de recherche, filtres
  et tri s'enregistre sous un nom (« Enregistrer la vue ») et revient en puce au-dessus de la liste. Vues gardées sur
  l'appareil (`src/lib/vues.ts`). Pas de migration.
- Exporter : Magasins, historique des Visites et Santé du parc (Évaluer, Déploiements) partent en Excel avec exactement
  les lignes affichées, filtres compris ; Directeur et Responsables Régionaux seulement, sans téléphone ni courriel
  (`src/components/Exporter.tsx`). Pas de migration.
- Santé du parc, tableaux Évaluer et Déploiements (PC) : « Voir plus » est au bas du tableau et les lignes
  ajoutées apparaissent aussitôt ; chaque critère, la case et chaque thématique se trient (du plus haut au plus bas,
  puis l'inverse) et se filtrent par valeur (Faible, Moyen, Fort, non noté ; options de la thématique, non renseigné)
- Tableaux Évaluer et Déploiements : la colonne Magasin se trie de A à Z ou de Z à A et se filtre par nom,
  avec une recherche dans la liste
- Tableaux sur PC : le cadre du tableau défile vraiment (une carte masquait ce qui dépassait, « Voir plus » était
  hors d'atteinte à la souris) et sa hauteur tient compte des onglets et filtres collés en haut : la ligne des
  titres reste visible
- Tableaux Évaluer et Déploiements : « Voir plus » sous le tableau, toujours visible ; le tableau défile jusqu'aux
  lignes ajoutées
- Menu de l'équipe rangé (Joseph, 17/11/2026), sans migration : rubrique Réseau = Magasins, Santé du parc, Visites ;
  nouvelle rubrique Performance = Chiffres, Pilotage, Budget prévisionnel, Simulateurs, Marché extérieur. Santé du parc a
  son entrée dans le menu (elle reste aussi une vue des Magasins) ; même rangement dans le menu du compte sur téléphone.

## Sprint 25 — agenda, ouvertures, effet des déploiements (26/10/2026)

- L'agenda s'ouvre sur aujourd'hui, jours passés du mois repliés sous « Plus tôt ce mois », sans sous-titre (S1, #137)
- « Mon agenda dans Google Agenda » dans le menu du compte : lien secret par personne, ses visites et les événements,
  réunions et formations du réseau, lien remplaçable (F2, #137) — Base : `0034_agenda_abonne`, fonction « agenda » sans « Verify JWT »
- Ouvertures suivies par étapes dans la fiche et dans « À venir », saisies par le Directeur et les RR, retard signalé
  (F3, #137) — Base : `0035_ouvertures_etapes`
- Effet d'une thématique sur le chiffre dans la santé du parc : 3 mois après déploiement face à N-1, déployés contre
  non déployés, écart à partir de 10 magasins par groupe (F4, #137)
- Partager des photos depuis Android vers l'app, rangées en bonne pratique, message ou tâche d'un magasin (F5, #137)

## 21/10/2026

- Barre du bas en verre sur téléphone : flottante, translucide, onglet actif en pastille (#70)

## Sprint 19 — la journée du Coach, la charge du Directeur (20/10/2026)

- Charge des Coachs dans Paramètres, simulation, trajets et kilomètres par la route ; compte rendu envoyé au franchisé en un geste (#69)
- Visites : préparer et planifier en une fenêtre (date, heure, notes), lien Google Agenda prérempli (#65) — Base : `0011_preparation_visites`
- Fiches : Appeler, Message et Visite en pictos à côté du nom (#68)
- Fenêtre Créer plus compacte, icône à côté du libellé partout (#67)

## Sprint 18 — portefeuilles et Ma semaine (20/10/2026)

- Portefeuille Coach et RR, Ma semaine, espace franchisé au nouveau design (#59)
- Infobulles à 12 px (#60)
- Fiches : onglets collants, position gardée au changement d'onglet (#61) ; en-tête bas sur téléphone (#62)

## Sprint 17 — harmonisation et communications (20/10/2026)

- Onglets harmonisés, Évaluer et Déploiements en lignes, imports et thématiques dans Paramètres, communications du réseau aux franchisés (#58) — Base : `0008_communications`
- Communications mises en forme (collées depuis un courriel) et reprises dans le fil d'activité (#63)
- Fil façon réseau social : photos des communications, bonnes pratiques de tout le réseau, J'aime et commentaires (#64) — Base : `0010_pratiques_reactions`

## Sprint 16 — app fluide, façon réseau social (20/10/2026)

- Accueil « À traiter » et fil d'activité, barre du bas avec Créer, listes en lignes (tableau au choix sur PC), fiche magasin en profil, J'aime sur les bonnes pratiques (#57)
- Visites : onglets Rythme et Historique sans blocage sur un grand réseau (#56)

## Messagerie, tâches et pièces jointes (20/10/2026)

Livré entre les sprints 13 et 16, sans numéro de sprint.

- Messagerie façon Messenger : conversations par magasin, @ simplifié (#49)
- Messagerie par personne, « Équipe seulement », page Notifications (#50)
- Échanges privés à deux, magasins cités avec # (#51) — Base : `0006_messagerie` repassée
- Actions : liste partagée à faire / faites pour l'équipe et le franchisé (#52) — Base : `0007_actions_franchise`
- Tâches : porteur choisi, liste de chacun, icône à côté de la cloche (#53)
- Pièces jointes : photos et fichiers sur les tâches et les messages (#54) — Base : `0009_pieces_jointes`
- En-tête : aperçu des tâches et des messages (#55)

## Sprint 13 — ouvrir l'app aux Coachs (19-20/10/2026)

- Accès de l'équipe ouverts depuis la fiche du Coach ou du RR, droits sur les référentiels, fiche avant visite, « Voir comme » (#47) — Base : `0005_cloisonnement_equipe` repassée
- Campagnes régionales tenues par les Responsables Régionaux (#48) — Base : `0005_cloisonnement_equipe` repassée

## Sprint 12 — messagerie et cloisonnement de l'équipe (19/10/2026)

- Messagerie par magasin, @mentions, cloche de notifications (#44) — Base : `0006_messagerie`
- Coach et RR : sans Paramètres, limités à leurs magasins à l'écran et dans la base (#45) — Base : `0005_cloisonnement_equipe`

## Sprint 11 — espace franchisé cloisonné (19/10/2026)

- L'Équipe passe en tête du groupe Paramètres (#41)
- Espace franchisé cloisonné par la base : le franchisé ne lit aucune table (#42) — Base : `0004_acces_franchises`
- Actions hors visite, ligne des titres fixe dans les tableaux (#43)
- Fiche magasin : audits dans l'onglet Visites (#46)

## Sprint 10 — fiche magasin en onglets (19/10/2026)

- Fiche magasin en onglets, actions suivies, associés et mandats, accueil par rôle (#40)

## Sprint 9 — nine box paramétrable (19/10/2026)

- Franchisé noté sur 5 critères pondérés, grille réglable (#39)
- Une date par déploiement (export et fiche magasin) (#38)

## Sprint 8 — référentiels, sauvegarde, campagnes (16/10/2026)

- Import et export Excel de chaque référentiel, sauvegarde complète, campagnes (#36)
- Import : une ligne absente du fichier est supprimée (#37)

## Sprint 7 — audits et photos (15/10/2026)

- Grilles d'audit hygiène et excellence opérationnelle, avec photos (#34) — Base : `0003_photos_audits`
- Photos sur toutes les visites et bonnes pratiques (#35)

## Sprint 6 — piloter au chiffre (15/10/2026)

- Chiffres mensuels, alerte de décrochage, appels hors rythme, note d'audit (#12)
- Affectations au mois, visites à plusieurs participants (#14)
- Menu : Santé du parc et Équipe échangés (#15) ; nine box : un changement par jour (#16)
- Chiffres : panier moyen et flux cave et bar, marge, CA cumulé calculé (#17)
- Plan d'affectation qui ne bloque plus (#18)
- Import du classeur de suivi des Coachs et des notes d'audit (#19, #20)
- Santé : modifier, supprimer ou effacer les classements nine box (#21, #22)
- Carte : magasins à leur vraie position, Coachs et RR avec leur picto et à la bonne commune (#23, #25, #28)
- Écrans ouverts en haut de page (#24) ; plus de page blanche après une mise en ligne (#26)
- Fiche magasin : chiffres d'un mois modifiables (#27), carte Google intégrée (#29)
- Barres d'outils et onglets cohérents partout (#30, #31, #32)
- Santé du parc > Chiffres alignés sur la fiche, décrochage sur l'écart de CA (#33)

## Sprint 5 — suivi des magasins (14-15/10/2026)

- Rythme de visite selon la nine box, historique de la santé, journal (#7)
- Année civile à la place de l'année fiscale (#8)
- Équipe : menu simplifié, zones réparties par temps de trajet (#9) ; tournées sur les vrais trajets routiers (#11)
- Historique daté : classement à une date choisie, import avec date (#10)

## Sprints 0 à 4 — fondations (14/10/2026)

- Sprint 0 : dépôt, React + MUI aux couleurs V and B, navigation PC et téléphone, connexion, tests Playwright, publication sur GitHub Pages
- Sprints 1 à 4 : magasins et carte, équipe et charge, visites et agenda, pilotage (accueil, santé du parc)
- Le même jour : zones Coach et RR sur la carte (#1), fiches personnelles et Franchisé (#2), Équipe en onglets (#3),
  charge des Coachs repensée (#4), compte rendu de visite dicté et plan d'action (#5, #6) — Base : `0002_visites_compte_rendu`
- Base de départ : les 9 tables de l'ancienne app, verrouillées aux comptes connectés — Base : `0001_tables_de_base`
