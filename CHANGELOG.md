# Journal des versions

L'app en 20 sprints, du premier au plus récent. Chaque sprint donne son objectif, ce qu'il a livré (dans l'état où
c'est aujourd'hui), ses demandes de fusion et ses migrations.

- **#n** : demande de fusion du dépôt `VandB-Reseau/vandb-reseau` ; **P#n** : demande de fusion de l'ancien dépôt du
  pilotage financier, `VandB-Reseau/vandb-pilotage`.
- **Base** : migrations de la série de l'app (`supabase/migrations/NNNN`) ; « pilotage NNNN » : historique figé du schéma
  `pilotage` (`supabase/migrations/pilotage/NNNN`). Toutes sont passées en ligne, sauf mention « à passer ».
- Sur GitHub, chaque demande de fusion porte l'étiquette de son sprint (`Sprint 01` à `Sprint 20`) : un filtre par
  étiquette retrouve tout le détail d'un sprint.

| Sprint | Dates | Thème | Demandes de fusion |
| --- | --- | --- | --- |
| 1 | 14/10 | Fondations | #1 à #6 |
| 2 | 14-15/10 | Suivi des magasins et pilotage au chiffre | #7 à #33 |
| 3 | 15-19/10 | Audits, référentiels, nine box, fiche magasin | #34 à #40 |
| 4 | 19-20/10 | Cloisonnement des accès | #41 à #48 (sauf #44) |
| 5 | 19-20/10 | Messagerie, tâches et fil d'activité | #44, #49 à #70 |
| 6 | 21/10 | Base sécurisée et priorités du terrain | #71 à #94 |
| 7 | 22-23/10 | Échanges, leviers du CA, Infos réseau | #95 à #122 |
| 8 | 23-24/10 | Animation du réseau et charte V and B | #123 à #134 |
| 9 | 24-27/10 | Agenda, ouvertures, exploitation et contrats | #135 à #149 |
| 10 | 26-28/10 | Pilotage financier : socle du budget | P#1 à P#8 |
| 11 | 28/10 | Pilotage financier : trésorerie, quadrimestres, alertes | P#9 à P#11 |
| 12 | 28-29/10 | Pilotage financier : économie du franchisé, hypothèses par univers | P#12 à P#23 |
| 13 | 02-03/11 | Pilotage financier : budget simplifié et paramétrage | P#24 à P#47 |
| 14 | 03-04/11 | Pilotage financier : passage d'année, préparation de la fusion | P#48 à P#51 |
| 15 | 04-09/11 | Fusion : le pilotage financier entre dans l'app | #150 à #156, P#52 |
| 16 | 09-13/11 | Refonte façon SaaS | #157 à #170 |
| 17 | 13-16/11 | Simulateurs du franchisé et fiche magasin | #171 à #203, #205, P#53 à P#55 |
| 18 | 16-18/11 | Marché extérieur, Accueil, onglet Pilotage, tâches | #204, #206 à #240, P#56, P#57 |
| 19 | 19-24/11 | Simulateurs des gros marchés, écrans visuels, rapidité | #241 à #262, P#58 |
| 20 | 25-29/11 | Carnet, accès Direction, dépôt unique, bilan des événements | #263 à #272, P#59 à P#61 |

## À venir

Chaque nouvelle demande de fusion ajoute ici sa ligne (avec la migration à passer s'il y en a une) ; la ligne est
rangée sous son sprint quand le sprint se termine.

- Sprint 22 : **Gamme : la place saisie change la gamme tout de suite**, sans sortir du champ ni risquer de la perdre en changeant d'onglet. Un cœur de gamme
  vend 20 % de plus que le produit qu'il remplace, réglable ; celui qui perdrait encore de la marge n'est plus proposé (Joseph, 02/01/2027). Sans migration.
- Sprint 22 : **Gamme : une famille, une sous-famille ou un niveau de prix trop fourni rend des places à celui qui en manque**, même si ses produits se
  vendent un peu ; « Pas assez de références » dit ce qui est fait ou ce qui bloque (Joseph, 01/01/2027). Sans migration.
- Sprint 22 : simulateur « Productivité et frais de personnel », les extras se saisissent dans l'équipe (catégorie
  « Extra », heures par semaine et taux horaire brut, arrivée et dernier mois pour une saison), comme dans l'équipe du
  budget, dont ils sont repris ; fin du bloc d'heures d'extras mois par mois. Sans migration.
- Sprint 22 : **simulateur « Productivité et frais de personnel »** (famille Équipe). CA HT des 12 mois (budget, an dernier
  en caisse, ou CA annuel réparti), équipe en lignes simples (charges calculées comme au budget), heures d'extras par mois ;
  4 chiffres de l'année, graphique, tableau mois par mois (% frais de personnel, CA HT par heure coloré face à la cible du
  réseau selon la part du bar) (Joseph, 01/01/2027). Migration **0075_simulations_productivite** à passer pour l'enregistrer.
