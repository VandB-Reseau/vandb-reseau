# Règles métier

Les décisions prises avec Joseph (Directeur de réseau) qui ne se lisent pas toutes dans le code. À respecter dans tout
changement ; en cas de doute, lui poser la question plutôt que de trancher seul. Les dates sont celles de la décision.

## Le réseau et les personnes

- **Vocabulaire** : Coach, RR (Responsable Régional), Directeur de réseau, magasin, Franchisé, Associés (pour un magasin
  intégré). Jamais « CS », « DR », « Responsable magasin », adjoint ni plateforme logistique à l'écran.
- **Rôles** (`src/auth/roles.ts`, lus en base par `mon_acces()`) :
  - Directeur : tout le réseau, seul à écrire les référentiels (magasins, affectations, équipe, campagnes, grilles,
    réglages) et les paramètres ;
  - RR et Coach : les magasins de leur périmètre (`perimetre_equipe`), écrivent visites, tâches, carnet, suivi, bonnes
    pratiques, agenda et budgets de leurs magasins ; pas de Paramètres ;
  - Franchisé : ses magasins seulement, par `espace_franchise()` (aucune table lue directement), sauf dans le schéma
    `pilotage` où il lit et écrit les lignes de ses magasins ; ne voit jamais les médianes ni les comparaisons du réseau ;
  - Direction (24/11/2026) : lecture de tout le réseau comme le Directeur, écrit seulement dans le carnet du magasin ;
  - Contrôle de gestion : compte désigné dans les paramètres des budgets, lit les budgets et chiffres de tous les
    magasins, modifie les paramètres du réseau avec le Directeur.
- **Utilisateurs et droits** (Joseph, 11/12/2026) : tout se gère dans l'app, plus rien dans Supabase (Réglages ›
  Utilisateurs, Directeur seul). Collaborateurs et franchisés restent séparés. Un compte change de rôle sans être
  recréé ; un second Directeur (par exemple un DGA) se nomme depuis l'app ; il reste toujours au moins un Directeur sans
  date de fin, et personne ne modifie son propre compte. Un accès coupé garde son rôle d'avant pour être rouvert. Une date
  de fin d'accès coupe tout le lendemain (dernier jour inclus, heure de Paris). Les droits restent fixés par rôle
  (« macro, pas case par case ») : seuls deux interrupteurs se règlent, « le Coach valide les budgets de ses magasins »
  (non par défaut) et « le contrôle de gestion modifie les paramètres des budgets » (oui par défaut). Chaque changement
  d'accès est noté dans le journal des accès.
- **Administrateur et process** (Joseph, 11/12/2026, « au plus simple ») : pas de profils libres avec des droits case
  par case. Le Directeur désigne un Administrateur parmi les RR, Coachs et comptes Direction : il gère les utilisateurs,
  les droits et les process comme le Directeur, sans nommer de Directeur ni toucher aux comptes des Directeurs et des
  autres Administrateurs, et lit le réseau selon son rôle seulement. Process réglables (« qui fait, qui valide, qui est
  prévenu ») : seul le budget a une validation (Directeur, RR, et le Coach si on l'ouvre) ; il ne notifie pas (le budget
  reste du pilotage). Ouvertures et reprises : qui est prévenu d'une étape en retard (par défaut RR et Directeur).
  Déploiements : porteur par défaut (Coach, ou RR) et qui est prévenu d'un retard en plus du porteur. Le franchisé n'est
  jamais parmi les prévenus de l'équipe.
- **Toutes les notifications dans les process** (Joseph, 11/12/2026, migration 0061) : une ligne par événement de la
  cloche, cochée par rôle. Fixes : tâche confiée (à qui elle est confiée), mention ou réponse dans le carnet. Réglables,
  avec leur réglage par défaut : tâche en retard (personne ; « son porteur » proposé), compte rendu de visite publié
  (l'équipe), compte rendu d'échange publié (l'équipe ; franchisé proposé), visite en retard sur le délai de la nine box
  (RR et Coach), nine box mise à jour quand le magasin change de case (Directeur et RR), alerte du budget (personne, le
  budget reste du pilotage ; franchisé proposé), alerte notée dans le carnet (Directeur, Direction, RR), commentaire sur
  un budget (tous, franchisé compris), rapport du mois (l'équipe), clôture du mois (le franchisé ; Coach et RR proposés).
- **Mon journal** (Joseph, 30/12/2026, migration 0071) : un suivi personnel des magasins vus (date, commentaire général),
  « juste pour le souvenir » et pour voir ceux pas encore vus, sur la liste comme sur la carte. Lisible par son seul
  auteur, le Directeur : ni l'équipe, ni la Direction, ni le franchisé, ni « Voir comme ». Ce n'est pas une visite
  (aucun compte rendu, aucune notification, aucun effet sur le rythme de visite). Photos (Joseph, 31/12/2026, migration
  0072) : jusqu'à 12 par passage, dans un espace de fichiers à part (seau « journal »), lu par le même seul auteur.
- **Accès aux modules par rôle** (Joseph, 30/12/2026, migration 0069) : on parle d'« accès au module », pas de page
  cachée. Le Directeur (ou un Administrateur) ouvre ou retire l'accès à chaque module, rôle par rôle, franchisé compris,
  dans Utilisateurs › Droits. Accueil, Magasins et Réglages restent toujours ouverts. La Gamme est retirée pour l'instant :
  fermée à tous sauf au Directeur de réseau.
- **Usage de l'app** (Joseph, 31/12/2026, migration 0073 : « combien de temps ils passent et quels onglets ils
  utilisent le plus, un truc très simple, pas les espionner ») : pour chaque compte (franchisés et équipe), un cumul par
  jour et par rubrique : temps actif (onglet au premier plan, un geste dans les 2 dernières minutes) et nombre
  d'ouvertures ; la fiche magasin est comptée par onglet. Ni ce qui est saisi, ni l'heure, ni l'ordre des pages. Rien
  n'est compté pendant un « Voir comme ». Lu par le Directeur seul (Utilisateurs › Usage : jours actifs, temps par jour
  actif, rubriques les plus utilisées, sur 7 ou 30 jours). Écartés pour l'instant : la séparation PC/téléphone,
  l'effacement automatique après 13 mois et la phrase d'information aux franchisés.
- **Compte rendu de visite et franchisé** (Joseph, 18/12/2026, migration 0064) : le compte rendu de visite officiel et
  son PDF sont accessibles au franchisé ; seuls les annotations et commentaires internes de l'équipe (carnet, notes)
  restent réservés à l'équipe. Le franchisé peut donc être prévenu d'un compte rendu de visite publié (coché par défaut).
- **Notifications : tous les rôles sur chaque ligne** (Joseph, 18/12/2026, migration 0063) : l'Administrateur s'ajoute
  (coché, il est prévenu en plus de son rôle, sur ce que son rôle lui laisse lire ; rien par défaut). Un rôle qui n'a pas
  accès à l'information reste visible, en case grisée, la raison en info-bulle : le franchisé pour le
  rythme des visites, la nine box, le carnet et le rapport du mois (réservés à l'équipe) ; pour la tâche en
  retard, il est prévenu comme porteur ; la clôture du mois reste au franchisé, au Coach et au RR.
  Le franchisé n'est proposé que pour ce qu'il voit déjà : jamais le carnet, la nine box, le rythme de visite ni le
  rapport du mois. Chaque rôle n'est prévenu que pour les magasins de son périmètre.
- « Le siège propose, on se met d'accord » : le budget d'un magasin est proposé par le siège, discuté avec le franchisé,
  validé par le RR (ses magasins) ou le Directeur. Le RR valide ou rouvre sans modifier.
- **Le franchisé construit son budget** (Joseph, 29/12/2026, migration 0066) : tant que le siège n'a pas proposé de
  budget pour l'année de la campagne, le franchisé le construit lui-même depuis l'atterrissage de son magasin (même calcul
  que la proposition du siège). Le budget arrive au statut proposé ; le franchisé l'ajuste et l'envoie au siège, la
  validation reste au RR ou au Directeur. Il ne remplace jamais une proposition du siège ; le Directeur peut toujours
  mettre la proposition à jour.
- Données rangées par magasin : dans `suivi_magasins` (une ligne par magasin et par rubrique), jamais dans une clé
  d'`app_config`. Une seule liste de tâches pour tout (visites, campagnes, budget, marché extérieur).
- Date d'ouverture d'un magasin : `store_overrides.open_date` (fiche magasin).
- Parc au 31/12 (Joseph, 08/12/2026) : calculé depuis les magasins ouverts aujourd'hui, en retirant ou ajoutant les
  ouvertures et sorties datées, pour que l'Évolution du parc affiche partout le même chiffre. Un magasin ouvert sans
  date compte dans le parc, dans aucune année ; un projet sans date n'est pas encore compté.
- **Ouvertures et reprises** (Joseph, 08/12/2026) : les étapes d'une ouverture et d'une reprise se règlent par le
  Directeur (libellé, jours avant la date visée, responsable par défaut). La date prévue d'une étape se calcule depuis la
  date d'ouverture (ou de reprise) tant que personne ne l'a changée pour ce magasin ; un projet sans date connue n'a pas
  de date calculée. Une étape calculée passée et non faite est en retard. Le Directeur, le RR et le Coach du magasin
  saisissent les étapes (dates, qui, commentaire) ; le Directeur lance ou retire une reprise (date, repreneur). Une
  reprise reste suivie tant qu'une étape manque, puis 30 jours après sa date. Le franchisé ne voit que ses étapes
  d'ouverture (voir ci-dessous). Une étape en retard depuis moins de 21 jours arrive dans la cloche du RR et du Directeur.
- **Étapes d'ouverture dans les tâches** (Joseph, 09/12/2026) : l'implantation des produits n'est plus une date à part de
  la fiche du magasin, c'est une étape des deux parcours (ouverture J−10, reprise J−3 par défaut, Coach), réglable mais
  jamais retirée du modèle ; l'ancienne date de la fiche sert tant que l'étape n'a rien d'enregistré. Chaque étape non
  faite, en retard ou prévue dans les 30 jours, est une tâche du magasin portée par son responsable (puce « Étape
  d'ouverture » ou « Étape de reprise ») ; rien n'est recopié, « Fait » date l'étape ; une étape faite reste 30 jours
  dans les tâches faites. Une étape prévue il y a plus de 90 jours et jamais cochée ne devient pas une tâche (elle reste
  en retard dans le projet). Pas de statut « En cours » ou « Bloquée », pas de revue en visite ni d'ordre du jour.
  Le franchisé voit et coche les étapes d'ouverture qui lui reviennent (responsable « Franchisé »), jamais une reprise.
- **Déploiements** (Joseph, 07/12/2026) : un chantier (concept 2.0, corner, équipement) a ses magasins concernés (par
  défaut tous), ses étapes dans l'ordre, une date de début et une fin visée. Le Directeur crée et modifie les chantiers ;
  l'équipe du magasin date les étapes (prévue, faite) et choisit le porteur (par défaut son Coach, sinon son RR). Une
  étape prévue et pas faite à sa date est en retard ; un magasin est « Fait » quand toutes ses étapes le sont. La
  prochaine étape est une tâche du magasin, jamais pour le franchisé. Un chantier partagé se lit par le franchisé, en
  lecture seule, sans la liste des autres magasins. Impact : évolution du CA face à l'an passé, 3 mois avant contre 3
  mois après la fin (mois de la fin écarté), comparée aux magasins ouverts qui ne l'ont pas ; affiché à partir de 3
  magasins mesurés, c'est une comparaison, pas une preuve.
- **Magasins d'un accès franchisé** (Joseph, 31/12/2026) : ils suivent les associés en place de chaque magasin (sans
  date de sortie ou sortie à venir), jamais les mandats, qui ne servent qu'aux alertes de renouvellement. Depuis la fiche
  du compte, chaque magasin ouvre ses associés ; le Directeur y rattache un magasin (la personne entre dans ses associés
  au jour) ou en retire un (sa sortie est posée au jour, l'historique reste). Pas de liste de magasins tenue à part.

## Carnet, comptes rendus et commentaires

- **Volets d'un déploiement** (Joseph, 11/12/2026) : un déploiement en plusieurs parties (Ancrage local : apéro des
  voisins, associations…) est un seul chantier dont les étapes sont rangées par volet, jamais plusieurs chantiers
  dupliqués. Un magasin y a une ligne, une adhésion, un porteur et une tâche ; un volet peut être sans objet pour un
  magasin. Des chantiers déjà dupliqués se regroupent depuis l'app (Directeur) : l'adhésion la plus récente l'emporte,
  la date cible la plus tardive, les commentaires sont mis bout à bout.
- **Adhésion au déploiement** (Joseph, 08/12/2026) : pour chaque magasin d'un chantier, l'équipe note où il en est
  (Partant, En attente, Réticent), la raison de l'attente ou de la réticence (liste courte ou raison libre), une date
  cible propre au magasin et un commentaire. La date cible du magasin remplace celle du chantier pour le retard et la
  tâche. Ces notes restent à l'équipe : le franchisé ne les lit jamais.
- **Carnet du magasin** : notes de l'équipe, jamais lues par le franchisé (aucune mention à l'écran, c'est sa nature).
  Ton au choix (Alerte, À surveiller, Positif, Info ; « Info » par défaut), thèmes, collègues prévenus (« @ »), réponses,
  clôture. Écriture en style messagerie : une barre compacte (texte, micro, envoyer).
- **Page Carnet** (rubrique Réseau) : les notes du périmètre (tout le réseau pour le Directeur et la Direction, le
  secteur pour un RR, ses magasins pour un Coach). Alertes et points à surveiller ouverts en tête ; « Je m'en occupe »
  met son nom sur la note (champ `prise`) jusqu'à la clôture.
- **Notes depuis une visite**, prévue ou non : le bloc « Au carnet du magasin » ajoute des notes liées à la visite
  (champ `visite`). Une note s'écrit toujours dans le carnet (« Note au carnet » depuis le « + » de la fiche).
- **Compte rendu de visite** : rédigé par l'équipe, partagé avec le franchisé.
- **Compte rendu d'échange** (appel ou point) : date et texte libre, sans titre, sans signature, jamais envoyé par
  courriel. Rangé comme une visite de type `appel` ou `point`, lu dans le carnet et l'historique du magasin, et par le
  franchisé dans son espace, sur place, sans PDF ; ni notification, ni J'aime, ni commentaire.
- **Commentaires du budget** : toujours partagés avec le franchisé, posés dans la marge à côté de leur ligne sur PC ;
  mentions dans la cloche.
- **Échanges avec les franchisés** : par WhatsApp, hors de l'app. La messagerie de l'app n'est pas dans les menus (ses
  données restent en base).

## Chiffres de vente

- **Source unique du CA : la caisse** (03/11/2026). Le CA mensuel est importé chaque mois depuis l'export de la DSI
  (format : [import-caisse.md](import-caisse.md)), par univers (Cave, Bar, Extérieur) et famille. Aucune saisie
  manuelle du CA dans l'app.
- **Cave et Bar ne s'additionnent jamais** pour les tickets et le panier moyen (ce sont deux clientèles).
- Modèles d'import téléchargeables depuis l'app ; le code magasin `EXEMPLE` n'est jamais importé.

## Budget (pilotage financier)

- Le modèle à reproduire est l'Excel prévisionnel des magasins (hors dépôt, jamais versé : données réelles).
- **Montants HT** dans tous les calculs ; le TTC ne sert qu'à la trésorerie et aux paniers saisis.
- **Redevance 2 % et publicité 1 % du CA HT, au-dessus de l'EBE.** Ligne « budget communication » : 2,5 % du CA par an,
  en plus de la publicité réseau (communication propre au magasin, dans ses charges).
- Année de 12 mois, poids mensuels qui font 100 %.
- Le budget de l'année suivante se construit une fois, en fin d'année, depuis l'**atterrissage** de l'année en cours :
  budget d'un univers = CA atterri × (1 + évolution des tickets) × (1 + évolution du panier). Un seul compte de résultat.
- Atterrissage : depuis l'ouverture ; saisonnalité par univers ; saisonnalité du magasin seulement si l'année précédente
  est complète ; magasin de moins de 18 mois = rythme des 4 derniers mois × saisonnalité du réseau ; sinon médiane du
  réseau (au moins 3 magasins). Correction manuelle par la carte « Point de départ du budget ».
- **Marge** : marge théorique = mix des familles de la caisse ; démarque en % du CA, la même pour toutes les familles.
  Hypothèses réglées par univers (tickets, panier, marge visée), détail par famille replié.
- **Équipe** : postes anonymes, gérant TNS, primes annuelles, taux de charges par catégorie et réduction générale,
  extras = un poste comme un autre, hausses de salaire datées par poste. Provision congés payés ≈ 10 % du salaire de base
  des salariés, chargée (ni TNS, ni extras, ni primes). Ratio affiché « % FP » = frais de personnel ÷ CA HT.
- **Frais de personnel mois par mois** (Joseph, 29/12/2026, repris de l'Excel de suivi multisite) : chaque mois, le prévu
  du budget (CA, frais de personnel, heures = CA ÷ CA par heure du budget) face au réel (CA de la caisse, frais chargés et
  heures saisis à la clôture du mois). % FP = frais ÷ CA HT, frais ÷ marge et CA par heure, du mois et cumulés sur les
  seuls mois saisis ; la cible est le budget des mêmes mois. Arrivée et départ d'un poste au jour près (prorata des jours
  calendaires du mois ; sans jour, le mois entier). Vue « tous les magasins » d'un franchisé (magasins qui partagent un
  associé en place) : magasins additionnés, plus les postes communs (gérant multisite…) répartis au prorata du CA prévu
  du mois ou par clés en % ; leur coût est calculé, le même au prévu et au réel, et n'est pas dans les frais saisis par
  magasin. Écarté : le scénario « magasins hors réseau » de l'Excel.