- Sprint 22 : **Gamme : le gain suit le mix client**. Chaque point gagné dans « de la gamme suit les ventes » rapporte 0,5 % du CA cave du rayon, réglable. Arrêter
  là où il y a trop et ajouter là où il manque comptent tous les deux ; un arrêt ne perd aucune vente (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Première ouverture plus rapide**. Les icônes partent en un seul fichier au lieu d'une soixantaine : le budget d'un magasin s'ouvre
  en 3,3 s au lieu de 4,6 s la première fois, sur une 4G moyenne simulée. Sans migration.
- Sprint 22 : **Gamme : plusieurs états datés par magasin**. Un état garde ses fichiers, sa place et ses choix à une date ; tous se rouvrent et se modifient.
  « Nouvel état » en crée un autre à une autre date, avec la place et les réglages du précédent et de nouveaux fichiers. Le travail déjà fait devient le
  premier état du magasin (Joseph, 31/12/2026). Migration 0074_gamme_etats_dates, passée en ligne le 31/12/2026 sous le numéro 0073.
- Sprint 22 : **Franchisé : Concurrence et Prospection s'ouvrent sur place**. Depuis le menu, plus de renvoi vers la
  fiche du magasin (le menu restait sur « Mon magasin ») : la page garde son titre et le menu reste sur sa ligne. Avec
  plusieurs magasins, une puce par magasin pour choisir lequel (avant : toujours le premier). Sans migration.
- Sprint 22 : **Usage de l'app, sans espionner**. Chaque compte (franchisés et équipe) note par jour et par rubrique son
  temps actif et ses ouvertures, rien d'autre ; le Directeur lit dans Réglages › Utilisateurs › Usage les jours actifs,
  le temps par jour actif et les rubriques les plus utilisées, sur 7 ou 30 jours (Joseph, 31/12/2026). Migration
  **0073_mesure_usage à passer**.
- Sprint 22 : **Magasins d'un franchisé modifiables depuis son accès**. Dans Réglages › Utilisateurs › Franchisés, la
  fiche du compte liste ses magasins, chacun menant aux associés du magasin ; le Directeur rattache un autre magasin ou
  en retire un, ce qui inscrit la personne parmi les associés ou pose sa sortie au jour. Sans migration.
- Sprint 22 : **Photos en grand sans quitter la page**. Une photo (compte rendu de visite, audit, Mon journal, pièces
  jointes des tâches et du carnet) s'ouvre en grand par-dessus la page au lieu d'un nouvel onglet ; la croix en haut à
  droite, Échap ou un clic à côté la referment. Sans migration.
- Sprint 22 : **Mon journal : vus et pas vus bien distincts sur la carte**. Avec « Magasins que j'ai vus », les magasins vus
  passent en bulle verte pleine, plus grande et au-dessus, ceux pas encore vus en bulle blanche cerclée de gris ; les zones
  colorées et les pictos des Coachs et des RR se retirent pendant ce mode (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Recherche du téléphone en plein écran**. Ouverte, la liste couvre l'écran sous l'en-tête, bord à bord, et
  s'arrête au-dessus du clavier ; la barre du bas et le « + » s'effacent le temps de la recherche (Joseph, 31/12/2026,
  capture iPhone). Sans migration.
- Sprint 22 : **Gamme : la marge du bar n'est plus comptée comme perdue**. Un produit vendu au bar et jamais à la cave sort des rayons de la cave : une ligne « Au bar », rien à
  arrêter. Un produit épuisé qui se vend bien ne s'écarte plus faute de place. Un arrêt ne fait perdre aucune vente, et le CA
  gagné se lit en euros et en pourcentage à chaque étage. « Place et réglages » devient un onglet, au même niveau que « Ma gamme »
  (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : une fiche PDF claire**. Dans « Mon récap », la liste suit le même ordre et les mêmes chiffres que « Ma gamme » : par univers et par famille,
  ce qu'il faut arrêter, remplacer, doubler, ajouter, et pourquoi. Le PDF reprend cette fiche, tout ouvert, une case à cocher au stylo par ligne, en
  entier ou par univers. L'Excel gagne la colonne « Pourquoi » (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : le bon mix, de haut en bas**. À chaque étage de l'arbre des unités de besoin (famille, sous-famille, format ou niveau de
  prix), la part des références suit la part des ventes ; des ventes tenues par 1 ou 2 produits les font doubler, sans rien ajouter. Une ligne
  annonce ce qu'on trouve en l'ouvrant, avec les mêmes chiffres, et le gain se lit partout : mix, marge, stock, cœur de gamme. Les produits
  sont rangés comme dans le « Diagnostic cœur de gamme », portos et vins doux avec les liqueurs. Une référence ajoutée compte pour ses
  ventes, plus seulement pour sa place (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Mon journal : des photos à chaque passage**. Jusqu'à 12 photos par passage, ajoutées depuis le téléphone
  ou l'ordinateur, réduites avant l'envoi ; elles se revoient dans les passages déjà notés et leur nombre s'affiche dans
  la liste. Rangées dans un espace à part, lu par mon seul compte (Joseph, 31/12/2026).
  **Migration à passer : 0072_journal_photos.**
- Sprint 22 : **Gamme : les grands crus à part**. Ils ne comptent plus dans la place des meubles vin, ni dans les références visées.
  « Place et réglages » devient un sous-onglet. Le milieu de gamme qui se vend reçoit la place du haut de gamme qui dort, dans la même région
  (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : l'origine passe avant le prix**. Une origine qui a déjà trop de références n'en reçoit plus ; la place va à celles qui vendent
  plus que leur part (whisky français). Un whisky au nom inconnu n'est plus compté en Écosse (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : les références visées suivent la place saisie**, rayon par rayon. Le minimum en rayon et un carton entamé ne comptent plus
  comme du surplus. Avec peu de mois de ventes, les propositions sont à confirmer ; un produit récent n'est pas jugé (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : « Mon récap » remplace « Mon suivi »**. La trésorerie, la marge et les références gagnées par univers, puis une liste à
  imprimer ou à ouvrir dans Excel ; plus rien à cocher ni à suivre (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : le cœur de gamme visé selon la place**. L'objectif à un an ne compte que les références qui tiennent dans le magasin
  (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : des règles qui ne se contredisent plus**. Une seule liste de ce qui part, pour la gamme, le suivi, le déstockage et la
  commande ; les ruptures sont toutes dans la commande ; plus de cœur de gamme jugé trop lent au sol (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : stock à vérifier et ruptures, sous le travail de la gamme**. Les bonnes ventes en rupture, et les bouteilles seules jamais vendues à
  pointer en rayon, présentes ou absentes ; on peut passer et y revenir (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : la durée de stock par famille**, dans les Règles de commande, à la place du « Stock maxi » par rayon ; 12 mois en
  spiritueux, 6 en vin, 3 en craft, 2 ailleurs. Un spiritueux vendu 2 fois par an ne s'arrête plus. Sur iPhone, la recherche n'agrandit plus la page (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : doubler avant d'ajouter**. Quand 1 ou 2 références font l'essentiel des ventes, l'outil propose de les mettre sur
  2 places en linéaire avant d'ajouter une référence ; des craft peu vendues peuvent s'arrêter (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : la famille Craft**. En crémaillère, tous les styles réunis, en 33 ou en 44 cl ; un whisky rangé avec les bières par la
  caisse (Old Malt Cask) redevient un whisky (Joseph, 31/12/2026). Sans migration.
- Sprint 22 : **Gamme : un même vin ne se propose plus deux fois** (deux codes ou millésimes, dont un sans sa région), et plus de
  « − 1 emplacement ». En crémaillère, plus de remplacement quand le nom ne dit pas le style (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : les priorités à chaque étage**. Cinq au plus à chaque étage, produits nommés dès la région ou le type ; plus de partie
  à part ni de case à cocher ; titres des listes de produits plus visibles (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : l'ordre des unités de besoin**. D'abord la famille, puis la région ou le type, puis le niveau de prix, dans la
  navigation, le calcul et les choses à faire (« Arrête 7 whiskies d'Écosse ») (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Fil d'actualité du téléphone dans les marges**. Les publications de l'Accueil ne vont plus bord à bord :
  mêmes marges à gauche et à droite que le champ Partager et les autres pages, coins arrondis (Joseph, 31/12/2026). PC
  inchangé. Sur la carte des Magasins, la bulle d'un magasin donne aussi le nom du franchisé (ou des associés). Sans
  migration.
- Sprint 22 : **Mon journal** (menu Mon travail, Directeur seul). Les magasins où je suis passé, la date et un commentaire
  général, pour le souvenir ; les magasins pas encore vus ; sur la carte des Magasins, « Magasins que j'ai vus » colore
  les vus en vert et les autres en orange (Joseph, 30/12/2026). **Migration à passer : 0071_journal_perso.**
- Sprint 22 : **Concurrence, un magasin au choix depuis le menu**. La page Concurrence s'ouvre, comme la Prospection, sur
  l'onglet « Un magasin » : on choisit le magasin et on y suit ses concurrents, ses notes et ses relevés de prix. Les
  rapports (Magasins exposés, Enseignes, Prix) deviennent les onglets suivants ; un magasin cliqué s'y ouvre dans la page
  (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : niveau « Grands crus »**. Vins tranquilles à 35 € et plus, dans chaque couleur et région ; jamais remplacés par un vin
  plus simple, et chaque région garde au moins le sien (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : 5 choses à faire, puis l'analyse un étage à la fois**. Même page pour le coach et le franchisé : les plus gros
  arrêts, ajouts et remplacements en une phrase, à cocher ; dessous, univers, famille et prix, unité de besoin, produits, toujours avec
  les barres références, stock et ventes. Remplace « Besoins à revoir » et « Univers par univers » (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : remplacements dans la même couleur et le même niveau de prix**, sinon le produit reste (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : saison et moyenne par mois**. Ventes ramenées à un mois moyen quelle que soit la période déposée, parts de ventes
  corrigées de la saison, ajouts hors saison datés (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : rééquilibrer**. Les références à arrêter là où il y en a trop, celles à ajouter là où les clients
  achètent, par besoin et niveau de prix ; chiffre d'affaires dans l'avant / après. Coffrets,
  caissettes, valisettes et bourriches hors gamme, comptés à part (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **listes de choix lisibles sur iPhone**. Clavier ouvert, la liste des magasins (Gamme, simulateurs, tâches…) s'écrasait à
  une bande vide ; sa hauteur ne dépend plus de l'écran (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **Gamme : la place ne se compare plus entre univers**. Tout le magasin montre références, stock et ventes ; la bière dit si la part est
  celle du sol ou de la crémaillère ; les mini-fûts sont à part, sans place à saisir (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **tableau des droits juste pour le franchisé**. La ligne « Médianes et comparaisons du réseau » indique
  « Repères anonymes » au lieu de « Non » : il voit déjà la médiane et le quart supérieur du réseau, sans nom de magasin.
  Affichage seulement, aucun accès ne change. Sans migration.
- Sprint 22 : **Gamme : un produit qui se vend ne sort plus**. L'outil ramenait tout magasin à 1 300 références et coupait les
  plus petits chiffres d'affaires, sans alcool et spiritueux en tête. Désormais un produit ne sort que si une référence cœur de
  gamme absente prend sa place dans la même unité de besoin, les invendus d'abord, et la raison est écrite. Unités de besoin
  fines pour le sans alcool, les softs et l'épicerie ; nombre de références en stock par famille ; gamme et place choisies sur
  les ventes de la cave, commande sur la cave et le bar ; spiritueux qui tournent à 6 bouteilles en rayon. Échanges
  proposés dans le même style seulement, avec leur raison, et jamais à perte. Sans alcool et softs réunis en un seul univers. Les besoins à revoir, eux seuls :
  place, stock et ventes, l'action, puis la raison au clic ; « Ta signature » sur un produit local ; avant / après par univers et
  pour tout le magasin. Place par rayon (sol,
  crémaillère, meubles) fixée par le magasin (nombre de meubles pour le vin, les spiritueux, le sans alcool et softs), avec un signal pour agrandir ou réduire ; repère de 1 500 boissons. Le réglage
  « Taille visée des magasins » disparaît (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **la concurrence ouverte au franchisé**. Onglet Concurrence dans la fiche de son magasin et entrée
  « Concurrence » de son menu : concurrents suivis, notes de menace, relevés de prix, repérage autour du magasin,
  ripostes dans ses tâches. Nouveau bloc « Prix des enseignes dans le réseau » (équipe et franchisé) : prix médian de
  chaque enseigne connue dans la région du magasin et en France, face au prix V and B, sans nom de magasin. La page
  se ferme au franchisé dans Utilisateurs › Droits (Joseph, 30/12/2026). Migration **0070_concurrence_franchise.sql à
  passer** (sans elle, l'onglet du franchisé reste vide et ne s'enregistre pas, le bloc des enseignes n'apparaît pas).
- Sprint 22 : **Gamme : le dépôt des fichiers en accueil**. Sans fichier, l'outil s'ouvre sur le dépôt des exports de caisse,
  en quatre étapes numérotées, plus sur l'exemple. L'exemple s'ouvre par « Voir un exemple » et se quitte par un bouton
  toujours à l'écran ou par le retour du téléphone (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **accès aux modules par rôle**. Dans Réglages › Utilisateurs › Droits, un tableau « Accès aux modules » :
  une case par module et par rôle (Directeur, Direction, RR, Coach, Franchisé). Sans accès, le module quitte le menu,
  la barre du bas, la recherche, et son adresse mène à l'Accueil. La Gamme est fermée par défaut à tous sauf au Directeur
  (Joseph, 30/12/2026). Migration **0069_pages_cachees.sql à passer** (sans elle, la Gamme reste fermée et les cases ne
  s'enregistrent pas, avec un message clair).
- Sprint 22 : **Gamme : le stock du bar est lu et s'ajoute à celui de la cave**. Son format (unités, litres, valorisation)
  était reconnu avec des quantités à zéro, et l'un des deux fichiers retirait les produits de l'autre. Fûts comptés d'après
  leurs litres, quantités négatives (cave et bar) comptées à zéro et signalées (Joseph, 30/12/2026). Sans migration.
- Sprint 22 : **budget construit par le franchisé : la confirmation reste affichée**. Elle disparaissait aussitôt, au moment
  d'ouvrir le budget. Sans migration.
- Sprint 22 : **« Gamme et commande » devient « Gamme », en plus visuel**. Anneaux, chiffres clés à icône et barres (place
  et ventes) remplacent les phrases dans Ma gamme, Mon suivi et Ma commande ; les explications passent sous l'icône (i)
  ou dans des parties à ouvrir (Joseph, 29/12/2026). Sans migration.
- Sprint 22 : **Gamme et commande : un fichier par catégorie**. Le stock accepte plusieurs fichiers, comme les ventes : un
  deuxième fichier s'ajoute au lieu d'effacer le premier, un export plus récent ne remplace que sa catégorie. Date de dépôt
  affichée, et alerte quand il manque le stock ou les ventes d'une catégorie (Joseph, 29/12/2026). Sans migration.
- Sprint 22 : **Gamme et commande : la gamme d'abord, la commande à la fin**. L'outil s'ouvre sur Ma gamme : bilan du
  magasin, tableau des univers, puis les actions les plus rentables. Chaque univers a la même page (place par unité de besoin, à
  faire entrer, à remplacer, à sortir, à décider, à garder), un produit dans une seule recommandation. Ma commande passe
  en dernier onglet et reprend les ruptures et les fûts ; l'onglet À faire disparaît (Joseph, 29/12/2026). Sans migration.
- Sprint 22 : **Gamme et commande : réglages centralisés**. L'onglet Réglages de chaque magasin disparaît ; les règles de
  commande et la liste du cœur de gamme sont dans les Réglages de l'app (groupe « Gamme et commande »), tenues par le
  Directeur et communes à tous les magasins. Le bouton « Reprendre une sauvegarde de l'outil HTML » est retiré (Joseph,
  29/12/2026). Migration à passer : **0068_gamme_reglages_reseau.sql** (sans elle, les valeurs de départ s'appliquent et
  ne se changent pas).
- Sprint 22 : **recherche du franchisé**. La barre de recherche arrive dans l'espace franchisé (Ctrl K sur PC, en tête
  sur téléphone) : ses magasins, pages, simulateurs, tâches, comptes rendus de visite et d'échange, simulations
  enregistrées et cibles de prospection, rien d'autre que ce que la base lui renvoie déjà. Sans migration.
- Sprint 22 : **mode sombre revu sur tous les écrans** (110 vues, PC et téléphone, équipe et franchisé). La colonne figée
  des tableaux (Nom de la Prospection…) prend son fond des variables CSS du thème, sans dépendre du JavaScript ; montants
  du Pilotage de nouveau visibles, rythme des Visites, puces des tâches, écarts des simulateurs et barres « Cette année /
  L'an dernier » éclaircis ; tons Agir/Surveiller/Bon/Neutre en variables CSS ; boutons des feuilles (bilan, fiche avant
  visite) aux couleurs du mode clair. Test `tests/mode-sombre.spec.ts` étendu. Sans migration.
- Sprint 22 : **frais de personnel mois par mois**. Nouvelle puce « Frais de personnel » dans les chiffres du magasin :
  CA, frais et heures prévus par le budget face au réel, % FP, frais ÷ marge et CA par heure du mois et cumulés, avec le
  budget pour cible. Le réel (frais chargés et heures) se saisit chaque mois, aussi depuis la clôture du mois. Vue « tous
  les magasins » d'un franchisé qui en a plusieurs, avec les postes communs répartis au prorata du CA ou par clés.
  Arrivée et départ d'un poste de l'équipe au jour près. Migration **0067_frais_personnel_mois à passer**.
- Sprint 22 : **prospection, cibles à lancer plus tard et notes**. Chaque cible peut recevoir un mois de lancement
  (« Commencer à travailler la cible », dans la cible ou son objectif) : une cible à fort potentiel qu'on ne contacte pas
  tout de suite passe sous « Lancement programmé » dans le plan d'action, rangée par mois, et revient dans le plan le
  mois venu (« À lancer ce mois-ci »). Des notes datées et signées gardent la trace de ce qui se fait en dehors des
  actions (appel, rencontre, relance) : depuis la liste des cibles ou le plan, la dernière note visible sous la cible.
  Sans migration.
- Sprint 22 : **le franchisé construit lui-même son budget**. Sans proposition du siège pour l'année de la campagne, son
  onglet Budget propose « Construire mon budget » : le budget part de l'atterrissage de son magasin, calculé comme la
  proposition du siège, arrive au statut proposé ; il l'ajuste, l'envoie au siège, le RR ou le Directeur valident. Il ne
  remplace jamais une proposition du siège. Migration **0066_budget_construit_par_franchise à passer**.
- Sprint 22 : **simulations, bouton « Enregistrer » toujours en vue**. Sur PC, il est dans le bandeau doré du résultat,
  collé en haut de la carte ; sur téléphone, en tête des actions sous le résultat (le bandeau collé en bas reste court) ; une fois cliqué, il devient une pastille verte « Enregistrée »
  jusqu'à la prochaine saisie. Le 2e clic met à jour la même simulation au lieu d'en créer une autre ; « Garder une
  copie » reste en bas de la carte. Sans migration.
- Sprint 22 : **mode sombre de l'appareil corrigé**. Les couleurs calculées par l'app (colonne figée des tableaux, titres,
  filets, graphiques) suivaient toujours le mode clair : sous Chrome en sombre, la première colonne des tableaux sortait
  en blanc, texte illisible. Elles suivent maintenant le réglage de l'appareil. Sans migration.
- Sprint 22 : **plafond du mécénat sur tous les dons des simulations**. 20 000 € de dons par an (ou 0,5 % du CA HT
  du budget si c'est plus), soit au plus 12 000 € de réduction : appliqué au bloc Don du Contrat extérieur (partagé avec
  la remise en don) et au billet en don du Prix du fût d'un gros marché, qui n'avaient pas de plafond. Ce qui dépasse
  s'affiche « sans réduction ». Sans migration.
- Sprint 22 : **prospection, dirigeant et coordonnées des cibles**. Le repérage affiche le dirigeant de chaque société
  (président, gérant ou directeur général, repris de l'Annuaire des entreprises ; jamais le commissaire aux comptes) ; il
  est repris sur la cible retenue, et relu par son SIREN pour une cible retenue avant. La cible a ses champs Dirigeant,
  Téléphone, E-mail (cliquables dans la liste et repris sur le PDF) et Autre contact, avec deux recherches toutes prêtes
  (« Chercher le standard », « Chercher le dirigeant »). Sans migration.
- Sprint 22 : **franchisés rangés par nombre de magasins**. Équipe › Personnes › Franchisés : bascule « Par nom » /
  « Par nombre de magasins » (du plus gros au plus petit), et le nombre de magasins de chacun en tête de sa ligne. Un
  magasin à plusieurs associés compte pour chacun d'eux. Sans migration.
- Sprint 22 : **menu allégé, Déploiements et Évolution du parc rangés en onglets**. La rubrique Réseau garde Magasins,
  Santé du parc, Visites et Carnet. Les Déploiements deviennent le troisième onglet de la Santé du parc, l'Évolution du
  parc un onglet des Magasins ; les adresses et les anciens liens ne changent pas. Sans migration.
- Sprint 22 : **Prospection : l'Annuaire des entreprises ne cale plus, filtre par nombre de salariés**. L'Annuaire
  limite à 7 appels par seconde : les appels partent désormais espacés et un refus « trop de demandes » est rejoué après
  l'attente demandée, au lieu d'afficher « ne répond pas ». Dans la liste du repérage, puces par nombre de salariés du
  site (100 et plus, 50 à 99, 20 à 49, 10 à 19, moins de 10, non publié), comptées. Sans migration.
- Sprint 22 : **Gamme et commande**. L'outil HTML des franchisés devient une partie de l'app (menu Performance ; « Mon
  magasin » pour le franchisé). À partir des exports de caisse (stock, ventes de la cave et du bar) : ce qu'il faut faire
  cette semaine, la commande avec les remplacements vers le cœur de gamme, la gamme par unité de besoin, le plan sur un
  an, la trésorerie et le déstockage. Enregistré tout seul, retrouvé sur tout appareil ; Excel et impression ; reprise
  d'une sauvegarde de l'outil HTML ; magasin d'exemple sans nom, ouvert
  d'office tant que les fichiers ne sont pas déposés. La liste du cœur de gamme se dépose par le Directeur
  (Réglages). Migration à passer : **0065_gamme_commande.sql** (sans elle, la page dit « Bientôt disponible »), avec
  les données du réseau (cœur de gamme, classement, exemple), fournies hors dépôt dans le même fichier SQL.
- Sprint 22 : **Prospection : le Leclerc d'Avranches retrouvé**. Entreprises cherchées par paquets de taille, les plus
  grosses d'abord, pour qu'un gros site local ne passe plus derrière les agences des grands groupes ; l'enseigne d'un site
  vaut pour toute la société (« E.Leclerc (Soc de Distribution de l'Avranchin) ») ; la recherche par nom porte aussi sur
  la raison sociale et les enseignes. Sans migration.
- Sprint 22 : **Compte rendu de visite : le franchisé prévenu**. Dans la carte Notifications (Réglages › Utilisateurs ›
  Process), la case Franchisé de « Compte rendu de visite publié » se coche (cochée par défaut) : le franchisé est prévenu
  dans la cloche des comptes rendus publiés pour ses magasins, qu'il ouvre et télécharge en PDF. Le carnet et les notes
  de l'équipe lui restent cachés. Migration à passer : **0064_notifications_visite_franchise.sql** (sans elle, cocher
  le franchisé sur cette ligne est refusé avec un message ; la cloche le prévient déjà avec le réglage par défaut).
- Sprint 22 : **Notifications des process, tous les rôles**. Chaque ligne de la carte Notifications (Réglages ›
  Utilisateurs › Process) montre tous les rôles, Administrateur compris ; un rôle qui n'a pas accès à l'information
  (le franchisé pour la visite, la nine box, le carnet, le rapport du mois) est grisé, la raison en info-bulle. Libellés
  des deux comptes rendus précisés (visite en magasin / appel ou point, lu aussi par le franchisé). Migration à passer :
  **0063_notifications_administrateur.sql** (sans elle, cocher l'Administrateur est refusé avec un message).
- Sprint 22 : **Réenregistrer une simulation rouverte**. Dans tous les simulateurs, une simulation gardée puis rouverte
  s'enregistre par-dessus elle-même (« Enregistrer » : nom, saisies et résultat), ou se garde en copie (« Garder une
  copie »). Son auteur ou le Directeur seulement ; « modifiée le » dans la liste. Migration à passer :
  **0062_simulations_reenregistrer.sql** (sans elle, seul « Garder » reste, comme avant).
- Sprint 22 : **Fûts en TTC, remise en don, tableaux au-delà de l'équilibre**. Contrat extérieur et Prix du fût d'un
  gros marché : prix saisis en TTC par défaut (bascule HT), marge du fût affichée ; remise par fût en euros TTC ou HT ;
  nouveau geste « Remise en don » (plein prix facturé, remise reversée en don TTC, 60 % de réduction d'impôt dans le
  plafond, comparée à la remise commerciale) ; prix d'achat HT de la bouteille de CO2 au lieu de la marge. Les tableaux
  selon le volume (gain du contrat, masse de marge, offre en lot) vont au-delà de l'équilibre et du prévu. Sans migration.
- Sprint 22 : **Prospection par communes, clubs sportifs, export PDF**. Les communes du rayon se cochent ; celles plus
  proches d'un autre V and B sont décochées d'office et signalées ; le repérage ne cherche que dans les communes cochées
  (par code de commune). Nouveau type « Club sportif, salle de sport » (salles de remise en forme, padel, five, escalade)
  avec idées de partenariat à la création d'une action et champ « Adhérents ou abonnés ». « Exporter en PDF » : matrice,
  plan d'action et communes en A4 paysage ; « Fiche vierge » à remplir en visite. Sans migration.
- Sprint 22 : **rouvrir et supprimer un événement**. Un clic sur un événement l'ouvre avec le détail de sa simulation
  (résumé, chiffres clés, « Voir dans le simulateur ») puis le réalisé ; « Supprimer » avec confirmation (auteur ou
  Directeur). Onglets renommés : « Événements » devient « Marché extérieur », « Marché extérieur » devient
  « Prospection » (fiche et menu). Sans migration.
- Sprint 22 : **toutes les notifications dans les process**. Réglages › Utilisateurs › Process gagne une carte
  « Notifications » : une ligne par événement de la cloche, avec les rôles prévenus (tâche en retard, comptes rendus de
  visite et d'échange, visite en retard, nine box mise à jour, alerte du budget, alerte du carnet, commentaire sur un
  budget, rapport du mois, clôture du mois ; tâche confiée et mentions restent à la personne concernée). Réglages par
  défaut identiques à la cloche d'avant ; nouveaux : visite en retard (RR, Coach), nine box (Directeur, RR), tâche en
  retard et alerte du budget (personne). **Migration à passer : `0061_process_notifications.sql`.**
- Sprint 22 : **plus d'onglet Simulateurs dans la fiche magasin** (doublon de la page Simulateurs du menu). Les liens
  vers un simulateur (alertes, marché extérieur, équipements, recherche, anciennes adresses) ouvrent la page Simulateurs
  sur le magasin ; le franchisé a sa propre page Simulateurs (choix du magasin s'il en a plusieurs). Dans l'onglet
  Événements, « Simuler un événement » ouvre le simulateur sans quitter la fiche, avec « Retour aux événements ».
  Sans migration.
- Sprint 22 : **Administrateur et process** (Joseph, « au plus simple »). Le Directeur désigne un Administrateur parmi
  les RR, Coachs et comptes Direction : il gère les utilisateurs (comptes, rôles, fins d'accès, franchisés, droits,
  process, journal) sans nommer de Directeur ni toucher aux comptes des Directeurs et des autres Administrateurs ; il
  lit le réseau selon son rôle, rien de plus. Nouvel onglet « Process » de Réglages › Utilisateurs : qui fait, qui
  valide, qui est prévenu, pour le budget (le Coach qui valide quitte l'onglet Droits), les ouvertures et reprises (qui
  est prévenu d'une étape en retard) et les déploiements (porteur par défaut Coach ou RR, qui est prévenu d'un retard en
  plus du porteur). Chaque réglage est noté dans le journal des accès. Les Coachs et RR de l'équipe sans compte
  apparaissent sous « Équipe sans accès », avec « Ouvrir l'accès » sur leur ligne. **Migration à passer :
  `0060_administrateur_process.sql`**, puis **redéployer la fonction Supabase `comptes`**.
- Sprint 22 : **événements de la fiche et charges du réalisé**. Nouvel onglet « Événements » de la fiche magasin (équipe
  et franchisé) : les simulations d'événement gardées (soirée, contrat extérieur, prix du fût, dimanche ou férié) par
  édition, résultat prévu, réalisé, écart et édition précédente ; les simulations gardées y renvoient. Bilan : charges
  ligne à ligne relevées à « Garder » (sécurité, location, heures de l'équipe, tireuse, livraisons…), réalisé saisi sur
  les mêmes lignes (heures de l'équipe en heures), ligne « Redevance et publicité », écart par charge, comparaison à
  l'an passé par charge, plus gros dépassement dans la ligne courte. Sans migration.
- Sprint 22 : **déploiements en volets** (Ancrage local). Un chantier range ses étapes par volet : une seule ligne,
  une adhésion, un porteur et une tâche par magasin ; avancement par volet (mini-barres cliquables) et filtre par volet
  dans Magasins et Planning ; un volet peut être « non concerné » dans un magasin (ses étapes ne comptent plus). Bouton
  « Regrouper » (Directeur) : plusieurs chantiers deviennent les volets d'un seul (dates, porteurs et adhésions repris,
  adhésion la plus récente gardée, commentaires mis bout à bout), avec « Annuler ». Garde-fou : un nouveau chantier au
  nom proche d'un chantier existant propose d'y ajouter un volet. Sans migration.
- Sprint 22 : **utilisateurs et droits gérés dans l'app** (Directeur). Réglages › Utilisateurs : collaborateurs et
  franchisés séparés ; création de tout compte depuis l'app (Coach, RR, Directeur, Direction, contrôle de gestion), rôle
  changé sans recréer le compte, second Directeur (jamais zéro Directeur permanent), mot de passe provisoire pour tout
  compte, couper et rouvrir avec le rôle d'avant, date de fin d'accès, actions en masse, tableau « qui voit, qui modifie
  quoi » avec deux interrupteurs (le Coach valide les budgets de ses magasins ; le contrôle de gestion modifie les
  paramètres), journal des accès. **Migration à passer : `0059_utilisateurs_droits.sql`**, puis **redéployer la fonction
  Supabase `comptes`**.
- Sprint 22 : **repères de la concurrence dans les Paramètres**. L'onglet « Repères » de la page Concurrence disparaît ;
  Paramètres › Réglages › Concurrence règle séparément le CA moyen par salarié, les enseignes (CA moyen « à renseigner »
  signalé) et le panier de référence, rangé par univers (Cave, Bar, Extérieur avec le fût de 30 l) avec un prix conseillé
  V and B prérempli dans les relevés. Onglet Prix : panier suivi produit par produit ; onglet Enseignes : CA moyen en
  colonne. Sans migration.
- Sprint 22 : **relevés de prix chez les concurrents** (équipe seule). Onglet Concurrence de la fiche : relevé par
  concurrent (produit du panier ou libre, prix TTC chez lui et chez V and B, date, promotion), écart en %, indice prix du
  concurrent (qui donne la note « prix » de la menace), synthèse produit × concurrent avec le moins cher en évidence,
  relevés de plus de 6 mois grisés « à refaire ». Page Concurrence, vue « Prix » : écart moyen par enseigne et produits
  du panier où V and B est le plus souvent plus cher. Panier de référence réglé par le Directeur (Repères). Fiche avant
  visite : relevés à faire, avec la tâche à créer. Sans migration.
- Sprint 22 : **recherche dans les actualités** de l'Accueil (équipe et franchisé). Champ en tête du fil sur PC, picto
  loupe sur téléphone ; mots-clés sans accents, sur tout l'historique (communications, campagnes, bonnes pratiques,
  comptes rendus), combinés au filtre par type ; nombre de publications trouvées et « Effacer la recherche ». Sans migration.
- Sprint 22 : **étapes d'ouverture dans les tâches**. L'implantation des produits devient une étape des parcours
  d'ouverture et de reprise (réglable, jamais retirée ; champ retiré de la fiche du magasin, ancienne date reprise).
  Chaque étape non faite, en retard ou prévue dans les 30 jours, est une tâche du magasin pour son responsable, avec la
  puce « Étape d'ouverture » ou « Étape de reprise » ; « Fait » date l'étape. Filtre « Ouvertures et reprises » dans la
  page Tâches. Le franchisé voit et coche les étapes d'ouverture qui lui reviennent. Migration à passer :
  `0058_etapes_ouverture_taches.sql` (sans elle, le franchisé ne voit pas ses étapes ; l'équipe n'est pas touchée).
- Sprint 22 : **étapes d'ouverture et de reprise**. Rétroplanning : les étapes se règlent dans Paramètres (« Étapes
  d'ouverture et de reprise » : libellé, jours avant la date visée, responsable par défaut) et chaque magasin reçoit des
  dates prévues calculées, ajustables. Par étape : qui la porte et un commentaire. Le Coach du magasin saisit aussi les
  étapes. Reprise par un autre franchisé : lancée par le Directeur (date, repreneur), suivie sur la fiche du magasin
  jusqu'à 30 jours après la reprise. Évolution du parc : onglet « Ouvertures et reprises » (tableau de tous les projets,
  une colonne par étape), panneau de saisie au clic, reprises dans « À venir ». Une étape en retard arrive dans la cloche
  du RR et du Directeur. Sans migration.
- Sprint 22 : tableaux, l'entonnoir de filtre a une seule place : toujours juste après le libellé de la colonne, à sa
  droite, quel que soit l'alignement (fini l'entonnoir collé au bord de la colonne voisine). Sans migration.
- Sprint 22 : tableaux, l'entonnoir des colonnes alignées à droite (chiffres) n'est plus rogné : au survol, le titre passe
  au-dessus de la colonne voisine, et la dernière colonne garde la place de l'entonnoir. Sans migration.
- Sprint 22 : Évolution du parc simplifiée : trois chiffres en tête (ouverts aujourd'hui, solde de l'année, dans
  12 mois), un seul graphe ouvertures/sorties (plus de courbe), réalisé et prévu séparés, parc au 31/12 calculé depuis
  les magasins ouverts aujourd'hui, « À venir » rangé par type, 5 dernières années puis tout l'historique, explication
  derrière le (i). Sans migration.
- Sprint 22 : Pilotage, le tableau du rapport prend le rendu des autres listes (composant commun : titres triables,
  entonnoir de filtre par colonne, nom du magasin en gras, colonnes de texte à gauche, total caché sous filtre). Sans migration.
- Sprint 21 : menu qui dit ce qui attend (Visites : magasins pas vus à temps ; Carnet : notes à clore, selon le
  périmètre choisi) ; recherche Ctrl K qui comprend le geste et le magasin tapés ensemble (« visite agde »,
  « carnet sete », « budget sete »). Sans migration.
- Sprint 21 : menu PC plus lisible (compteurs en bout de ligne, rubriques Siège et Réglages repliées, ouvertes d'un
  clic ou d'elles-mêmes quand on y est) ; tableau des magasins sans colonne coupée (Extérieur affichée seulement si un
  magasin a un CA extérieur). Sans migration.
- Sprint 21 : **suivi des déploiements** (concept 2.0, corners, équipements). Entrée « Déploiements » du menu (rubrique
  Réseau), sortie des Campagnes : une carte par chantier (avancement, retards, date visée), fiche du chantier avec ses
  magasins concernés, étapes datées (prévue, faite) et porteur par magasin, saisie en masse d'une date, planning sur PC,
  impact sur le CA avant et après la mise en place face aux magasins témoins. La prochaine étape devient une tâche du
  magasin (« Fait » la date), un retard arrive dans la cloche de son porteur. Un chantier partagé se lit dans l'espace du
  franchisé. **Migration à passer : 0057** (sans elle, le franchisé ne voit pas les chantiers ; le reste marche).
- Sprint 22 : concurrence, liste des enseignes complétée (Chope et Compagnie, Orge & Houblon, Beer's Corner,
  Beer O'Clock, Beers & Co, Inter Caves, Nysa, Le Repaire de Bacchus…, « La Vignerie » devient La Vignery) avec un CA
  moyen d'une boutique et sa source (annoncé par l'enseigne ou estimé). Les repères déjà saisis par le Directeur ne sont
  pas écrasés ; une enseigne retirée ne revient pas. Sans migration.
- Sprint 22 : **analyse de la concurrence**. Le bloc « Concurrents à 2 km » (carte OpenStreetMap, sans réponse le plus
  souvent) quitte la fiche magasin et la préparation de visite. Nouvel onglet « Concurrence » de la fiche : repérage dans
  l'Annuaire des entreprises (rayon 2, 5 ou 10 km) en quatre familles (grande distribution, caves indépendantes, caves en
  réseau reconnues par leur enseigne, bars), distance, CA toujours marqué selon son origine (saisi, moyenne d'une boutique
  de l'enseigne, publié pour une entreprise à un seul établissement, estimé par l'effectif du site), menace notée sur cinq
  critères et la proximité, bar « complémentaire », riposte en tâche du magasin. Page « Concurrence » (rubrique
  Performance) : magasins exposés, enseignes les plus présentes, repères réglés par le Directeur (CA par salarié, CA moyen
  d'une boutique par enseigne). Marché extérieur : le CA de l'Annuaire est signalé comme celui de toute l'entreprise
  quand elle a plusieurs sites et ne sert plus au tri ni au conseil ; salariés et CA du site, licenciés et événements par
  an se saisissent. Sans migration.
- Sprint 22 : **adhésion des magasins aux déploiements**. Dans la fiche d'un chantier, chaque magasin a son adhésion
  (Partant, En attente, Réticent), la raison de l'attente, une date cible propre et un commentaire, saisis dans son
  panneau, lus dans le tableau (ou la ligne sur téléphone) et filtrés par des puces. La date cible du magasin compte
  pour le retard et la tâche. Jamais lu par le franchisé. Sans migration.
- Sprint 22 : **concurrence, repérage plus fiable** (Cervoiserie de Castres absente). Recherche dans le cercle du rayon
  autour du magasin et non plus par codes postaux (une ville dense dépassait les pages lues), appels à l'Annuaire
  étalés avec un second essai (une page refusée faisait disparaître ses concurrents sans bruit), chaque enseigne du
  réseau cherchée aussi par son nom quel que soit son code d'activité, et une enseigne reconnue reste « cave en réseau »
  même déclarée en bar. Limite : une boutique dont l'enseigne n'est pas déclarée à l'INSEE sort sous le nom de sa
  société, à renommer et ranger à la main. Sans migration.
- Sprint 22 : **déploiements, filtres dans les colonnes**. Dans la fiche d'un chantier, sur PC, les deux rangées de puces
  (état, adhésion) laissent la place au tri et à l'entonnoir de chaque colonne, comme les autres tableaux : porteur,
  étape, prévue le et date cible (par mois), adhésion, statut, avec le nombre de magasins par valeur. Puces gardées sur
  téléphone (pas de tableau). Sans migration.

---

## Sprint 20 — Carnet, accès Direction, dépôt unique, bilan des événements (25-29/11/2026)

Objectif : centrer le quotidien de l'équipe sur les visites, les tâches et le carnet ; ouvrir une lecture à la
direction générale ; réunir tout le projet dans un seul dépôt.

- **Carnet du magasin** : notes de l'équipe (ton Alerte, À surveiller, Positif, Info ; thèmes ; collègues prévenus ;
  réponses ; clôture), jamais lues par le franchisé. Écriture en style messagerie (texte, micro, envoyer ; « @ » pour un
  collègue). Notes ajoutées depuis une visite, prévue ou non, et liées à elle (#264, #269, #271).
- **Page Carnet du réseau** : toutes les notes du périmètre, ce qui reste à traiter en tête, « Je m'en occupe » (#268).
- **Compte rendu d'échange** (appel ou point) : texte libre, sans titre ni signature, jamais envoyé par courriel, lu par
  le franchisé dans son espace (#269).
- **Commentaires du budget** dans la marge, à côté de leur ligne sur PC ; toujours partagés avec le franchisé ; mentions
  dans la cloche (#264, #268, P#59).
- **Accès Direction** : lecture de tout le réseau, écriture dans le carnet seulement, ouvert par le Directeur (#264, P#59).
- **Mon point du jour** recentré sur l'action terrain : ma journée, comptes rendus, tâches, carnet, magasins à visiter ;
  plus de chiffre d'affaires ni de budget sur l'Accueil (#270).
- Barre du bas de l'équipe sur téléphone : Accueil, Magasins, Visites, Carnet, Tâches ; l'Agenda passe dans le menu du
  compte. La messagerie quitte les menus (WhatsApp reste l'outil d'échange) (#264, #271).
- Fiche Coach et RR plus visuelle ; fiche personnelle derrière le picto (i) ; équipements compacts sur téléphone
  (#263, #265, #267).
- **Dépôt unique** : le pilotage et le réseau vivent dans `vandb-reseau`, l'ancien dépôt n'est plus qu'une page de
  renvoi ; documentation pour un développeur (#266, P#60, P#61).
- **Bilan des événements** : une soirée, un contrat extérieur, un gros marché, un dimanche ou un férié gardé en
  simulation reçoit son réalisé, comparé au prévu et à l'édition de l'an passé (#272).

Base : 0053, 0054, pilotage 0037, pilotage 0038 ; **à passer : 0055** (comptes rendus d'échange visibles du franchisé)
**et 0056** (bilan des événements).

## Sprint 19 — Simulateurs des gros marchés, écrans visuels, rapidité (19-24/11/2026)

Objectif : chiffrer les gros contrats de l'Extérieur et rendre les écrans de pilotage lisibles d'un coup d'œil.

- Contrat extérieur : gaz, consignes et gratuité de fût (#241). Équipements : plusieurs achats d'un même équipement (#242).
- Simulateur **Prix du fût d'un gros marché** : durée du contrat, reversement, kilomètres, équipe, coûts annexes par an ou
  une fois (#243, #245, #246, P#58). Acheter en volume : remise rendue au client, stock restant (#244).
- Simulateur **Mix produit** : ajuster la gamme pour gagner des points de marge (#247).
- Tableaux et tableau de bord façon SaaS ; mise en page rééquilibrée de la fiche magasin et de Face au budget
  (#248, #251).
- Écrans visuels : vue d'ensemble des Chiffres, rythme de visite par Coach, Pilotage, Face au budget, Chiffres des
  magasins, Tâches, Historique des visites, Santé du parc (cartes chiffrées, couleurs, courbes, médiane du réseau pour
  l'équipe) (#254 à #256, #258 à #260).
- Campagne des budgets plus lisible : avancement en cartes qui filtrent la liste (#252).
- Rapidité : lectures en parallèle, données gardées en mémoire, calculs faits une fois ; ouverture de l'app et des
  budgets environ deux fois plus rapide (#249, #253, #261). Accueil sans saut au chargement (#257).
- Historique de la fiche magasin : PDF cliquable, visite modifiable depuis sa ligne (#250). Point mort des simulateurs
  marqué à 0 € (#262).

Base : pilotage 0036.

## Sprint 18 — Marché extérieur, Accueil, onglet Pilotage, tâches (16-18/11/2026)

Objectif : outiller la conquête de l'Extérieur, donner à chacun ses rapports et réunir toutes les tâches en une liste.

- **Marché extérieur** : entrée du menu et onglet de la fiche magasin ; repérage des grands sites autour du magasin, trié
  et filtré ; diagnostic en liste ; plan d'action en 6 étapes ; chaque action devient une tâche du magasin ; cible
  « sous contrat » (#204, #207, #208, #210, #213, #219).
- Simulateurs : contrat extérieur (livraison, prix par fût, reçu Cerfa, remise en prix facturé), remises entreprise au
  bar, offre 5 + 1 simplifiée, Me rémunérer, Mon loyer, Former un collaborateur (#209, #211, #212, #215, #231, #234,
  #235, P#56, P#57).
- **Accueil** façon réseau social : fil d'actualité, « Le point », À traiter ; version téléphone « le fil seul » avec Mon
  point du jour en picto (#214, #217, #218, #220 à #222).
- **Onglet Pilotage** : rapports modèles du siège et constructeur libre (graphes, tableaux croisés), favoris, public des
  rapports, type de graphe et périmètre au choix (#223, #227, #228, #232).
- Fiche magasin cohérente : un seul bloc « À faire », onglet Tâches avec filtre En cours, Historique, bouton Fait, avis
  Google et itinéraire, onglet Équipements prérempli (#216, #224, #225, #230, #236, #238).
- Audits paramétrables par le Directeur (#226). Menu en rubriques Réseau et Performance (#229).
- **Tâches des campagnes** : chaque point d'une campagne devient une tâche du magasin (#237).
- Revue de tous les écrans en un lot (propositions 293 à 360) (#233).
- Équipe : départ d'un collaborateur et remplacement ; ajout d'un Coach réparé (#239, #240).
- Publication en ligne en 5 minutes après une fusion (#206).

Base : 0048, 0049, 0050, 0051, 0052, pilotage 0034, pilotage 0035.

## Sprint 17 — Simulateurs du franchisé et fiche magasin (13-16/11/2026)

Objectif : donner au franchisé et au Coach des simulateurs simples pour décider, et une fiche magasin qui se lit vite.

- **Simulateurs** (onglet Simuler de la fiche magasin) : meilleur levier, embaucher, promo et remises, coup dur de
  trésorerie, vente additionnelle, soirée animée, acheter en volume, investir, contrat extérieur, parc de tireuses, prix
  du fût, dimanche et férié, remises entreprise par paliers, rentabilité de l'Extérieur. Même structure pour tous :
  étapes en blocs, sous-totaux, compte du résultat, exemple chiffré, bouton Effacer ; HT pour les entreprises, TTC pour
  les particuliers (#171, #174 à #177, #182, #186, #187, #190, #193 à #196, #199 à #203, #205).
- **Simulations gardées** par magasin (P#53 à P#55).
- **Boîte à outils du coach** : diagnostic de marge, redressement, dons, prospection (#172).
- Fiche magasin repensée : vue d'ensemble plus parlante, objectifs de l'année (chiffrés ou qualitatifs) et plan
  d'action en un bloc, bonnes pratiques dans l'Activité, équipements du magasin (#173, #178, #180, #185, #188, #197).
- Pilotage du franchisé : meilleur levier, priorité mesurée en caisse, journal des opérations commerciales (#181).
- Accueil seul fil d'actualité, page Animation (Actualités et Campagnes) ; accueil du franchisé sur téléphone « un
  chiffre, une action », clôture express du mois (#184, #189, #191, #198).
- Concurrents à 2 km : liste partagée par l'équipe en secours (#183). Polices de la charte prêtes dès l'ouverture (#179).
- Tests remis d'aplomb pour la publication (#192).

Base : 0046, 0047, pilotage 0031, pilotage 0032, pilotage 0033.

## Sprint 16 — Refonte façon SaaS (09-13/11/2026)

Objectif : une app sobre et cohérente, pensée d'abord pour le PC.

- Coquille : plus de barre du haut sur PC, menu latéral en rubriques, jamais plus de deux niveaux de navigation ;
  créations et modifications dans un panneau à droite (#157).
- Vague 2 : actions en masse par cases à cocher, « Annuler » après une action, chargements en silhouettes,
  notifications dans la cloche (#158).
- Vagues 3 à 6 : périmètre choisi une fois, animation du réseau, actualités au cœur des accueils, budget et suivi
  (#159 à #161, #163).
- Vague 7 : un seul bouton « Visite », ordre du jour, tâches nées de la visite (#167).
- Vague 8 : cohérence globale (échelle de texte unique, champ de date unique, espace franchisé, actualités en tête)
  (#169, #170).
- Tableaux harmonisés : première colonne figée, tri et filtre par colonne (#164, #168). Budget prévisionnel en pleine
  largeur (#166).
- Carte des commerces : miroirs OpenStreetMap et liste de secours (#165). Lancement manuel de la publication limité à
  quelques tests (#162).

Base : 0042, 0043, 0044, 0045.

## Sprint 15 — Fusion : le pilotage financier entre dans l'app (04-09/11/2026)

Objectif : une seule app pour le réseau et les budgets, avec la caisse comme seule source du chiffre d'affaires.

- Menu « Budgets », onglet « Budget » de la fiche magasin (équipe et franchisé), espace du contrôle de gestion (#150).
- **CA lu de la caisse** partout (repères, challenges, espace franchisé) ; notifications du budget ; groupe budgétaire
  dans la fiche magasin ; **une seule liste de tâches** : le plan d'action du budget crée des tâches du réseau (#151).
- Anciens chiffres saisis à la main archivés puis fermés : la caisse seule fait foi (#152, #153).
- Budgets dans la sauvegarde ; « Voir comme » appliqué au budget, en lecture seule (#152).
- L'ancienne adresse du pilotage renvoie vers l'app (P#51).
- Budget : stock cible de l'Extérieur et provision des congés payés ; budget sur PC avec suivi en puces et
  commentaires en volet (#154, #155, P#52).
- Tests d'écran de l'ancien pilotage repris dans l'app (#156).

Base : 0039 (puis redéployer la fonction `notifier`), 0040, 0041, pilotage 0030.

## Sprint 14 — Pilotage financier : passage d'année, préparation de la fusion (03-04/11/2026)

Objectif : faire vivre les budgets d'une année sur l'autre et préparer l'arrivée dans l'app réseau.

- Années du pilotage pilotées par le Directeur : ouverture de la campagne, démarrage du suivi, clôture (P#48).
- Préparation de la fusion : magasins renommés comme dans l'app réseau, CA de la caisse comparé à celui de l'app
  réseau (P#49).
- Contrôle de gestion : lecture des chiffres de tous les magasins (P#50).

Base : pilotage 0027, pilotage 0028, pilotage 0029.

## Sprint 13 — Pilotage financier : budget simplifié et paramétrage (02-03/11/2026)

Objectif : un budget qui se construit en trois étapes et un réseau paramétrable sans développeur.

- Ratio **% FP** (frais de personnel ÷ CA HT) (P#24). Équipe et frais en étapes, hausses de salaire datées, frais 2027
  ligne par ligne (P#25).
- Trésorerie : marchandises livrées et facturées un mois avant la vente ; plan de trésorerie de l'année (P#26, P#27, P#29).
- Hypothèses du budget en cartes, panneau Impact en direct, budget en 3 étapes, budget sur une page (P#29, P#33, P#35,
  P#39, P#43, P#47).
- Budgets validés à l'abri des changements de paramètres ; paramètres du réseau en onglets, journal des changements,
  rôle contrôle de gestion ; grille des frais et règles de calcul modifiables (P#30, P#31, P#34).
- Envoi du budget au siège ; suivi de la campagne selon le rôle (P#33, P#38).
- Stock de fin de mois face à sa cible (Cave 2,5 mois, Bar 1 mois) ; réel complété mois par mois (P#36, P#37).
- Investissements et financements, événements et temps forts, commentaires sur un point du budget ; prêts du magasin
  datés (P#43, P#46).
- Navigation : fiche du magasin en trois onglets (Données, Budget, Suivi), menu par thèmes, écrans allégés (P#28, P#32,
  P#40 à P#42, P#44, P#45).

Base : pilotage 0019 à pilotage 0026.

## Sprint 12 — Pilotage financier : économie du franchisé, hypothèses par univers (28-29/10/2026)

Objectif : un budget qui parle le langage du franchisé, univers par univers.

- Cave et Bar séparés (tickets, panier, mix) comme leviers du budget ; frais de l'onglet FFBUD de l'Excel (P#12).
- Projection du CA : rythme de sortie, ancienneté du magasin, temps forts, clients gagnés (P#13).
- Prise en main : recherche de magasin, aide par le picto (i), « d'où vient ce chiffre » (P#14, P#21).
- Équipe et réel expliqués, quadrimestres comparés, versions du budget ; fiche en trois espaces (P#15, P#16).
- Terrain et commerce : fiche de visite, alertes tickets et panier, leviers (P#17).
- Économie du franchisé, familles face au réseau, objectifs du mois, extras dans l'équipe (P#18, P#19).
- Hypothèses du budget par univers ; modèles d'import ; frais depuis le FEC, résultat mensuel, BFR, **validation par le
  RR** ; équipe et frais dans l'année en cours (P#20 à P#23).

Base : pilotage 0013 à pilotage 0018.

## Sprint 11 — Pilotage financier : trésorerie, quadrimestres, alertes (28/10/2026)

Objectif : passer du budget au suivi du réel, avec la trésorerie et les alertes.

- Export Excel, impression, filtre par Responsable Régional ; trésorerie du budget avec TVA et consignes (P#9).
- **Quadrimestres** : le franchisé saisit ses agrégats comptables tous les 4 mois, l'EBE est calculé ; alertes ;
  « Et si » ; comparaison aux médianes du réseau (équipe seulement) ; atterrissage sans réel de l'an dernier ;
  trésorerie glissante ; espace franchisé (P#10).
- Import du FEC ; échanges sur le budget ; plan d'action relié aux alertes (P#11).

Base : pilotage 0007 à pilotage 0012.

## Sprint 10 — Pilotage financier : socle du budget (26-28/10/2026)

Objectif : reproduire dans une app l'Excel prévisionnel des magasins, avec le même circuit pour tout le réseau.

- Socle : schéma `pilotage` dans la même base que l'app réseau, connexion partagée, publication sur GitHub Pages.
- Construire le budget : hypothèses par niveaux (réseau, groupe, magasin), circuit « le siège propose, on se met
  d'accord » (P#1).
- Réel de l'année : import mensuel de la caisse (format DSI), saisie d'un mois (P#2).
- Équipe et masse salariale : postes anonymes, taux de charges par catégorie, réduction générale calculée (P#3).
- Frais ligne par ligne, atterrissage de l'année, budget proposé depuis le réel (P#4).
- Ergonomie et refonte visuelle (esprit Pennylane, couleurs V and B) (P#5, P#6).
- Réel face au budget, vue réseau ; budgets 2027 complets (P#7, P#8).

Base : pilotage 0001 à pilotage 0006.

## Sprint 9 — Agenda, ouvertures, exploitation et contrats (24-27/10/2026)

Objectif : suivre la vie du parc (ouvertures, contrats, exploitation) et brancher l'agenda de l'équipe.

- Agenda ouvert sur aujourd'hui ; **Mon agenda dans Google Agenda** par lien secret ; ouvertures suivies par étapes ;
  effet d'une thématique sur le chiffre (déployés contre non déployés) ; partage de photos depuis Android (#137).
- Tout exporter et réimporter par Excel (code magasin à 3 chiffres), étapes d'ouverture comprises (#136, #138).
- Compte rendu cherchable, « La dernière fois », bilan de l'année, historique des modifications (#139).
- Fiche magasin : exploitation (typologie, zone, licence, implantation, horaires, Instagram), fin de contrat,
  implantation des produits à la pré-ouverture (#140 à #142).
- **Mandats** calculés par associé, bloc Contrats à l'accueil (#145, #146, #149).
- Évolution du parc avec le parc en fin d'année (#143). Gestion directe par le RR reconnue (#147).
- Tâches en puces, concurrents à 2 km, mot du franchisé avant la visite (#148). Nine box lisible sur téléphone (#135).

Base : 0034, 0035, 0036, 0037, 0038.

## Sprint 8 — Animation du réseau et charte V and B (23-24/10/2026)

Objectif : animer le réseau depuis l'app et lui donner le look officiel V and B.

- Notifications, engagement du franchisé, réunions et formations, sondages de 1 à 5 questions, bonnes pratiques
  proposées par les franchisés, challenge du mois (#123, #125, #128).
- Résumé automatique du compte rendu dans le fil (#124). Comptes des franchisés créés et supprimés depuis l'app (#126).
- Espace franchisé aligné sur celui de l'équipe (#127).
- **Charte graphique officielle** : palette, polices, blasons de ville, carte, titres en cartouche (#129 à #132).
- Retouches du quotidien ; fluidité sur téléphone, situations des magasins (fermeture provisoire, passage intégré ou
  franchisé, sortie), « Je suis au magasin » (#133, #134).

Base : 0024 à 0033 (puis redéployer la fonction `notifier`).

## Sprint 7 — Échanges, leviers du CA, Infos réseau (22-23/10/2026)

Objectif : rendre l'app utile au Coach entre deux visites et faire parler les chiffres.

- Tâches à plusieurs porteurs, franchisé compris ; tâches de l'équipe cachées au franchisé (#98, #99).
- **Leviers du CA** : panier et flux de la cave et du bar face au réseau ; s'inspirer d'un magasin qui réussit (#101, #119).
- Magasins sur PC avec CA, case nine box, dernière visite, tâches ; favoris et vues qui suivent le compte (#103, #104).
- **Revue mensuelle du Responsable Régional** (#105). Menu réorganisé (#106).
- **Infos réseau** : communications et bonnes pratiques réunies, « Vu par » les franchisés (#112, #115, #116, #122).
- Fil d'actualité : comptes rendus à aimer et commenter (#109, #117).
- Fiche magasin : onglets Journal et Bonnes pratiques (#113, #118, #120). Ouverture plus rapide, écrans chargés à la
  demande (#121).
- Retouches : onglets à la largeur du téléphone, menu Créer, échanges sur téléphone (#95 à #97, #100, #102, #107, #108,
  #110, #111, #114).

Base : 0018 à 0023.

## Sprint 6 — Base sécurisée et priorités du terrain (21/10/2026)

Objectif : remettre la base en ordre et traiter les priorités remontées par le terrain.

- **Base de données** : migrations numérotées, rejouées et contrôlées à chaque demande de fusion, schéma documenté,
  aucune règle « tout compte connecté » (#71).
- Rythme de visite indicatif selon l'ancienneté de la dernière visite (#72). Couleurs plus calmes (#73).
- Tâches rangées par échéance, notifications par période ; « Actions » devient « Tâches » (#74, #88).
- Priorités du terrain en trois lots : À traiter par gravité, écrans compacts, communication à la une (#75 à #77).
- Tableaux : tri et filtre par colonne, en-têtes collés, « Voir plus » (#78 à #80, #82, #87).
- Magasins favoris et récents ; vues enregistrées et filtre Alerte ; export de la liste affichée (#81, #93, #94).
- Fiches des personnes réservées (#83). Recherche globale (#85). En-têtes des fiches plus bas (#84).
- **Notifications sur le téléphone** (#89). Agenda interactif (#90).
- Visite prévue et visite faite, brouillon du compte rendu (#91). Fiche magasin en six onglets (#92).

Base : 0012 à 0017 (puis déployer la fonction `notifier`).

## Sprint 5 — Messagerie, tâches et fil d'activité (19-20/10/2026)

Objectif : faire de l'app l'outil de travail quotidien de l'équipe et du franchisé.

- Messagerie par magasin et par personne, notifications (#44, #49 à #51). Depuis le sprint 20, la messagerie n'est plus
  dans les menus : les échanges passent par WhatsApp et le carnet.
- Tâches partagées entre l'équipe et le franchisé, porteur choisi, pièces jointes (#52 à #55).
- Accueil « À traiter » et fil d'activité, barre du bas avec Créer (#57). Visites : Rythme et Historique fluides (#56).
- Communications du réseau aux franchisés, bonnes pratiques avec J'aime et commentaires (#58, #63, #64).
- Portefeuille Coach et RR, **Ma semaine**, espace franchisé au nouveau design (#59).
- Préparer et planifier une visite en une fenêtre, lien Google Agenda prérempli (#65).
- Charge des Coachs avec trajets par la route ; compte rendu envoyé au franchisé en un geste (#69).
- Finitions : textes à 12 px au moins, onglets collants, pictos Appeler et Visite, barre du bas sur téléphone, recherche
  globale (#60 à #62, #66 à #68, #70).

Base : 0006 à 0011.

## Sprint 4 — Cloisonnement des accès (19-20/10/2026)

Objectif : que chacun ne voie que ce qui le concerne, garanti par la base et pas seulement par l'écran.

- **Espace franchisé** : le franchisé ne lit aucune table, tout passe par `espace_franchise()` (#42).
- **Coach et RR** limités à leurs magasins, sans Paramètres (#45).
- Accès de l'équipe ouverts depuis la fiche du Coach ou du RR ; référentiels écrits par le Directeur seul ; fiche avant
  visite ; « Voir comme » (#47).
- Campagnes régionales tenues par les RR (#48). Équipe en tête des Paramètres (#41).
- Actions hors visite, ligne des titres fixe ; audits dans l'onglet Visites (#43, #46).

Base : 0004, 0005.

## Sprint 3 — Audits, référentiels, nine box, fiche magasin (15-19/10/2026)

Objectif : outiller la visite et fiabiliser les référentiels.

- Grilles d'audit hygiène et excellence opérationnelle, photos sur les visites et bonnes pratiques (#34, #35).
- Import et export Excel de chaque référentiel, sauvegarde complète, campagnes (#36, #37).
- Une date par déploiement (#38). **Nine box** paramétrable : franchisé noté sur 5 critères pondérés (#39).
- Fiche magasin en onglets : actions suivies, associés et mandats, accueil par rôle (#40).

Base : 0003.

## Sprint 2 — Suivi des magasins et pilotage au chiffre (14-15/10/2026)

Objectif : suivre chaque magasin dans le temps et repérer ceux qui décrochent.

- Rythme de visite selon la nine box, historique de la santé, journal ; année civile (#7, #8, #10).
- Zones réparties par temps de trajet, tournées sur les vrais trajets routiers (#9, #11).
- Chiffres mensuels : panier moyen et flux cave et bar, marge, CA cumulé, alerte de décrochage (#12, #17, #27, #33).
- Affectations au mois, visites à plusieurs participants (#14, #18).
- Import du classeur de suivi des Coachs et des notes d'audit (#19, #20). Nine box datée et corrigeable (#16, #21, #22).
- Carte : magasins à leur vraie position, Coachs et RR à leur commune (#23, #25, #28, #30). Carte Google dans la fiche (#29).
- Barres d'outils et onglets cohérents ; écrans ouverts en haut de page ; plus de page blanche après une mise en ligne
  (#15, #24, #26, #31, #32).

Base : aucune.

## Sprint 1 — Fondations (14/10/2026)

Objectif : poser l'app et reprendre les données de l'ancienne app.

- Socle : React et MUI aux couleurs V and B, navigation PC et téléphone, connexion, tests Playwright, publication sur
  GitHub Pages ; magasins et carte, équipe et charge, visites et agenda, santé du parc (avant le transfert du dépôt,
  sans demande de fusion).
- Zones Coach et RR sur la carte, plan d'affectation à date (#1).
- Fiches personnelles ; « Franchisé » remplace « Responsable magasin » (#2). Équipe en onglets (#3).
- Charge des Coachs (#4). Compte rendu de visite en 6 parties dictées, plan d'action repris (#5, #6).

Base : 0001, 0002.