- **Frais** : lignes de l'onglet des frais de l'Excel (charges externes, impôts et taxes, autres charges ; sous l'EBE
  amortissements et intérêts). Formation, taxe d'apprentissage, CSG dans la masse salariale.
- **Prêts** : saisis une fois par magasin (capital restant ou date de 1re échéance + mensualité) ; un prêt est déjà
  dépensé : jamais d'encaissement en trésorerie, seules les échéances sortent. Un achat financé par prêt se saisit
  seulement en prêt (donc pas d'amortissement calculé pour lui).
- **Trésorerie du budget** : ventes encaissées le mois, TVA mensuelle, 40 % du personnel payé le mois suivant,
  marchandise vendue en M payée en M ; consignes Cave 3 %, Bar et Extérieur 15 %. Stock cible au prix d'achat : Cave
  2,5 mois de ventes, Bar 1 mois, Extérieur réglable. Le creux de janvier est l'effet Noël normal.
- **Quadrimestres** (réel comptable tous les 4 mois) : le franchisé saisit achats, variation de stock, charges externes,
  impôts et taxes, personnel, trésorerie ; l'EBE est calculé. Marge réelle = CA − (achats − variation de stock), l'écart
  à la marge théorique est la démarque. Import du FEC par racines du plan comptable, avec exceptions par magasin. Le réel
  de trésorerie ne se pilote qu'au quadrimestre.
- **Alertes** : 5 % sous le budget, 1 point de marge, 1 mois de retard de saisie, trésorerie sous 0 € ; tickets et
  panier 5 % / 3 % sur 3 mois.
- Paramètres du réseau figés dans le budget à sa validation : un changement de paramètre ne fait jamais bouger seul un
  budget validé.

## Simulateurs

- Hors taxes pour les ventes aux entreprises, TTC pour les particuliers. Perte standard des fûts 7 %. Dons et mécénat :
  réduction d'impôt de 60 %, reçu Cerfa demandé, case par don. Remises au bar : conformité loi Évin.
- Un simulateur gardé est une ligne de `pilotage.simulations` (un type par simulateur).
- Bilan des événements (Joseph, 29/11/2026) : soirée, contrat extérieur, prix du fût d'un gros marché, dimanche ou jour
  férié se comparent après coup au réalisé. Quatre chiffres HT pour tous : CA, marge (CA − achats), coûts de l'événement
  (tout le reste : personnel, location, tireuse, livraisons, don net de réduction d'impôt), résultat = marge − redevance
  et publicité − coûts. Le CA comparé : CA en plus d'un soir normal pour une soirée animée, CA gagné hors ventes reportées
  pour un dimanche ou un férié, CA de l'année pour un contrat ou un marché. Même événement d'une année à l'autre : même
  nom (sans majuscules, accents ni année écrite) ; l'édition précédente est la plus proche année d'avant, son réalisé ou
  à défaut son prévu. Saisi par ceux qui gardent (Directeur, RR, Coach, franchisé sur ses magasins), pas la Direction.
- Simulateurs (Joseph, 11/12/2026) : pas d'onglet Simulateurs dans la fiche magasin, la page Simulateurs du menu suffit
  (ouverte sur le magasin depuis un lien). Depuis l'onglet Événements, le simulateur s'ouvre dans l'onglet, sans
  quitter la fiche.
- Événements et charges (Joseph, 11/12/2026) : une simulation d'événement gardée devient un événement du magasin, suivi
  dans l'onglet « Événements » de la fiche (pas dans la liste des simulations). Les charges se lisent ligne à ligne,
  au prévu comme au réalisé, avec la redevance et la publicité sur leur ligne. Les heures de l'équipe se saisissent en
  heures, au coût d'une heure du prévu. Les charges ne viennent pas de la compta : les quadrimestres et les frais sont
  par magasin et par période, pas par événement. Prévu gardé avant ce détail : une soirée relit ses lignes dans ses
  saisies, les autres simulateurs gardent un seul total.
- Rouvrir et supprimer un événement (Joseph, 11/12/2026) : un clic sur l'événement l'ouvre : détail de la simulation
  (résumé, chiffres clés, « Voir dans le simulateur » qui la recharge telle que gardée), puis le réalisé. Il se supprime
  après confirmation, par son auteur ou le Directeur (même règle que les simulations gardées).
- Réenregistrer une simulation rouverte (Joseph, 17/12/2026) : une simulation gardée, rouverte, se met à jour par
  « Enregistrer » (nom, saisies et résultat), sans en recréer une ni supprimer l'ancienne. « Garder une copie » en crée
  une autre. Seuls son auteur et le Directeur l'enregistrent (même règle que pour la retirer) ; les autres la gardent à
  leur nom. La liste affiche « modifiée le ». Vaut pour tous les simulateurs qui se gardent.
- Noms des onglets (Joseph, 11/12/2026) : l'onglet « Événements » de la fiche s'appelle « Marché extérieur » (les deals
  annuels et événements), et l'ancien « Marché extérieur » (repérage des entreprises, plan d'action) s'appelle
  « Prospection », dans la fiche comme dans le menu. Adresses (`vue=evenements`, `vue=exterieur`) inchangées.
- Prix des fûts en TTC (Joseph, 16/12/2026) : Contrat extérieur et Prix du fût d'un gros marché se saisissent en TTC
  par défaut (bascule HT), calculs en HT ; la marge du fût s'affiche sous le prix. Remise par fût en euros TTC ou HT.
  Bouteille de CO2 : on saisit son prix d'achat HT (repère du siège à défaut) au lieu de la marge.
- Remise en don (Joseph, 16/12/2026, « juste une méthode de calcul ») : geste « Remise en don » du Contrat extérieur,
  fût facturé au plein prix, remise reversée en don à l'association au montant TTC, reçu Cerfa, 60 % de réduction
  d'impôt dans la limite de 20 000 € ou 0,5 % du CA HT ; comparée au coût de la même remise commerciale. Pas d'alerte ni
  de renvoi à l'expert-comptable à l'écran (choix de Joseph).
- Plafond du mécénat (Joseph, 29/12/2026) : sur tous les dons des simulations (bloc Don, remise en don, billet en don),
  la réduction de 60 % porte sur 20 000 € de dons au plus par an, ou 0,5 % du CA HT du budget si c'est plus (article
  238 bis du CGI) ; dons d'un même contrat additionnés. Le report de l'excédent sur 5 ans n'est pas simulé.
- Tableaux selon le volume (Joseph, 16/12/2026) : gain du contrat, masse de marge d'un gros marché et offre en lot vont
  par paliers réguliers jusqu'à 1,5 fois le plus grand du volume prévu et de l'équilibre (au plus 8 paliers ronds).

## Gamme

Décisions de Joseph des 28 et 29/12/2026, reprises de l'outil HTML des franchisés.

- **Gamme** : repère de 1 500 références de bière, vin, spiritueux, sans alcool et softs, sans accessoires, alimentaire ni
  fûts (Joseph, 30/12/2026 ; il remplace les 1 000 à 1 300). C'est un plafond à surveiller, pas un nombre à atteindre ; tout le cœur de gamme ; le reste est au libre choix du franchisé. N'avoir que du cœur de gamme n'est pas le but. Mix équilibré à
  6 mois, cœur de gamme complet à 1 an.
- **Minimum en rayon**, même si ça tourne peu : 24 par bière au sol, 6 en crémaillère, 6 par vin, 2 par vin qui tourne
  peu. Au-delà, 2 mois de ventes de bière classique, 3 de craft, jamais 5 ou 6. Les meilleures bières peuvent avoir 2 emplacements au sol.
- **Durée du stock par famille** (Joseph, 31/12/2026, 8 h 24 à 8 h 34) : pas de limite unique de 3 mois ; « la durée de vie est à gérer dans les
  paramètres par famille ». Paramètres, Règles de commande : stock maximum en mois de ventes pour 6 familles, et la durée de vie de deux familles seulement (Joseph, 8 h 50) : bières allemandes en 50 cl 12 mois, craft 6 mois, rien ailleurs ; remplace le « Stock maxi »
  par rayon. Durées de Joseph (9 h 02) : spiritueux 12 mois, vin 6, craft 3, bières classiques 2, sans alcool et softs 2, épicerie 2. Un spiritueux vendu 2 fois par an peut être normal : il ne s'arrête pas
  pour rendre sa place. Le minimum d'une référence lente dure un an au plus ; un vin qui vend moins de 6 bouteilles en 3 mois a un minimum de 2.
- **Le minimum passe avant le stock maximum** (Joseph, 31/12/2026, 9 h 17) : « on a besoin d'un minimum de stock et ça dépasse, c'est comme ça ». Le
  minimum en rayon et un carton entamé ne sont jamais du surplus : ni dans le récap, ni dans la trésorerie, ni dans la commande.
- **Remplacement** par un produit du cœur de gamme de la même unité de besoin, du même style, à 15 % de prix près, et
  seulement s'il manque dans le magasin ; 10 au plus par commande. Le franchisé peut toujours garder l'ancien, avec un motif.
- Le franchisé est convaincu par ses gains : CA, marge, trésorerie, volume en rayon. Il ne voit aucune comparaison avec
  les autres magasins. Les taux de marge de la centrale n'entrent jamais dans l'outil.
- **Qui voit, qui écrit** : le franchisé sur ses magasins, le Coach et le RR sur leur périmètre, le Directeur partout ;
  la Direction lit. Le cœur de gamme, le classement et le magasin d'exemple : lus par tous, déposés par le Directeur seul.
- **La gamme d'abord, la commande à la fin** (Joseph, 29/12/2026) : l'outil s'ouvre sur Ma gamme (tout le magasin, puis une page
  par univers) ; Ma commande est le dernier onglet. Toutes les pages d'univers ont les mêmes blocs dans le même ordre :
  bilan, place par unité de besoin, à faire entrer, à remplacer, à sortir, à décider, à garder. Un produit n'est que dans une
  seule recommandation.
- **Réglages centralisés** (Joseph, 29/12/2026) : franco, délai, stock minimum par rayon, saisonnalité, durées de vie et le
  reste se règlent une fois pour tout le réseau, dans les Réglages de l'app, par le Directeur seul. Un magasin garde sa
  région, ses dates de ventes et son volume en rayon (onglet Place et réglages).
- **Plusieurs fichiers** (Joseph, 29/12/2026) : la caisse n'extrait que par catégorie. Stock, ventes de la cave et du bar se
  déposent en autant de fichiers qu'il y a de catégories ; ils s'ajoutent, et un export plus récent ne remplace que sa
  catégorie. Une catégorie vendue sans son stock, ou en stock sans ses ventes, est signalée sur tous les onglets.
- **Stock cave et stock du bar** (Joseph, 30/12/2026) : « C'est bien 2 stocks différents ». Ils se déposent tous les deux et
  s'additionnent, produit par produit ; les prix et les catégories viennent de la cave. Une quantité négative,
  à la cave comme au bar, compte pour zéro (« Stock négatif, je considère à 0 ») et leur nombre se voit sur le fichier. Un fût
  du bar, donné en litres par la caisse, est ramené en nombre de fûts (hypothèse, à confirmer). L'outil HTML ne lit pas ce format.
- **Accueil** (Joseph, 30/12/2026) : tant qu'il manque un fichier, l'outil s'ouvre sur le dépôt des exports de caisse, plus sur
  l'exemple. Une fois les fichiers déposés, il s'ouvre sur Ma gamme ; « Mes fichiers » est le premier onglet.
- **Ce qui sort** (Joseph, 30/12/2026) : « Ne plus sortir un produit hors cœur de gamme, à part si c'est un équivalent sur la
  même unité de besoin » ; « un produit qui se vend très bien dans son unité de besoin, c'est sûr qu'on ne va pas le sortir ».
  Un produit ne sort que si une référence cœur de gamme absente prend sa place dans la même unité de besoin, une sortie pour
  une entrée : les meubles restent pleins, et un grand magasin n'est plus ramené à une taille. Partent d'abord les
  produits sans aucune vente sur 3 mois au moins ; un produit qui se vend n'est remplacé que s'il reste une place à prendre,
  et jamais s'il vend au moins autant que la moitié de son unité de besoin (seuil proposé par Claude, à confirmer). Unité de
  besoin sans cœur de gamme, ou famille sans fichier de ventes : rien ne sort. La raison est écrite devant chaque produit.
- **La place d'abord** (Joseph, 30/12/2026) : « les meubles vins, tu les as, et demain tu ne les changes pas ». Le magasin fixe sa
  place par rayon (emplacements au sol, références en crémaillère et en meubles), par défaut celle d'aujourd'hui. L'outil la
  partage entre les unités de besoin selon les ventes de la cave. Place libre : rien ne sort. Place dépassée : les invendus sortent,
  puis ce qui se vend le moins, jamais ce qui se vend bien. À part, un signal : réduire quand 20 % des références ne se vendent
  pas, agrandir quand 5 % au plus dorment et que 60 % partent en moins de 3 mois (seuils proposés par Claude, à confirmer).
- **Seulement les besoins à revoir** (Joseph, 30/12/2026 ; présentation remplacée le soir même par « Les choses à faire d'abord ») : « je ne veux pas voir toutes les UB, ça ferait trop ». Les unités de besoin
  proches sont regroupées (whiskies, rhums, vins rouges, blondes…) ; une ligne par besoin : place, stock et ventes de la cave en part
  du rayon, et l'action. Au clic : pourquoi, ce qu'on y gagne, chaque échange avec sa raison, le détail par unité de besoin et tous
  les produits. Les besoins équilibrés sont repliés. En bas, l'avant / après ; même lecture par univers pour tout le magasin.
  Surstock (seuils de Claude, à confirmer) : part du stock supérieure d'au moins 3 points et d'un quart à celle des ventes, avec au
  moins 100 € et 20 % de stock au-dessus du maximum. Un besoin ne gagne de la place que si un autre en rend.
- **Sans alcool et softs** (Joseph, 30/12/2026) : un seul univers et un seul rayon.
- **Ta signature** (Joseph, 30/12/2026) : un produit local choisi par le magasin, que l'outil ne propose plus jamais de sortir, de
  remplacer ni de déstocker.
- **Stock du sans alcool et des softs** (30/12/2026, choix de Claude, à confirmer) : le même stock sert la cave et le bar ; il se compare
  aux ventes cave et bar (au prix d'achat), alors que la place en rayon suit les ventes cave.
- **Place jamais comparée entre univers** (Joseph, 30/12/2026) : un emplacement au sol et une place en meuble ne se comparent pas. Pour
  tout le magasin : part des références, du stock et des ventes ; dans la bière, le sol face au sol et la crémaillère face à la crémaillère.
- **Mini-fûts à part** (Joseph, 30/12/2026) : ni au sol ni en crémaillère, on leur trouve toujours une place. Pas de place à saisir ni
  de part de rayon : seulement le cœur de gamme et les références qui ne se vendent pas.
- **Coffrets, caissettes, valisettes et bourriches hors gamme** (Joseph, 30/12/2026) : souvent composés par les équipes, ils doublent une bouteille déjà en rayon. Ni place, ni sortie, ni compte des
  références de la gamme : une famille à part dans le stock. Une bouteille livrée dans son coffret reste une bouteille.
- **Rééquilibrer** (Joseph, 30/12/2026) : arrêter des références là où il y en a trop pour ce que les clients achètent, en ajouter là où
  il en manque, par besoin et niveau de prix, dans le même rayon. Complète l'échange dans une même unité de besoin. Jamais le cœur de
  gamme, ce qui se vend bien ni une signature. Le prix fait partie des unités de besoin du vin
  et des spiritueux (Joseph) : entrée, milieu et haut de gamme, aux seuils de son « Diagnostic cœur de gamme » du 23/11/2026. Choix de
  Claude, à confirmer : ventes des produits arrêtés comptées perdues en entier ; un besoin double au plus ; arrêt dès que la marge baisserait.
- **« % de références partout »** (Joseph, 30/12/2026, 21 h 08) : références, stock et ventes en parts, au global comme dans un univers. La place
  ne reste que dans « Ma place en magasin » (meubles, emplacements).
- **Moyenne par mois et saison** (Joseph, 30/12/2026) : « ventes par an, ça dépend de la période importée ; ramener à la moyenne par mois ;
  prendre en compte la saisonnalité pour le travail de la gamme ». Les ventes se lisent en mois moyen ; chaque produit est corrigé des
  mois contenus dans la période (indices de Réglages, Saisonnalité ; correction du simple au double au plus). Un produit n'est jugé
  « sans vente » que si la période contient au moins 60 jours de vente ordinaires pour lui. Un ajout hors saison dit quand le faire :
  le mois avant la reprise. Seuils de Claude, à confirmer. Les gains restent par an, sur une année complète.
- **Les choses à faire d'abord** (Joseph, 30/12/2026, 22 h 05) : l'analyse seule est « trop compliquée pour expliquer au franchisé, et lui
  présenter les choses à faire ». Une seule façon de faire pour le coach et le franchisé. En tête, cinq actions au plus : une phrase, le
  pourquoi, le gain, une case à cocher. Deux arrêts, deux ajouts, un remplacement au plus, les plus gros (dosage de Claude).
- **Le bon mix, de haut en bas** (Joseph, 31/12/2026, 12 h 41, 12 h 42 et 12 h 49). La règle qui commande toutes les autres : à chaque étage, la part
  des références suit la part des ventes. « La part de whisky bonne par rapport au rhum, la part de whisky français bonne par rapport à
  l'écossais, la part de blanc versus rouge, de bordeaux versus Loire, d'entrée, milieu et haut de gamme. » Buts : meilleur mix, meilleure
  rentabilité, meilleur cœur de gamme.
  - Les étages sont l'arbre des unités de besoin du « Diagnostic cœur de gamme » (V7 du 23/11/2026, 223 unités) : univers, famille,
    sous-famille, format ou niveau de prix. Craft par style ; BIB 3 L, 5 L et magnums par couleur ; portos et vins doux avec les liqueurs et les
    crèmes, en spiritueux (Joseph, 13 h 47) ; gins
    classiques ou aromatisés. Un produit hors centrale se range par le nom, puis par le début de son code. Restent des choix de Claude :
    les grands crus à part (Joseph, 11 h 20) et les bières en 75 cl sans style lisible avec la craft.
  - La cible descend : le total du rayon se partage entre familles, chaque famille entre ses sous-familles, et ainsi de suite. La somme
    des lignes fait la ligne du dessus, en références comme en euros.
  - Ventes tenues par un ou deux produits : eux seuls sont doublés, spiritueux compris, et rien ne s'ajoute à côté.
  - Bonne part : écart d'un dixième ou d'une référence et demie au plus (Claude). Rien ne change, sauf si l'étage du dessus bouge.
  - Trop de références : jamais de hausse ; une sous-famille ne reçoit alors aucun ajout. Pas assez : jamais de baisse, sauf place saisie
    trop petite. Une unité de besoin grossit ou se réduit, jamais les deux ; elle n'est jamais vidée si elle se vend (Claude).
  - Un produit vendu ne s'arrête que s'il rapporte moins qu'une référence de plus là où il en manque (Claude).
  - À l'écran, les priorités sont remplacées par les lignes de l'étage d'en dessous, mêmes noms et mêmes chiffres, et le gain se lit à
    chaque étage : part de la gamme qui suit les ventes, marge par an, stock récupéré, cœur de gamme.
  - Origine d'un whisky absente du nom : « whiskey » va en Irlande, 10 ans d'âge et plus en Écosse (Claude) ; sinon le magasin la choisit sur
    le produit.
  - Le gain de marge (Joseph, 13 h 47 : « normalement tu es censé gagner en marge, gagner en chiffre »). Une référence ajoutée n'est pas une
    place de plus : elle vend comme ses voisines de la même unité de besoin, et 20 % de ses ventes s'ajoutent, le reste étant pris aux autres
    (Joseph, 16 h 12 : « 20 % me paraît plus correct » ; réglable). Repère : Fisher et Vaidyanathan, Management Science, 2014 : 3,6 % et 5,8 % de ventes en plus après
    ajustement réel de la gamme, chez un distributeur de pièces auto. À mesurer sur nos magasins. Un produit doublé garde l'effet de place (17 %).
  Remplace les priorités, le quart d'écart, « doubler jamais en spiritueux » et « craft tous styles réunis » décrits plus bas.
- **Une analyse simple à parcourir** (Joseph, 30/12/2026, 22 h 07) : un étage à la fois, du magasin à l'unité de besoin puis aux produits.
  À chaque étage, les barres références, stock et ventes, et ce qui est à arrêter, à remplacer, à ajouter, sans descendre au bout. Écartés
  par Joseph : les étapes, l'équilibre des places, les blocs de couleur, les verres et bouteilles dessinés, décider produit par produit.
  « Suit bien la construction des UB » : l'ordre du « Diagnostic cœur de gamme ».
- **Gros écarts en couleur, ventes en euros** (Joseph, 30/12/2026, 22 h 22) : barres colorées quand la part des références s'écarte nettement
  de celle des ventes. Orange, ça vend moins que sa part de références ; vert, ça vend plus ; neutres ailleurs (choix de Claude : un quart d'écart et 3 points).
  Parts de ventes en chiffre d'affaires HT pour la structure ; quantité et chiffre d'affaires pour juger un produit dans son unité de besoin.
- **Priorités dans « Ma gamme »** (Joseph, 30/12/2026, 23 h 31 et 23 h 34) : plus de partie « 5 choses à faire » ni de case à cocher ; les
  priorités se lisent directement dans la liste, cinq au plus « à chaque niveau » (23 h 35), sans devoir descendre à l'unité de besoin ;
  dès la région ou le type, les produits sont nommés. Deux arrêts, deux ajouts, un remplacement d'abord, les plus gros en euros (dosage de Claude).
  Titres « À arrêter », « À remplacer », « À ajouter » grands, comptés et soulignés de couleur ; « À garder » sur une ligne repliée.
- **Un vin, une référence** (Joseph, 30/12/2026, 23 h 40) : le même vin sous deux codes ou deux millésimes ne se propose qu'une fois ; si un
  des noms ne dit pas la région, il suit celui qui la dit. Mêmes mots, même couleur, prix d'achat proches (critères de Claude).
- **Craft** (Joseph, 31/12/2026, 7 h 55) : une famille à part de la bière en crémaillère, tous styles réunis, en 33 ou en 44 cl (les 50 cl vont
  avec les 44). Un spiritueux rangé avec les bières par la caisse (Old Malt Cask) est reclassé d'après son nom ou son degré.
- **Quand deux règles se croisent** (Joseph, 31/12/2026, 8 h 35 : « aucune règle ne contredit les autres règles »), la première gagne :
  1. ne partent jamais pour rendre une place : le cœur de gamme, ce qui se vend bien, « Ta signature », un spiritueux vendu 2 fois par an ;
  2. la place du magasin fixe le nombre de références ; 3. dans une unité de besoin trop petite, les meilleures prennent 2 places, ce qui n'a
  jamais été vendu laisse la sienne, puis on ajoute ; 4. le minimum en rayon passe avant la durée de stock de la famille, qui passe avant le
  carton ; 5. une rupture commande au moins un carton, s'il se vend avant sa date. Une référence sur 2 places a 2 fois le minimum. Ce qui
  part dans « Ma gamme » part aussi dans le suivi, le déstockage, le stock visé et la commande. Trop lente pour le sol (plus de 6 mois) : 24 bouteilles
  dépassent la durée de sa famille, hors cœur de gamme et bonnes ventes. Remplace « 2 à 3 mois de bière, jamais 5 ou 6 » pour les
  références tenues par leur minimum, et « rien ne sort sans équivalent » (30/12) par « Rééquilibrer ».
- **Cœur de gamme : viser ce qui tient en place** (Joseph, 31/12/2026, 8 h 46) : l'objectif à 1 an n'est plus tout le cœur de gamme, mais ce que la
  place permet : les remplacements, les ajouts de « Ma gamme », ce qui se vend et manque, les mini-fûts, et la place libre. Le même
  chiffre dans la gamme, le récap et la commande ; il change d'un magasin à l'autre. Remplace « cœur de gamme complet à 1 an ».
- **L'origine avant le prix** (Joseph, 31/12/2026, 10 h 55) : « pourquoi ça demande d'ajouter des écossais alors que le nombre de références est
  au-dessus ». Une origine (région, type, format) qui tient déjà plus de places que sa part des ventes n'en reçoit aucune de plus, même si un de
  ses niveaux de prix se vend bien (à partir d'un quart au-dessus, orange à l'écran) ; la place va à celles qui en manquent, jusqu'à deux fois plus de références par unité de besoin (Claude ;
  remplace « moitié plus »). Un échange un pour un y reste possible.
  Une origine à peu près à sa part échange en interne : le haut de gamme bordelais qui dort laisse sa place au milieu de gamme qui se vend
  (Joseph, 11 h 23).
- **Origine d'un whisky** (Joseph, 31/12/2026) : lue dans le nom quand le réseau ne l'a pas classé. Un nom inconnu va en « Origine non précisée »,
  plus en Écosse. Il ne peut s'arrêter que s'il ne s'est jamais vendu, ou faute de place.
- **Références visées = place saisie** (Joseph, 31/12/2026, 9 h 18) : « si on met à jour nos places au sol, nos étagères, c'est censé proposer cette
  cible-là ». Rayon par rayon, le nombre visé est la place saisie, une référence sur 2 places comptant pour deux et les épuisés à recommander
  compris. De la place : cœur de gamme absent d'abord, puis selon les ventes. Trop peu : ce qui rapporte le moins sort ou ne revient pas, puis on
  ajoute moins, puis les ventes moyennes. Jamais un cœur de gamme en rayon ni une meilleure vente : l'outil dit alors combien il en reste de trop.
  Sans place saisie, à peu près le nombre d'aujourd'hui.
- **Période de ventes courte, produits récents** (Joseph, 31/12/2026, 9 h 19) : « si on sort un mois, ça biaise ». Mais « il faut tout de même faire
  des propositions » (9 h 32) : l'outil propose dès un mois de ventes. Tant que la période est courte pour la famille (Claude : moins de 3 mois en bière,
  craft, sans alcool, 6 en vin, 9 en spiritueux), les propositions sont « à confirmer » et seul ce qui n'a rien vendu sort, sauf place saisie
  insuffisante. Un produit apparu entre deux dépôts du stock se mesure depuis son arrivée, et n'est pas jugé pendant 3 mois. Au
  premier dépôt, l'outil ne connaît pas les dates d'arrivée : motif « Vient d'arriver ».
- **Mon récap** (Joseph, 31/12/2026, 9 h 03) : l'onglet « Mon suivi » devient un récap, pas un suivi. En tête la trésorerie, puis la marge et les
  références gagnées, par univers ; dessous, la liste de ce qu'il y a à faire, à imprimer ou à regarder. On ne suit pas chaque action dans l'app :
  la gamme se change au fil du temps. Le déstockage par semaine, la mesure des remplacements et le plan daté ne s'affichent plus. Trésorerie :
  stock moins stock utile, nouveaux produits comptés. Surplus listés (Claude) : 50 € au moins, les 10 plus gros par univers.
- **Fiche PDF du récap** (Joseph, 31/12/2026, 14 h 03) : « clair, simple, visible », « garder à peu près le même modèle » que l'écran, sans arborescence à ouvrir. Par
  univers : les gains, pourquoi changer (parts des références et des ventes), puis famille par famille chaque geste avec sa raison. Une seule fiche pour
  l'écran et le papier (`src/gamme/vues/Fiche.tsx`). Un univers commence toujours sur une nouvelle page.
- **Stock à vérifier et ruptures** (Joseph, 31/12/2026, 8 h 29) : deux lignes repliées sous « Ma gamme », les ruptures en dernier : le travail de la gamme passe d'abord, le magasin connaît déjà ses ruptures (Joseph, 9 h 02). « En rupture ou presque » : au moins 3 ventes par
  mois et moins de 15 jours de stock, hors craft (seuils de Claude). « À vérifier en rayon » : 1 ou 2 bouteilles sans aucune vente, à pointer présent
  ou absent ; on peut passer et y revenir. Un absent ne compte plus dans l'analyse, jusqu'à un nouveau stock plus grand.
- **Doubler avant d'ajouter** (Joseph, 31/12/2026, 8 h 06) : là où les ventes dépassent la part de références, ajouter n'est pas la seule réponse ;
  les meilleures peuvent prendre 2 places en linéaire. Critères de Claude : les 2 premières font au moins 65 % des ventes de l'unité de besoin
  (3 références au moins) et la référence vend au moins 3 bouteilles par mois. Jamais en spiritueux. Une fois fait, elle compte pour deux places.
- **Arrêts dans le craft** (31/12/2026) : possibles, seulement pour rendre des places à ce qui rapporte plus dans la crémaillère.
- **Crémaillère sans style** (Joseph, 30/12/2026, 23 h 48) : si le nom ne dit pas le style des deux bières, aucun remplacement proposé.
- **Emplacements** (Joseph, 30/12/2026, 23 h 40) : plus de « − 1 emplacement » dans « Ma gamme », la demande n'était pas claire. Les bières à
  doubler au sol restent dans « Emplacements au sol ».
- **D'abord un bordeaux, ensuite un prix** (Joseph, 30/12/2026, 22 h 50) : « c'est d'abord un bordeaux avant d'être haut ou bas de gamme » ;
  « idem pour les spi », d'abord un whisky français. Navigation, calcul et choses à faire suivent l'ordre univers, famille, région ou type,
  niveau de prix, produits. Rééquilibrage par unité de besoin : un quart d'écart et au moins 2 références, deux fois plus de références au
  maximum (choix de Claude). Couleur ou style illisible dans le nom : aucun avis.
- **Grands crus** (Joseph, 30/12/2026, 22 h 29 à 22 h 33) : les vins tranquilles en 75 cl à 35 € et plus, « une UB dans chaque famille et
  région ». Un quatrième niveau de prix, au-dessus du haut de gamme, qui s'arrête donc à 35 €. Champagnes à part.
- **Place et réglages, au même niveau que « Ma gamme »** (Joseph, 31/12/2026, 16 h 08, remplace le sous-onglet de 11 h 25) : un onglet entre
  « Mes fichiers » et « Ma gamme », avec tous les rayons sur une page. Ce
  qui reste au choix du magasin est replié en bas de chaque univers (« Mes choix et repères »).
- **Grands crus, un meuble à part** (Joseph, 31/12/2026, 11 h 20) : ils « ne rentrent pas dans les meubles vin », on ne les considère pas comme une
  place. Ils ne comptent ni dans les références d'aujourd'hui, ni dans les références visées, ni dans les pourcentages des vins. Une ligne
  « Grands crus » à part, par couleur et région. Aucun ajout ni arrêt pour la place ; un échange un pour un avec le cœur de gamme et le stock
  maximum restent (choix de Claude). Remplace « au moins un grand cru gardé par région ».
- **Même couleur, même niveau de prix** (30/12/2026, lancé par Joseph) : un produit n'est remplacé que par une référence cœur de gamme de la
  même unité de besoin, de la même couleur ou du même style, au même niveau de prix ; la plus proche en prix. Sinon il reste, sauf s'il y
  a trop de références. Un produit dont la couleur ou le style ne se lit pas n'a pas de remplaçant dans les unités qui les mêlent.
  Choix de Claude, à confirmer : jamais du simple au double en prix.
- **Des meubles aux références** (Joseph, 30/12/2026) : le magasin compte ses meubles, l'outil en déduit les références possibles. Vin :
  5 niveaux, 2 à 4 références par niveau (2 ou 3 dans les anciens meubles ; 3 au départ). Sans alcool et softs : 5 niveaux de 5, plus
  les bières sans alcool posées au sol. Spiritueux : 4 niveaux, 8 à 10 (9 au départ). Bières sans alcool au sol : la caisse ne dit pas
  lesquelles, l'outil prend les plus vendues à la cave et leur donne le minimum de la bière au sol (choix de Claude, à confirmer).
- **Échanges proposés** (Joseph, 30/12/2026) : même style seulement ; quand le style n'est pas reconnu dans une unité de besoin
  qui en mêle plusieurs (75 cl, magnums, mini-fûts, BIB, liqueurs…), rien n'est proposé. Le remplaçant doit manquer dans le
  magasin et ne pas faire perdre de marge ; « À toi de décider » n'affiche que ce qui en fait gagner. La raison est sur la ligne.
- **Unités de besoin du sans alcool, des softs et de l'épicerie** (Joseph, 30/12/2026) : l'ancien cœur de gamme n'en avait qu'une
  par famille. Le moteur les découpe d'après le nom du produit (`FINES`) : colas, tonics et ginger beers, kombuchas et kéfirs,
  bières sans alcool blondes, IPA, fruitées… Découpage proposé par Claude, à confirmer ; un produit se reclasse à la main.
- **Cave et bar** (Joseph, 30/12/2026) : le choix de la gamme et la place se font sur les ventes de la cave ; la commande, les
  quantités et le stock comptent la cave et le bar (extérieurs compris dans le bar). Un produit vendu seulement au bar ne
  passe jamais pour invendu. Vendu au bar et jamais à la cave (Joseph, 31/12/2026, 16 h 01 : « pourquoi on met une marge négative ») : il ne prend pas de place dans les
  rayons de la cave, n'est ni arrêté ni écarté, et se lit à part, ligne « Au bar ».
- **Le gain suit le mix client** (Joseph, 31/12/2026, 18 h 39 : « plus tu es proche de ton mix client […] ton chiffre d'affaires va augmenter parce
  qu'il va correspondre à tes clients ») : un point de plus de gamme qui suit les ventes rapporte 0,5 % du CA cave du rayon (proposé par Claude,
  gardé par Joseph à 18 h 52 plutôt que 0,3 % ; réglable, estimation à mesurer). Il se lit sur les unités de besoin mieux représentées. Les UVC d'un arrêt passent aux voisines.
  Remplace le gain par référence ajoutée (20 %) et par place doublée (17 %).
- **Une ligne trop fournie rend des places à celle qui en manque** (Joseph, 01/01/2027, 23 h 37 à 23 h 42 : « pas assez de réf mais ils n'en
  propose pas ? ») : à chaque étage de la structure de l'univers, famille, sous-famille, puis niveau de prix (« région » ne vaut que pour le vin). Ses
  moins vendues s'arrêtent même si elles se vendent un peu : jamais le cœur de gamme, une bonne vente de son unité de besoin, une signature, un
  produit récent ni un spiritueux vendu 2 fois par an. Ce qui dépasse sa part se réduit avant que les ajouts soient annulés. Quand il en manque encore,
  la ligne dit combien et quelle voisine n'a plus de place à rendre.
- **Un cœur de gamme vend plus que ce qu'il remplace** (Joseph, 02/01/2027, 11 h 20 : « on est censé gagner en marge car le volume fera le reste ») :
  20 % de ventes à la cave en plus que l'ancien produit (calage prudent de Claude, réglable, à mesurer). S'il perd encore de la marge avec ce volume, il
  n'est pas proposé (5 € de perte par an étaient tolérés) ; le magasin peut toujours le choisir.
- **Une place saisie compte tout de suite** (Joseph, 02/01/2027, 11 h 22) : dès que la frappe s'arrête, et même si on change d'onglet sans sortir du champ.
- **Des états datés** (Joseph, 31/12/2026, 16 h 04 : « un état à l'instant t, mais qu'on puisse modifier ou en faire un autre à une autre date
  sur le même magasin ») : un par jour et par magasin, tout se calcule à sa date. Un nouvel état reprend la place, les réglages et les choix du
  précédent, jamais ses fichiers ; il s'enregistre au premier geste (Claude). Rien ne se supprime depuis l'app.
- **Un arrêt ne fait perdre aucune vente** (Joseph, 31/12/2026, 16 h 10) : « on enlève les réfs qui ne marchent pas, donc 0 % des ventes d'un
  produit arrêté sont perdues » ; ses voisines les reprennent. Le gain vient des ajouts, qui représentent mieux l'unité de besoin : CA gagné en
  euros et en pourcentage à chaque étage. Un remplaçant reprend les ventes de l'ancien, rien n'est compté deux fois.
- **Spiritueux en rayon** (Joseph, 30/12/2026) : 1 bouteille par petite référence, 6 pour celles qui tournent bien, dans la
  limite de 3 mois de ventes.
- **Références par famille** (Joseph, 30/12/2026) : le nombre de références en stock se voit par famille et par unité de besoin,
  dans Mes fichiers dès le dépôt du stock, et dans Ma gamme.
- **Magasin d'exemple** : les données d'un vrai magasin, sans jamais son nom. Il s'ouvre par « Voir un exemple » et se
  quitte par un bouton toujours à l'écran (Joseph, 30/12/2026). Elles vivent en base, jamais dans le dépôt public.
- Une partie à part, à côté des Simulateurs (lecture faite de la demande du 29/12/2026, à confirmer).

## Marché extérieur et concurrence

- **Prospection par communes** (Joseph, 16/12/2026) : on ne prospecte pas sur le terrain des autres V and B (Bordeaux,
  par exemple). Les communes du rayon se cochent une à une ; l'app propose d'office celles dont le centre est plus proche
  de ce magasin que de tout autre V and B, et signale les autres (« plus proche de… »). Le repérage ne cherche que dans
  les communes cochées. Pas de zone imposée par le Directeur ou le RR : chacun peut corriger.
- **Clubs sportifs et salles de sport** (Joseph, 16/12/2026) : salles de remise en forme (Basic Fit…), padel, five,
  tennis, escalade, à part des associations. Partenariats proposés : remise aux adhérents sur présentation de leur carte,
  affichage croisé, lots pour les tournois, nos fûts et une tireuse au bar du club, soirée de fin de tournoi. Adhérents et
  tournois par an se saisissent (aucune source publique).
- **Export de la prospection** (Joseph, 16/12/2026) : PDF en A4 paysage, la matrice qui situe chaque cible, puis le plan
  d'action et les communes prospectées ; fiche vierge pour noter les cibles à la main en visite.
- **Cibles à lancer plus tard, notes des cibles** (Joseph, 29/12/2026) : une cible à fort potentiel qu'on ne contacte pas
  maintenant reçoit le mois où l'on commence à la travailler ; elle reste dans le plan, à part, jusqu'à ce mois. Chaque
  cible a ses notes datées (auteur, date), pour ce qui se fait hors des actions ; une note se retire par son auteur ou
  par le Directeur. Même accès que le reste de la prospection (équipe et franchisé).
- **Gros sites jamais oubliés, enseigne de la société** (Joseph, 28/12/2026, Leclerc d'Avranches absent) : l'Annuaire
  ne classe pas par effectif et la lecture s'arrête à 200 entreprises par recherche. Les entreprises se cherchent donc par
  paquets, les plus grosses d'abord (100 salariés et plus, 50 à 99, puis le reste). L'enseigne déclarée sur un site
  (« E.Leclerc ») vaut pour tous les sites de la société, et le nom cherché porte aussi sur la raison sociale et les
  enseignes, points et accents ignorés.
- **Dirigeant et coordonnées des cibles** (Joseph, 29/12/2026) : le dirigeant vient de l'Annuaire des entreprises
  (président, gérant, directeur général ; une personne avant une holding). Aucune source ouverte ne publie téléphone ni
  e-mail : ils se saisissent sur la cible, aidés de deux recherches web toutes prêtes. Pas d'API payante (Pappers…).
- **Chiffres du site, pas du groupe** (Joseph, 08/12/2026) : le CA publié dans l'Annuaire des entreprises couvre toute
  l'entreprise. Il ne vaut pour le site que si l'entreprise n'a qu'un établissement ouvert ; sinon il est affiché
  « toute l'entreprise, N sites » et ne sert ni au tri ni au conseil. L'équipe saisit les salariés et le CA du site ; pour
  une association, ses licenciés ou adhérents et son nombre d'événements par an (aucune source publique par club).
- **Analyse de la concurrence** (Joseph, 08/12/2026) : quatre familles, grande distribution, caves indépendantes, caves
  en réseau (My Beers, La Cervoiserie, La Vignery, Nicolas…) et bars. Un bar peut être complémentaire (bar de nuit plus
  cher : on fait le before chez V and B). CA d'un concurrent par ordre de préférence : saisi, CA moyen d'une boutique de
  son enseigne (jamais celui du groupe), publié (un seul établissement), estimé (effectif du site × CA par salarié de la
  famille, repère réglé par le Directeur). Événements et soirées des concurrents non suivis : aucune source automatique.
- **Relevés de prix** (Joseph, 10/12/2026) : prix TTC en rayon, chez le concurrent et chez V and B le même jour.
  Écart = (prix concurrent − prix V and B) ÷ prix V and B ; rouge s'il est moins cher de 5 % ou plus, orange s'il est un
  peu moins cher, vert sinon. Indice prix d'un concurrent = moyenne des écarts sur le dernier relevé de chaque produit,
  hors promotions et hors relevés de plus de 6 mois (à refaire). L'indice donne la note « prix » de la menace : 5 à −10 %
  ou moins, 4 à −5 %, 3 sous 0, 2 sous +5 %, 1 au-delà. Panier de référence commun (10 à 15 produits, marque et format
  précisés par le Directeur) pour comparer les magasins ; proposition de départ de 12 produits à préciser. Équipe seule.
  Note Google écartée (clé payante). Réservée à l'équipe, comme l'ancien bloc.
- **Concurrence et Prospection du franchisé sur place** (Joseph, 31/12/2026) : depuis son menu, elles s'ouvrent sur leur
  propre page, sans renvoi vers la fiche du magasin (« pas user friendly, même si ça arrive au même endroit »). Avec
  plusieurs magasins, il choisit le magasin par une puce en tête de page.
- **Concurrence depuis le menu, un magasin au choix** (Joseph, 30/12/2026) : comme la Prospection, la page Concurrence de
  l'équipe s'ouvre sur un magasin choisi (dernier choix gardé), avec la même saisie que l'onglet de la fiche (concurrents,
  notes, relevés de prix). Les rapports du réseau viennent après, en onglets.
- **Concurrence ouverte au franchisé** (Joseph, 30/12/2026) : le franchisé a l'onglet Concurrence de son magasin, comme
  l'équipe : il suit ses concurrents, les note, relève leurs prix, garde l'historique et ajoute ses ripostes à ses
  tâches. Les relevés faits chez une **enseigne connue** (caves et bars en réseau de la liste du Directeur) profitent à
  tout le réseau : chacun, franchisé compris, voit le prix médian de l'enseigne dans la région de son magasin et en
  France (relevés de 6 mois au plus, hors promotions), face à son propre prix V and B. Ce partage ne dit jamais quel
  magasin a relevé, ni son prix V and B, ni le nom ou l'adresse du point de vente relevé. Les caves indépendantes, la
  grande distribution et les bars sans enseigne restent au magasin qui les suit. Le Directeur peut fermer la page au
  franchisé dans Utilisateurs › Droits (l'onglet de sa fiche part avec).
- **Repères de la concurrence dans les Paramètres** (Joseph, 11/12/2026) : l'onglet « Repères » de la page Concurrence
  disparaît. Le CA moyen par salarié, le CA moyen des enseignes et le panier de référence se règlent dans Paramètres ›
  Réglages › Concurrence (Directeur), chacun avec son propre enregistrement ; une enseigne sans CA moyen y est signalée
  « à renseigner ». L'équipe garde la lecture : CA moyen en colonne dans l'onglet Enseignes, panier suivi dans l'onglet
  Prix (magasins qui l'ont relevé, concurrent moins cher, écart moyen, dernier relevé). Le panier se range par univers :
  la cave, le bar (surtout la pression) et l'extérieur (le prix du fût de 30 l le moins cher), 15 produits au plus par
  univers. Chaque produit porte un prix de vente **conseillé** V and B (jamais imposé : le franchisé reste libre de ses
  prix) ; un relevé reprend le dernier prix V and B connu du magasin, sinon ce prix conseillé, toujours corrigeable.
- **Enseignes proposées et leur CA moyen** (Joseph, 08/12/2026) : 14 réseaux de caves, caves-bars et bars à bières
  (dont Chope et Compagnie, Orge & Houblon, Beer's Corner, Inter Caves, Nysa, Le Repaire de Bacchus), chacun avec un CA
  moyen d'une boutique et sa source : « annoncé » (CA potentiel affiché par l'enseigne, souvent optimiste) ou
  « estimation » (CA du réseau ÷ boutiques). Les repères déjà enregistrés gardent la main : un CA saisi par le Directeur
  n'est jamais remplacé, les nouvelles enseignes s'ajoutent, une enseigne retirée ne revient pas.

## Écrans

- PC d'abord (menu latéral, tableaux complets), téléphone soigné (barre basse, zones tactiles ≥ 48 px).
- Aucun texte sous 12 px, aucune explication de l'outil affichée d'office : l'aide passe par l'icône (i).
- Aucune erreur technique à l'écran : un message humain, un état vide qui propose l'action.
- Couleurs et polices de la charte V and B (`src/theme/theme.ts`), icônes `@mui/icons-material`, pas d'emojis.
- Statuts : 4 tons (rouge Agir, orange Surveiller, vert Bon, gris Neutre) et un lexique fermé (`LEXIQUE_STATUTS`).
- **L'action terrain d'abord** (25/11/2026) : ce qui se suit au quotidien, ce sont les visites, les comptes rendus,
  les tâches et le carnet. Le chiffre d'affaires, le budget (annuel) et le prévisionnel relèvent du pilotage : ils
  restent dans leurs pages et ne remontent ni en notification, ni dans « Mon point du jour », ni dans « Aujourd'hui ».
- **« Mon point du jour » et « Aujourd'hui »** : ma journée (visites d'aujourd'hui et de demain), puis comptes rendus
  (visites jamais closes, comptes rendus à écrire, signatures), tâches (en retard, bloquées, dues dans la semaine),
  carnet (alertes que personne n'a prises, mentions sans réponse), magasins à visiter (à préparer, pas vus au-delà du
  délai de leur case). Cinq lignes par famille, une famille vide n'apparaît pas. Le Coach voit chaque ligne ; le RR et
  le Directeur voient les leurs une par une, et une ligne par personne pour celles de leur équipe.
- **Compteurs du menu** (29/11/2026) : un seul compteur par entrée, qui dit ce qui attend et jamais un total. Tâches :
  mes tâches en retard ou nouvelles ; Visites : magasins pas vus dans le délai de leur case ; Carnet : notes (alertes
  et points à surveiller) encore ouvertes. Visites et Carnet suivent le périmètre choisi dans le menu.
- **Menu PC** (29/11/2026) : les compteurs se lisent en bout de ligne ; les rubriques Siège et Réglages sont repliées
  (ouvertes d'un clic, ou d'elles-mêmes quand la page ouverte en fait partie) pour que le menu tienne sans défiler.
- **Rubrique Réseau du menu** (29/12/2026) : Magasins, Santé du parc, Visites, Carnet. Les Déploiements sont un onglet de
  la Santé du parc (Nine box, Évaluer, Déploiements ; Chantiers et Par magasin en dessous) ; l'Évolution du parc est un
  onglet des Magasins (Le parc, Ouvertures et reprises en dessous), seulement pour qui voit tout le réseau.
- **Recherche (Ctrl K)** : elle trouve et elle agit. Un geste et un magasin tapés ensemble (« visite agde », « tache
  manosque », « carnet sete », « budget sete », « chiffres sete ») proposent directement ce geste sur ce magasin.
- **Recherche du franchisé** (29/12/2026) : la même barre (Ctrl K sur PC, en tête sur téléphone), limitée à son domaine :
  ses magasins, les pages de son espace, les simulateurs, ses tâches, ses comptes rendus de visite et d'échange, ses
  simulations enregistrées et ses cibles de prospection. Elle ne lit que ce que la base lui renvoie déjà (jamais un autre
  magasin, le carnet ni les médianes) ; ni actions ni messages. Ses tâches ouvrent sa liste filtrée, celles des autres
  l'onglet Tâches du magasin.
- **Recherche dans les actualités** (09/12/2026) : en tête du fil de l'Accueil, équipe et franchisé. Par mots-clés,
  sans accents ni majuscules, chaque mot doit se retrouver (titre, texte, auteur, magasin, type de publication) ; elle
  porte sur tout l'historique (communications, campagnes, bonnes pratiques, comptes rendus), à la une comprises, et se
  combine au filtre par type. Chacun ne retrouve que ce que son fil lui montre déjà.
- **Barre du bas sur téléphone** : Accueil, Magasins, Visites, Carnet, Tâches pour l'équipe ; l'Agenda est dans le menu
  du compte. Le franchisé a sa propre barre.

Le détail des règles d'interface et de code est dans [CLAUDE.md](../CLAUDE.md) et [architecture.md](architecture.md).
