// Textes des icônes d'aide (lot 25), tous ici pour être relus d'un coup. Trois lignes par sujet : ce que c'est, comment le
// remplir, comment il entre dans le calcul. L'aide ne s'affiche qu'à la demande, derrière l'icône.
export interface TexteAide { titre: string; quoi: string; remplir?: string; calcul: string }

export const AIDE = {
  tickets: {
    titre: 'Évolution du nombre de tickets',
    quoi: 'La hausse ou la baisse du nombre de passages en caisse sur l’année, face au rythme actuel du magasin.',
    remplir: 'En pourcentage. Sans saisie, la valeur proposée par le siège pour l’ancienneté du magasin s’applique. Monte-la si une action fera venir plus de clients : animation, communication, nouveau quartier.',
    calcul: 'CA de l’univers = base × (1 + tickets) × (1 + panier).',
  },
  panier: {
    titre: 'Évolution du panier moyen',
    quoi: 'La hausse ou la baisse du montant moyen d’un ticket, TTC.',
    remplir: 'En pourcentage. Elle comprend la hausse des prix proposée par le siège et ce qu’apporte la vente additionnelle.',
    calcul: 'CA de l’univers = base × (1 + tickets) × (1 + panier).',
  },
  mix: {
    titre: 'Part de la famille dans son univers',
    quoi: 'Le poids de la famille dans le CA de la Cave ou du Bar.',
    remplir: 'Laisse vide pour garder la part actuelle. Change-la si tu développes une famille (mise en avant, plus de linéaire) : les familles laissées vides se partagent le reste.',
    calcul: 'Elle ne change pas le CA de l’univers, seulement la marge : une famille mieux margée qui pèse plus fait monter la marge.',
  },
  evolution: {
    titre: 'Évolution du CA de la famille',
    quoi: 'Pour un univers sans tickets, comme l’Extérieur : la hausse ou la baisse du CA de la famille.',
    remplir: 'En pourcentage, face au CA attendu cette année.',
    calcul: 'CA de la famille = CA attendu × (1 + évolution).',
  },
  univers: {
    titre: 'Évolution du CA par univers',
    quoi: 'L’évolution du CA d’un univers sans tickets, comme l’Extérieur.',
    remplir: 'En pourcentage.',
    calcul: 'Elle s’applique à chaque famille de l’univers qui n’a pas sa propre évolution.',
  },
  marge: {
    titre: 'Marge visée',
    quoi: 'Le taux de marge théorique de la famille, d’après ses prix de vente et d’achat.',
    remplir: 'En pourcentage du CA HT. Sans saisie, celui constaté en caisse.',
    calcul: 'Marge de la famille = CA × (marge visée − démarque).',
  },
  margeUnivers: {
    titre: 'Marge visée de l’univers',
    quoi: 'La moyenne des marges visées des familles de l’univers, pondérée par leur CA.',
    remplir: 'En pourcentage du CA HT. Une saisie décale chaque famille du même nombre de points : l’écart entre familles reste. Pour régler une famille seule, ouvre le détail par famille.',
    calcul: 'Marge de l’univers = somme des familles de CA × (marge visée − démarque).',
  },
  demarqueUnivers: {
    titre: 'Démarque de l’univers',
    quoi: 'Ce qui se perd entre la marge théorique et la marge réelle sur tout l’univers : casse, vol, offerts, erreurs de prix.',
    remplir: 'En pourcentage du CA. La valeur saisie s’applique à chaque famille de l’univers ; le détail par famille permet d’en régler une à part.',
    calcul: 'Marge de la famille = CA × (marge visée − démarque).',
  },
  demarque: {
    titre: 'Démarque',
    quoi: 'Ce qui se perd entre la marge théorique et la marge réelle : casse, vol, offerts, erreurs de prix.',
    remplir: 'En pourcentage du CA de la famille. Repère : l’écart entre la marge de caisse et la marge des comptes.',
    calcul: 'Marge de la famille = CA × (marge visée − démarque).',
  },
  hausseSalaires: {
    titre: 'Hausse des salaires',
    quoi: 'La hausse des salaires de l’équipe sur l’année.',
    remplir: 'En pourcentage : hausse du SMIC et augmentations prévues.',
    calcul: 'Appliquée à chaque salaire de l’équipe ; les charges et la réduction de cotisations sont recalculées personne par personne.',
  },
  inflationFrais: {
    titre: 'Inflation des frais',
    quoi: 'La hausse des frais saisis en euros : loyer, assurances, honoraires…',
    remplir: 'En pourcentage.',
    calcul: 'Frais de l’année × (1 + inflation). Les frais en pourcentage du CA, la redevance et la publicité suivent le CA.',
  },
  base: {
    titre: 'Base du CA',
    quoi: 'Le point de départ du budget : le CA attendu cette année, ou le rythme des 4 derniers mois s’il montre une tendance nette.',
    calcul: 'Rythme = CA des 4 derniers mois ÷ leur poids dans l’année. Retenu d’office si l’écart au CA attendu reste sous 15 %, au-delà sur décision du Directeur de réseau. Nombre de mois et seuil : Paramètres réseau, Règles de calcul (valeurs par défaut citées).',
  },
  tempsForts: {
    titre: 'Temps forts',
    quoi: 'Les événements qui font un CA à part : salons, marchés de Noël, soirées, opérations commerciales.',
    remplir: 'Pour chacun : le CA de l’an passé, le CA prévu, les autres charges et le mois où les achats sont payés. Les extras de personnel se saisissent dans Équipe.',
    calcul: 'Le CA de l’an passé sort de la base pour ne pas être compté deux fois ; le CA prévu s’ajoute dans son mois, avec ses charges.',
  },
  ajustements: {
    titre: 'Clients extérieurs gagnés ou perdus',
    quoi: 'Un client qui arrive ou qui part face à l’an passé : comité d’entreprise, association, restaurant, marché.',
    remplir: 'Son CA HT de l’an passé et celui attendu cette année, sur les mois où il achète. Un client gagné a 0 l’an passé, un client perdu 0 cette année.',
    calcul: 'L’écart des deux CA s’ajoute au CA des mois concernés, à parts égales, ou s’en retire.',
  },
  saisonnalite: {
    titre: 'Saisonnalité',
    quoi: 'La part de chaque mois dans le CA de l’année.',
    remplir: 'Sans saisie, celle de l’an passé. Change un mois qui sera différent : fermeture, nouvel événement.',
    calcul: 'Les parts sont ramenées à 100 % ; le CA de l’année est réparti selon elles.',
  },
  travaux: {
    titre: 'Travaux',
    quoi: 'Une fermeture ou une activité réduite pendant des travaux, et le gain de CA attendu après.',
    remplir: 'L’activité de chaque mois touché, le gain après réouverture, le montant investi et sa durée d’amortissement.',
    calcul: 'CA de chaque mois × part ouverte ; l’investissement s’amortit à partir de la réouverture.',
  },
  tresorerie: {
    titre: 'Trésorerie',
    quoi: 'Le solde bancaire prévu mois par mois.',
    remplir: 'Saisis le solde prévu au 1er janvier.',
    calcul: 'Chaque mois : ventes encaissées TTC − fournisseurs, personnel, frais, TVA, emprunts. Les délais de paiement sont fixés par le siège.',
  },
  versions: {
    titre: 'Versions du budget',
    quoi: 'Des copies du budget enregistrées sous un nom : prudente, ambitieuse, avec un vendeur de plus…',
    remplir: 'Enregistre le budget tel qu’il est, change des hypothèses, puis enregistre une autre version. « Reprendre » remet les hypothèses d’une version dans le budget en cours, sans l’enregistrer.',
    calcul: 'Chaque version se recalcule avec les cibles du siège d’aujourd’hui, et avec l’équipe et les frais du jour où elle a été enregistrée. Les écarts sont donnés face au budget en cours.',
  },
  leviers: {
    titre: 'Leviers commerciaux',
    quoi: 'Ce que rapporteraient sur un an plus de clients, un panier plus fort ou un mix mieux margé, Cave, Bar et Extérieur séparés.',
    remplir: 'Tickets en pourcentage, panier en euros TTC par ticket ; pour l’Extérieur, qui n’a pas de tickets, le CA en plus en pourcentage ; mix en points de taux de marge. Rien n’est enregistré : « En faire une action » met le levier au plan d’action.',
    calcul: 'CA de l’univers × (1 + tickets) × (1 + euros de panier ÷ panier TTC) ; marge au taux de l’univers plus les points de mix ; redevance et publicité suivent le CA, l’équipe et les frais ne bougent pas.',
  },
  ficheVisite: {
    titre: 'Fiche de visite',
    quoi: 'Une page A4 à imprimer avant la visite : les chiffres à date, les alertes, le plan d’action et les trois sujets à aborder.',
    calcul: 'Les sujets sont classés par la marge en jeu depuis le 1er janvier : CA manquant face au budget, points de marge perdus, tickets perdus au panier de l’an dernier, euros de panier perdus sur les tickets de l’année.',
  },
  economie: {
    titre: 'Économie du franchisé',
    quoi: 'Le CA à partir duquel le magasin gagne de l’argent (point mort), la marge de sécurité au-dessus, la rémunération du gérant et ce qu’il reste après les emprunts.',
    remplir: 'Rémunération visée : charges comprises, par an. Rien n’est enregistré.',
    calcul: 'Coûts variables : achats, redevance, publicité et frais en part du CA. Tout le reste jusqu’au résultat avant impôt est fixe. Point mort = coûts fixes ÷ taux de marge sur coûts variables. Reste disponible = capacité d’autofinancement − capital remboursé.',
  },
  familles: {
    titre: 'Familles face au réseau',
    quoi: 'Le poids de chaque famille dans le CA de son univers et sa marge, face à la médiane des magasins qui ont cet univers. Une famille absente compte pour 0 %.',
    calcul: 'Potentiel : si le magasin pèse moins que la médiane sur une famille mieux margée que le reste de l’univers, (poids médian − poids) × CA de l’univers × (taux de la famille − taux du reste). CA réalisé de l’année en cours.',
  },
  semaine: {
    titre: 'Ma semaine',
    quoi: 'Les magasins à appeler cette semaine, le plus de marge en jeu d’abord. Les filtres Coach, Responsable Régional et groupe s’appliquent.',
    remplir: 'Un magasin est à appeler s’il a une alerte, une action en retard ou au moins 1 000 € de marge en jeu depuis janvier. Les autres sont dans les clous, repliés.',
    calcul: 'Marge en jeu : la somme des trois sujets de la fiche de visite (CA sous le budget, points de marge perdus, tickets et panier en baisse face à l’an dernier).',
  },
  pointsAttention: {
    titre: 'Points d’attention',
    quoi: 'Ce qu’un budget ne devrait pas laisser passer sans un mot : trésorerie sous zéro, EBE négatif, marge sous la proposition du siège, % FP hors de la fourchette, échéances au-dessus de la capacité d’autofinancement, CA très au-dessus de l’atterrissage.',
    calcul: 'Seuils réglés par le Directeur dans Paramètres, règles de calcul. Un point qui reste se justifie en une phrase avant l’envoi au siège ; la phrase est gardée dans les commentaires du budget.',
  },
  causesEcarts: {
    titre: 'Causes des écarts du mois',
    quoi: 'À la clôture du mois, chaque écart au-delà du seuil d’alerte reçoit une cause et, si besoin, une phrase.',
    calcul: 'CA du mois sous le budget du mois de plus du seuil d’alerte (5 % par défaut) ; taux de marge du mois sous celui du même mois l’an dernier de plus du seuil (1 point par défaut).',
  },
  ecartExplique: {
    titre: 'D’où vient l’écart au budget',
    quoi: 'L’écart de CA et de marge à date, découpé en ce qui l’explique.',
    calcul: 'Cave et Bar : effet tickets = CA budgété × (tickets réels ÷ tickets budgétés − 1), le reste est l’effet du panier. Autres univers : écart de CA. Marge : effet du CA = écart de CA × taux budgété ; effet du taux = marge réelle − CA réel × taux budgété.',
  },
  objectifEbe: {
    titre: 'Objectif d’EBE',
    quoi: 'Ce qu’il faudrait, un levier à la fois, pour atteindre l’EBE visé.',
    remplir: 'Tape l’EBE visé en euros. « Appliquer » reporte la valeur dans les hypothèses, à enregistrer ensuite.',
    calcul: 'Pour chaque levier, la valeur qui donne l’EBE visé sur le budget complet (marge, redevance, frais, équipe). Masse salariale : un euro de moins, c’est un euro d’EBE en plus.',
  },
  objectifsMois: {
    titre: 'Objectifs du mois',
    quoi: 'Le budget du mois traduit pour l’équipe : clients par jour et panier moyen visés, Cave et Bar séparés, face au même mois de l’an dernier.',
    remplir: 'Choisis le mois et corrige les jours d’ouverture si le magasin ferme un autre jour que le dimanche.',
    calcul: 'Clients du mois = CA HT du budget × (1 + TVA moyenne) ÷ panier visé ; par jour = ÷ jours d’ouverture. Un euro de plus par client = nombre de clients du mois.',
  },
  extras: {
    titre: 'Extras',
    quoi: 'Les heures faites par des extras sur l’année, comme un poste de l’équipe : renforts du samedi, de décembre, des temps forts.',
    remplir: 'Les heures moyennes d’extras par semaine ou par mois, toutes personnes confondues, et le taux horaire brut, congés payés compris. Arrivée et départ pour une saison seulement.',
    calcul: 'Brut du mois = heures moyennes du mois × taux horaire. Charges au taux de la catégorie, moins la réduction générale calculée sur le taux horaire. Les heures comptent dans le CA par heure travaillée.',
  },

  // Lot 32 : comment se calcule chaque chiffre (picto (i) à côté du chiffre, Joseph 29/10/2026)
  achatsConsommes: {
    titre: 'Achats consommés',
    quoi: 'Le coût d’achat HT des marchandises vendues sur la période.',
    calcul: 'Budget : CA × (1 − marge visée de chaque famille), démarque comprise. Réel : achats − variation de stock.',
  },
  margeCommerciale: {
    titre: 'Marge commerciale',
    quoi: 'Ce que rapportent les ventes une fois les marchandises payées, avant tous les frais.',
    calcul: 'CA HT − achats consommés. Budget : somme des familles de CA × (marge visée − démarque). Taux = marge ÷ CA.',
  },
  margeTheorique: {
    titre: 'Marge théorique',
    quoi: 'La marge calculée par la caisse sur les prix d’achat en fiche, sans la casse, le vol ni les offerts.',
    calcul: 'Somme des marges HT de la caisse ÷ CA HT des familles dont la marge est connue.',
  },
  margeReelle: {
    titre: 'Marge réelle',
    quoi: 'La marge tirée des chiffres du comptable, démarque comprise.',
    calcul: 'CA de la caisse − (achats − variation de stock). L’écart avec la marge théorique de la caisse est la démarque constatée.',
  },
  publiciteRedevance: {
    titre: 'Redevance et publicité',
    quoi: 'Les contributions dues à la franchise, facturées sur le CA du mois.',
    calcul: 'CA HT × 2 % pour la redevance et × 1 % pour la publicité (taux réglés dans Paramètres réseau).',
  },
  demarqueConsignes: {
    titre: 'Démarque de consignes',
    quoi: 'Les consignes (fûts, caisses, gaz) payées aux fournisseurs et jamais remboursées : vides perdus ou cassés.',
    calcul: 'Achats de l’univers × taux de consigne × démarque de consignes (Paramètres réseau), répartie selon le CA du mois.',
  },
  fraisPersonnel: {
    titre: 'Frais de personnel',
    quoi: 'Le coût de l’équipe : salaires bruts, charges patronales et rémunération du gérant.',
    calcul: 'Pour chaque poste : brut × (1 + taux de charges de sa catégorie) − réduction générale, plus les primes. Hausse des salaires appliquée au brut.',
  },
  ebe: {
    titre: 'Excédent brut d’exploitation (EBE)',
    quoi: 'Ce que gagne l’activité du magasin, avant amortissements, intérêts et impôt.',
    calcul: 'Marge commerciale − charges externes (redevance et publicité comprises) − impôts et taxes − frais de personnel.',
  },
  ebeReel: {
    titre: 'EBE réel',
    quoi: 'L’EBE tiré des quadrimestres du comptable.',
    calcul: 'CA de la caisse − (achats − variation de stock) − charges externes − impôts et taxes − personnel, cumulés depuis janvier.',
  },
  amortissements: {
    titre: 'Dotations aux amortissements',
    quoi: 'La part de l’année des investissements passés et des travaux prévus.',
    calcul: 'Amortissements saisis dans les frais + investissement des travaux ÷ durée d’amortissement, à partir de leur mois.',
  },
  resultatExploitation: {
    titre: 'Résultat d’exploitation',
    quoi: 'Le résultat de l’activité une fois les investissements comptés.',
    calcul: 'EBE − dotations aux amortissements.',
  },
  impotSocietes: {
    titre: 'Impôt sur les sociétés',
    quoi: 'L’impôt dû sur le résultat de l’année.',
    calcul: '(Résultat avant impôt − déficit reportable) × 15 % jusqu’à 42 500 €, 25 % au-delà (taux réglés dans Paramètres réseau). Zéro si le résultat est négatif. Chaque mois en porte une part, au prorata de son résultat avant impôt.',
  },
  capitalRembourse: {
    titre: 'Capital des emprunts remboursé',
    quoi: 'La part des échéances d’emprunt qui rembourse la dette. Ce n’est pas une charge : elle ne baisse pas le résultat, mais elle sort de la banque.',
    calcul: 'Capital remboursé sur l’année (saisi dans les frais, avec les emprunts) ÷ 12.',
  },
  amortissementsReintegres: {
    titre: 'Amortissements réintégrés',
    quoi: 'Les amortissements baissent le résultat sans sortir d’argent : on les rajoute pour passer du résultat à la trésorerie.',
    calcul: 'Dotations aux amortissements de l’année ÷ 12.',
  },
  chargesEvenements: {
    titre: 'Charges des événements',
    quoi: 'Les charges propres aux temps forts (animation, location, sécurité…), saisies avec chaque événement.',
    calcul: 'Autres charges de chaque temps fort, au mois de l’événement.',
  },
  resultatNet: {
    titre: 'Résultat net',
    quoi: 'Ce qui reste de l’année une fois tout payé, impôt compris.',
    calcul: 'Résultat d’exploitation − intérêts des emprunts − impôt sur les sociétés.',
  },
  tresorerieDegagee: {
    titre: 'Trésorerie dégagée après emprunts',
    quoi: 'L’argent que l’activité de l’année laisse en banque, emprunts remboursés.',
    calcul: 'Résultat net + amortissements (qui ne sortent pas de la banque) − capital des emprunts remboursé.',
  },
  productivite: {
    titre: 'CA par heure travaillée',
    quoi: 'La productivité de l’équipe : ce que rapporte une heure de présence.',
    calcul: 'CA HT ÷ heures travaillées de l’équipe (heures par semaine de chaque poste, extras compris). Sur l’année : CA total ÷ heures totales.',
  },
  pctFP: {
    titre: '% FP (frais de personnel)',
    quoi: 'La part du chiffre d’affaires consacrée à l’équipe. Plus il est bas, plus l’équipe est productive.',
    calcul: 'Frais de personnel (gérant compris) ÷ CA HT. Sur le réel : masse salariale de l’équipe des mois réalisés ÷ CA HT des mêmes mois.',
  },
  personnelMois: {
    titre: 'Frais de personnel mois par mois',
    quoi: 'Chaque mois, ce que coûte l’équipe et les heures faites, face au budget : on voit tout de suite le mois qui dérape.',
    remplir: 'Saisir le réel : frais de personnel chargés du mois (salaires bruts, charges, primes, extras, comme sur le journal de paie ou la déclaration sociale) et heures payées. Le CA vient de la caisse.',
    calcul: 'Prévu : budget de l’année (équipe, hausses, congés payés, réduction générale ; heures = CA ÷ CA par heure du budget). % FP = frais ÷ CA HT. Le cumul ne prend que les mois où le réel est saisi, et le budget des mêmes mois pour cible.',
  },
  fpMarge: {
    titre: 'Frais de personnel ÷ marge',
    quoi: 'La part de la marge qui paie l’équipe : ce qui reste sert à payer le loyer, les frais et à dégager l’EBE.',
    calcul: 'Frais de personnel ÷ marge HT de la caisse, sur les mois où la marge est connue pour toutes les familles. Cible : le même ratio au budget.',
  },
  postesCommuns: {
    titre: 'Postes communs',
    quoi: 'Une personne qui travaille pour plusieurs magasins du même franchisé (gérant multisite, responsable administratif). Son coût se répartit entre eux.',
    remplir: 'Poste, catégorie, heures, brut, dates, puis les magasins et la répartition : au prorata du CA prévu de chaque mois, ou par clés en %.',
    calcul: 'Coût chargé calculé comme un poste de l’équipe (charges, réduction générale, congés payés), le même au prévu et au réel : les frais saisis par magasin ne le comprennent pas. Clés ramenées à 100 %.',
  },
  masseChargee: {
    titre: 'Masse salariale chargée',
    quoi: 'Le coût complet de l’équipe sur l’année.',
    calcul: 'Somme des postes : brut annuel + charges patronales − réduction générale + primes chargées + provision des congés payés (taux réglé dans les Paramètres réseau, sur le salaire de base des salariés, chargée ; ni gérant TNS, ni extras). L’année du budget reprend l’équipe avec la hausse des salaires.',
  },
  congesPayes: {
    titre: 'Congés payés',
    quoi: 'Le coût des congés acquis par les salariés : environ un dixième de leur salaire, provisionné chaque mois.',
    calcul: 'Salaire de base du mois × taux des congés payés × (1 + charges patronales − réduction générale). Ni le gérant TNS, ni les extras (congés compris dans leur taux horaire), ni les primes.',
  },
  chargesPatronales: {
    titre: 'Charges patronales',
    quoi: 'Le taux de charges réellement payé par l’employeur, réduction générale déduite.',
    calcul: '(Charges patronales − réduction générale) ÷ brut. La réduction se calcule salarié par salarié selon son salaire face au SMIC.',
  },
  etp: {
    titre: 'Équivalents temps plein',
    quoi: 'L’équipe ramenée à des postes à 35 heures sur toute l’année.',
    calcul: 'Pour chaque poste : heures par semaine ÷ 35 × mois de présence ÷ 12.',
  },
  pointMort: {
    titre: 'Point mort',
    quoi: 'Le CA de l’année à partir duquel le magasin ne perd plus d’argent.',
    calcul: 'Coûts fixes ÷ taux de marge sur coûts variables. Variables : achats, redevance, publicité, frais en % du CA ; fixes : tout le reste jusqu’au résultat avant impôt.',
  },
  margeSecurite: {
    titre: 'Marge de sécurité',
    quoi: 'De combien le CA peut baisser avant d’atteindre le point mort.',
    calcul: '(CA − point mort) ÷ CA.',
  },
  gerant: {
    titre: 'Rémunération du gérant',
    quoi: 'Ce que coûte le gérant au magasin sur l’année.',
    calcul: 'Postes « gérant non salarié » de l’équipe, cotisations comprises ; sinon la rémunération de gérance des frais.',
  },
  resteDisponible: {
    titre: 'Reste disponible',
    quoi: 'L’argent laissé par l’année une fois les emprunts remboursés : pour investir, rembourser le compte courant ou se verser plus.',
    calcul: 'Résultat net + amortissements − capital des emprunts remboursé.',
  },
  tresorerieFin: {
    titre: 'Trésorerie de fin d’année',
    quoi: 'Le solde en banque attendu fin décembre.',
    calcul: 'Trésorerie au 1er janvier + encaissements − décaissements de chaque mois, TVA et délais de paiement compris.',
  },
  pointBas: {
    titre: 'Point bas',
    quoi: 'Le mois où la banque descend le plus bas : c’est lui qui dit s’il faut un découvert ou un financement.',
    calcul: 'Plus petite trésorerie de fin de mois de l’année.',
  },
  bfr: {
    titre: 'Besoin en fonds de roulement',
    quoi: 'L’argent immobilisé par l’exploitation au 31 décembre : ce que le magasin a payé d’avance (stock, consignes) moins ce qu’il doit encore (fournisseurs, TVA, cotisations, redevance). Négatif : l’exploitation finance la trésorerie.',
    calcul: 'Stock cible de fin décembre (achats HT des ventes de janvier et des mois suivants : mois de stock de la Cave, du Bar et de l’Extérieur réglés dans les Paramètres réseau) + consignes pas encore remboursées − achats TTC pas encore payés (délai des fournisseurs) − TVA due − cotisations de décembre − redevance et publicité dues. Les ventes sont encaissées le mois même.',
  },
  consignesAvancees: {
    titre: 'Consignes avancées aux fournisseurs',
    quoi: 'L’argent bloqué chez les fournisseurs en consignes pas encore remboursées : une part du besoin en fonds de roulement.',
    calcul: 'Consignes payées avec les achats et pas encore remboursées, en moyenne des fins de mois. Remboursement après l’écoulement du fût et le délai réglés dans Paramètres réseau.',
  },
  encaissements: {
    titre: 'Encaissements des ventes',
    quoi: 'L’argent des ventes qui arrive en banque.',
    calcul: 'CA HT × (1 + TVA moyenne des ventes), encaissé le mois de la vente.',
  },
  fournisseurs: {
    titre: 'Fournisseurs de marchandises',
    quoi: 'Le paiement des achats de marchandises.',
    calcul: 'Achats HT × (1 + TVA des achats). Cave et Bar : livrés et facturés un mois avant la vente, payés à 30 jours fin de mois, donc le mois de la vente (réglages dans Paramètres réseau) ; certains achats payés à l’avance (Extérieur, opérations du réseau).',
  },
  fraisTreso: {
    titre: 'Frais, redevance et publicité',
    quoi: 'Le paiement des frais du magasin et des contributions à la franchise.',
    calcul: 'Frais du mois avec leur TVA (sauf banque, assurances, impôts et taxes) ; redevance et publicité payées selon leur délai.',
  },
  salairesTreso: {
    titre: 'Salaires et cotisations',
    quoi: 'Ce qui sort de la banque pour l’équipe.',
    calcul: 'Coût du personnel du mois, dont une part (cotisations) payée le mois suivant, selon Paramètres réseau.',
  },
  tvaTreso: {
    titre: 'TVA reversée',
    quoi: 'La TVA encaissée sur les ventes moins celle payée sur les achats et les frais.',
    calcul: 'TVA collectée sur les ventes du mois − TVA déductible sur les achats livrés et les frais du mois, reversée le mois suivant (ou chaque trimestre selon Paramètres réseau). Négative : crédit de TVA.',
  },
  empruntsTreso: {
    titre: 'Emprunts',
    quoi: 'Les échéances des emprunts.',
    calcul: '(Intérêts + capital remboursé de l’année) ÷ 12.',
  },
  consignesTreso: {
    titre: 'Consignes',
    quoi: 'Les consignes payées aux fournisseurs avec les achats, et remboursées quand les vides sont rendus. Hors compte de résultat.',
    calcul: 'Versées : achats × taux de consigne de l’univers. Remboursées : après l’écoulement du fût et le délai de remboursement, moins la démarque de consignes.',
  },
  planTresorerie: {
    titre: 'Plan de trésorerie',
    quoi: 'La banque de l’année, réel face au prévu. Le solde réel se suit au quadrimestre ; l’encaissé de la caisse, chaque mois.',
    remplir: 'Le solde réel se saisit avec le quadrimestre, ligne « Trésorerie en fin de période ».',
    calcul: 'Prévu : trésorerie du budget de l’année (ou de l’atterrissage, sans budget). Après le dernier solde réel : ce solde, puis les flux de l’atterrissage. Pastille : vert au prévu ou mieux, jaune-or dans le seuil d’alerte, brique au-delà.',
  },
  decaisseDeduit: {
    titre: 'Décaissé du quadrimestre',
    quoi: 'Tout ce qui est sorti de la banque sur la période : fournisseurs, salaires, frais, TVA, emprunts.',
    calcul: 'Trésorerie de début + encaissé en caisse − trésorerie de fin. Comparé aux décaissements prévus, consignes remboursées déduites. On voit l’écart global, pas le poste qui dérape.',
  },
  pontEBE: {
    titre: 'Du budget au réel',
    quoi: 'Ce qui explique l’écart entre l’EBE budgété et l’EBE réel des quadrimestres saisis, poste par poste.',
    calcul: 'Chiffre d’affaires : écart de CA × taux de marge du budget. Taux de marge : écart de taux × CA réel. Personnel, charges externes, impôts et taxes : budget − réel. La somme des marches fait l’écart d’EBE.',
  },
  tresorerieGlissante: {
    titre: 'Trésorerie prévue',
    quoi: 'La banque des mois à venir, en partant de la trésorerie réelle du dernier quadrimestre.',
    calcul: 'Trésorerie de fin de quadrimestre + flux de chaque mois suivant tirés de l’atterrissage de l’année (même calcul que la trésorerie du budget).',
  },
  caCumule: {
    titre: 'CA à date',
    quoi: 'Le CA HT réel depuis janvier, d’après la caisse.',
    calcul: 'Somme des mois importés ou saisis. Face au budget : CA réel ÷ budget des mêmes mois − 1 ; sinon face aux mêmes mois de l’an dernier.',
  },
  ecartBudget: {
    titre: 'Écart au budget',
    quoi: 'L’avance ou le retard du réel sur le budget, sur les mêmes mois.',
    calcul: 'Réel cumulé − budget cumulé des mois réalisés (en euros ou en pourcentage du budget). Pour la marge, en points de taux.',
  },
  atterrissageCA: {
    titre: 'Atterrissage',
    quoi: 'Où l’année devrait finir si le magasin garde son rythme.',
    calcul: 'Réalisé depuis janvier ÷ part de l’année déjà faite (saisonnalité du magasin, sinon médiane du réseau). Magasin de moins de 18 mois : rythme des 4 derniers mois × saisonnalité du réseau. Ces seuils se règlent dans Paramètres réseau, Règles de calcul (valeurs par défaut citées).',
  },
  ticketsPanier: {
    titre: 'Tickets et panier moyen',
    quoi: 'Le nombre de passages en caisse et le montant moyen d’un ticket, Cave et Bar séparés.',
    calcul: 'Panier moyen TTC = CA TTC de l’univers ÷ tickets. Évolution face aux mêmes mois de l’an dernier.',
  },
  fec: {
    titre: 'FEC du comptable',
    quoi: 'Le fichier des écritures comptables, au format fixé par l’administration fiscale : tous les logiciels comptables l’exportent à l’identique. L’exemple montre une facture d’achat, le stock, le loyer, la paie et une remise en banque.',
    remplir: 'Demande au cabinet le FEC de l’année en cours, arrêté à la fin du quadrimestre. Il est lu dans le navigateur et n’est pas enregistré.',
    calcul: 'Achats (601, 602, 607), variation de stock (603, signe inversé), charges externes (604 à 62, 651), impôts et taxes (63), personnel (64), trésorerie (soldes 51 et 53).',
  },
  fraisFEC: {
    titre: 'Frais repris du FEC',
    quoi: 'Pré-remplit les frais à partir des comptes de charges du comptable : chaque compte va sur sa ligne de la grille du réseau.',
    remplir: 'Demande au cabinet le FEC de la dernière année complète, ou de l’année en cours. Il est lu dans le navigateur et n’est pas enregistré. Coche les lignes à reprendre, puis enregistre les frais.',
    calcul: 'Somme des comptes de chaque ligne × 12 ÷ mois couverts par le fichier. Restent hors des frais : achats et stock, personnel, formation continue et taxe d’apprentissage (dans la masse salariale), royalties (calculées sur le CA), charges exceptionnelles, impôt sur les bénéfices.',
  },
  fraisBudget: {
    titre: 'Frais du budget',
    quoi: 'Les frais de l’an prochain, ligne par ligne, à partir de ceux de cette année.',
    remplir: 'Pour chaque ligne : même montant, hausse en %, ou nouveau montant. Le « + » d’un thème ajoute une ligne qui n’existe pas cette année.',
    calcul: 'Sans choix, une ligne suit l’inflation des frais. Les frais en % du CA, la redevance et la publicité suivent le CA du budget.',
  },
  changementsEquipe: {
    titre: 'Changements de l’année',
    quoi: 'Ce qui fait bouger la masse salariale dans l’année : hausse générale, hausses d’un poste, arrivées, départs, primes.',
    calcul: 'Effet = coût chargé de l’année avec le changement − coût sans lui (charges et réduction de cotisations recalculées).',
  },
  fraisAnnee: {
    titre: 'Frais de l’année',
    quoi: 'Les frais saisis ligne par ligne, hors personnel.',
    calcul: 'Somme des frais en euros par an, plus les frais en % du CA, la redevance et la publicité.',
  },
  reelComplete: {
    titre: 'Réel complété',
    quoi: 'Chaque mois passé est complété pour lire un EBE à date sans attendre les comptes. Trois natures de chiffres : réel (caisse ou saisie), « Q1 », « Q2 », « Q3 » (total du quadrimestre réparti entre ses 4 mois) et « ≈ » (estimé, en italique).',
    remplir: 'Rien : dès qu’un quadrimestre est saisi ou importé, ses chiffres remplacent les estimations de ses 4 mois.',
    calcul: 'Quadrimestre : la démarque constatée se répartit au prorata du CA de chaque mois, le personnel et les autres charges au prorata du budget du mois. Mois sans quadrimestre : marge caisse moins la démarque du budget, charges du budget, redevance et publicité sur le CA réel. Aucune alerte ne part d’un chiffre estimé.',
  },
  stockEstime: {
    titre: 'Stock estimé',
    quoi: 'Un mois sans stock saisi est estimé, précédé de « ≈ », s’il se trouve avant un mois saisi.',
    remplir: 'Saisir le stock du mois remplace l’estimation.',
    calcul: 'À chaque saisie, l’app calcule combien de mois de ventes le stock couvre. Entre deux saisies, cette couverture glisse régulièrement de l’une à l’autre et le stock s’en déduit avec les ventes prévues. Avant la première saisie : stock de fin décembre de l’an passé s’il est saisi, sinon la couverture de la première saisie. Rien n’est estimé après la dernière saisie.',
  },
  stockCible: {
    titre: 'Stock cible',
    quoi: 'Ce que le stock doit valoir en fin de mois, au prix d’achat, pour un magasin bien achalandé sans argent qui dort.',
    remplir: 'Chaque mois, la valeur du stock au prix d’achat HT au dernier jour du mois, Cave, Bar et Extérieur séparés, lue dans le logiciel de caisse ou issue d’un inventaire.',
    calcul: 'Cible = achats des ventes des mois à venir (2,5 mois pour la Cave, 1 mois pour le Bar et l’Extérieur, réglables dans les Paramètres réseau), d’après les ventes de l’année et le budget suivant. Écart affiché au-delà de la tolérance.',
  },
  // Joseph (03/11/2026) : un (i) sur toute ligne qui n'est pas saisie, totaux compris
  chiffreAffaires: {
    titre: 'Chiffre d’affaires HT',
    quoi: 'Les ventes hors taxes du magasin, tous univers confondus.',
    calcul: 'Somme des univers (Cave, Bar, Extérieur). Chaque univers : CA de départ × (1 + évolution des tickets) × (1 + évolution du panier), ou × (1 + évolution du CA) pour l’Extérieur, réparti sur les mois selon la saisonnalité, plus les temps forts et les clients gagnés ou perdus.',
  },
  caUnivers: {
    titre: 'CA d’un univers',
    quoi: 'Les ventes hors taxes de la Cave, du Bar ou de l’Extérieur. La Cave et le Bar ne s’additionnent jamais en tickets ni en panier, seulement en euros.',
    calcul: 'CA de départ de l’univers × ses évolutions, réparti selon la saisonnalité ; un temps fort compte dans son mois.',
  },
  chargesExternes: {
    titre: 'Charges externes',
    quoi: 'Loyer, énergie, honoraires, entretien, assurances, redevance et publicité du réseau, charges des événements.',
    calcul: 'Somme des lignes de frais du bloc « charges externes » + redevance et publicité (pourcentages du CA HT). Les frais annuels sont répartis par douzièmes, ceux en % du CA suivent le CA du mois.',
  },
  themeFrais: {
    titre: 'Sous-total d’un thème de frais',
    quoi: 'Les frais d’un même thème (locaux, énergie, honoraires…), comme dans l’écran Frais.',
    calcul: 'Somme des lignes du thème, détaillées en dépliant la ligne.',
  },
  redevancesReseau: {
    titre: 'Redevances du réseau',
    quoi: 'Ce que le magasin verse au réseau V and B, au-dessus de l’EBE.',
    calcul: 'CA HT du mois × (taux de redevance + taux de publicité), 2 % et 1 % par défaut, réglés dans les Paramètres réseau.',
  },
  impotsTaxes: {
    titre: 'Impôts et taxes',
    quoi: 'Les impôts liés à l’activité (CFE, taxe foncière, taxe sur les bureaux…), hors impôt sur les sociétés.',
    calcul: 'Somme des lignes de frais du bloc « impôts et taxes », réparties par douzièmes ou au prorata du CA.',
  },
  autresCharges: {
    titre: 'Autres charges',
    quoi: 'Les charges de gestion courante qui ne sont ni des charges externes ni des impôts.',
    calcul: 'Somme des lignes de frais du bloc « autres charges ».',
  },
  interets: {
    titre: 'Intérêts et charges assimilées',
    quoi: 'Le coût des emprunts, sans le capital remboursé.',
    calcul: 'Intérêts de l’année saisis avec les frais (lignes sous l’EBE) ÷ 12.',
  },
  resultatAvantImpot: {
    titre: 'Résultat avant impôt',
    quoi: 'Le résultat une fois l’activité, les investissements et les emprunts comptés, avant l’impôt sur les sociétés.',
    calcul: 'Résultat d’exploitation − intérêts et charges assimilées.',
  },
  heures: {
    titre: 'Heures travaillées',
    quoi: 'Le temps de travail de l’équipe sur le mois, gérant compris quand il est dans l’équipe.',
    calcul: 'Pour chaque poste : heures par semaine × semaines du mois, ou heures par mois saisies ; extras compris.',
  },
  decaissements: {
    titre: 'Total des décaissements',
    quoi: 'Tout ce qui sort du compte en banque dans le mois, en montants TTC payés.',
    calcul: 'Fournisseurs + frais, redevance et publicité + salaires et cotisations + TVA reversée + emprunts + impôt sur les sociétés + travaux + consignes versées.',
  },
  fluxMois: {
    titre: 'Variation du mois',
    quoi: 'Ce que la trésorerie gagne ou perd dans le mois.',
    calcul: 'Encaissements des ventes TTC + consignes remboursées − total des décaissements.',
  },
  travauxTreso: {
    titre: 'Investissements et travaux',
    quoi: 'Les achats d’équipement et les travaux de l’année, payés en une fois.',
    calcul: 'Saisis dans Investissements & Financements, TTC : un achat le mois de sa mise en service, les travaux le premier mois touché. La TVA revient le mois suivant.',
  },
  tresorerieFinMois: {
    titre: 'Trésorerie en fin de mois',
    quoi: 'Le solde prévu du compte en banque au dernier jour du mois.',
    calcul: 'Trésorerie au 1er janvier + variations des mois écoulés.',
  },
  simulateur: {
    titre: 'Que faut-il pour…',
    quoi: 'Ce qu’il faudrait pour atteindre un EBE ou une rémunération du gérant, un levier à la fois.',
    remplir: 'Choisis le résultat visé, puis tape le montant en euros. « Appliquer » reporte la valeur dans les hypothèses, à enregistrer ensuite.',
    calcul: 'Pour chaque levier, la valeur qui donne l’EBE visé sur le budget complet (marge, redevance, frais, équipe). Une rémunération du gérant en plus est un EBE en plus du même montant ; le CA à atteindre suppose que chaque euro vient de la marge sur coûts variables : un ordre de grandeur, pas un engagement.',
  },
  simEmbauche: {
    titre: 'Si j’embauche, si quelqu’un part',
    quoi: 'Ce que coûte un poste en plus, en moins ou à d’autres heures, et ce que ça change à l’EBE, au % de frais de personnel et à la trésorerie. « Primes » : jusqu’où un système de primes par paliers paie. « Heures sup » : leur part dans les heures payées et ce qu’elles coûtent.',
    remplir: 'Choisis le mouvement, le mois et le poste. Un départ ou des heures se choisissent dans l’équipe saisie. Primes : les salariés concernés, et pour chaque palier de progression du CA la prime par salarié et celle du gérant.',
    calcul: 'Le budget de l’année est recalculé avec le changement : charges, réduction générale et congés payés comme dans l’Équipe. CA nécessaire = coût sur 12 mois ÷ marge sur coûts variables du magasin. L’aide à l’apprentissage est réglée par le siège. CDD : 10 % de prime de fin de contrat, plus la rédaction du contrat et un bulletin par mois (repères du siège) ; intérim : salaire brut × coefficient de l’agence. Primes : marge en plus = CA du budget × progression × (taux de marge − 3 %) ; coût = (primes + part de la progression reversée) × (1 + charges du taux employé) ; un palier paie quand la marge en plus dépasse le coût. Heures sup : coût = heures sup × coût horaire chargé × (1 + majoration) ; un extra payé sans majoration économise la majoration moins sa paie du mois (repère du siège).',
  },
  simPrix: {
    titre: 'Promo, prix, remises',
    quoi: 'Ce qu’une offre 5 + 1 ou 4 + 2 rapporte en masse de marge et le petit effort qu’elle demande ; combien vendre en plus après une remise, combien de ventes on peut perdre après une hausse ; et les remises et offerts du magasin face aux repères du siège.',
    remplir: 'Offre 5 + 1 ou 4 + 2 : le taux de marge du vin, le prix moyen de la bouteille, et sur le mois les clients qui prennent le lot au lieu de 2 bouteilles et ceux qui en prenaient déjà presque autant. Une remise ou une hausse : son taux et le taux de marge du produit. Remises et offerts : les montants HT de la période, lus dans le logiciel de caisse.',
    calcul: 'Offre N + G (prix P, marge m) : un client qui passe de 2 bouteilles au lot paie N − 2 bouteilles de plus et en emporte N + G − 2 de plus, soit P × ((N − 2) − (N + G − 2) × (1 − m)) de marge en plus, positif au-dessus de G ÷ (N + G − 2) de marge : 25 % pour un 5 + 1, 50 % pour un 4 + 2. Un client qui prenait déjà N − 1 ou N bouteilles reçoit G bouteilles offertes, comptées au coût d’achat (hypothèse prudente). Clients à faire monter = coût des offertes ÷ gain par client ; « 1 client sur X » = clients du mois ÷ ce nombre. Remise r : ventes à multiplier par m ÷ (m − r). Hausse h : on peut perdre jusqu’à 1 − m ÷ (m + h) des ventes. Remises et offerts : montant ÷ CA HT de la période ; au-dessus du repère, chaque euro est de la marge perdue, ramené à l’année.',
  },
  simTresorerie: {
    titre: 'Coup dur de trésorerie',
    quoi: 'Le plan de trésorerie du budget avec un mauvais coup : baisse du CA, dépense imprévue, client qui paie en retard.',
    remplir: 'Coche un ou plusieurs coups durs et règle-les.',
    calcul: 'Même calcul que la trésorerie du budget (ventes, achats, TVA, personnel, échéances), à partir de la trésorerie au 1er janvier. La dépense est amortie sur 5 ans ; le retard enlève le montant de son mois jusqu’à son arrivée.',
  },
  simLevier: {
    titre: 'Mon meilleur levier',
    quoi: 'Pour un même petit effort, ce que chaque levier rapporte en EBE sur un an à ce magasin, du plus au moins rentable.',
    remplir: 'La taille de l’effort : tickets de plus par jour, euros de plus par panier, points de marge, heures de moins par semaine. Les jours d’ouverture et le coût d’une heure sont modifiables.',
    calcul: 'Tickets : tickets visés de l’univers × (1 + tickets par jour × jours ÷ tickets visés). Panier : CA de l’univers × euros en plus ÷ panier TTC visé. Marge : points × CA. Redevance et publicité déduites. Heures : heures × 52 × coût chargé. « En faire une priorité » reprend la ligne et ce que la caisse doit montrer chaque mois.',
  },
  simVente: {
    titre: 'Vente additionnelle',
    quoi: 'Ce que rapporte un article de plus vendu à un client sur dix, vingt…',
    remplir: 'L’univers, la fréquence, le prix TTC de l’article. La marge est celle de l’univers, modifiable.',
    calcul: 'Articles = tickets visés de l’année ÷ fréquence. CA HT = articles × prix ÷ (1 + TVA). EBE = marge − redevance et publicité. L’équipe et les frais ne bougent pas.',
  },
  mesurePriorite: {
    titre: 'Mesure en caisse d’une priorité',
    quoi: 'Ce qu’on attend de la priorité chaque mois sur un indicateur de la caisse, et ce que la caisse montre depuis.',
    remplir: 'L’indicateur et le gain attendu par mois, repris du simulateur ou saisis.',
    calcul: 'Constaté = moyenne, sur les mois clos depuis le mois qui suit la création, de l’écart face au même mois de l’an passé. Il contient aussi la tendance du magasin : c’est un repère, pas une preuve.',
  },
  simReste: {
    titre: 'Reste à faire du mois',
    quoi: 'Ce qu’il faut vendre chaque jour d’ouverture restant pour tenir le budget du mois.',
    remplir: 'Le CA HT du mois jusqu’à hier soir, lu sur la caisse.',
    calcul: 'Reste = budget du mois − CA à date, divisé par les jours du lundi au samedi qui restent, aujourd’hui compris. Rythme actuel = CA à date ÷ jours ouverts passés.',
  },
  simSoiree: {
    titre: 'Soirée, dégustation, événement',
    quoi: 'Ce que rapporte un événement et le nombre de participants pour ne pas perdre d’argent. Soirée animée sans billet (DJ, concert) : le CA du bar à viser pour la payer.',
    remplir: 'Prix TTC par participant, participants attendus, marge ; la part des participants qui achète en cave et son panier ; les coûts ligne par ligne, les extras et les heures en plus de l’équipe déjà en place.',
    calcul: 'Gain = marge (entrée et achats) − redevance et publicité − coûts. Achats : participants × part qui achète × panier, à la marge de la cave ; un bon d’achat du prix d’entrée est une remise sur ces achats. Heures de l’équipe = personnes × heures × coût horaire × (1 + majoration). Seuil = coûts ÷ gain par participant. Soirée animée : gain = (CA attendu − CA d’un soir normal) × (marge − 3 %) − coûts ; CA à viser = CA d’un soir normal + coûts ÷ (marge − 3 %). « Mettre dans mon budget » ajoute un temps fort (et un en cave pour les achats) ; extras et heures se saisissent dans l’Équipe.',
  },
  coutArgent: {
    titre: 'Argent immobilisé : quel taux ?',
    quoi: 'Ce que coûte l’argent bloqué dans un stock acheté en avance. Pas forcément un découvert.',
    remplir: 'Le taux du découvert si le magasin est à découvert ; sinon ce que rapporterait cet argent placé ; 0 % s’il dort sur le compte. Modifiable dans chaque simulation.',
    calcul: 'Coût = montant payé × taux ÷ 12 × la moitié des mois pour tout vendre (le stock se vide peu à peu).',
  },
  simAchat: {
    titre: 'Acheter en volume',
    quoi: 'Une remise du fournisseur sur une grosse commande, rendue au client pendant l’opération, puis le stock restant revendu au prix habituel : ce que l’achat en volume rapporte vraiment, face au stock qui reste et à celui qui dort.',
    remplir: 'Le montant au prix habituel, la remise, la marge habituelle du produit (celle du magasin par défaut) ; la part du stock qui reste à la fin de l’opération, la part de ce reste qui dormira, le temps pour écouler le reste, la valeur perdue sur le stock dormant (soldé ou déprécié), le coût annuel de l’argent : le taux du découvert si le magasin est à découvert, sinon ce que rapporterait cet argent placé, 0 % s’il dort sur le compte.',
    calcul: 'Pendant l’opération, le prix de vente baisse de la remise : même taux de marge, la remise part au client. Le reste vendu au prix habituel garde la remise (achat au prix habituel × remise × part restante × part qui se vend). Gain de l’achat en volume = remise gardée − argent bloqué (reste au prix payé × taux ÷ 12 × la moitié des mois pour l’écouler, dormant × taux sur un an) − valeur perdue du dormant. Stock dormant à ne pas dépasser : la part du reste qui ramène le gain à zéro. Marge de toute l’opération = marge des ventes de l’opération et du reste − argent bloqué − valeur perdue.',
  },
  simInvestissement: {
    titre: 'Investir',
    quoi: 'Des travaux de terrasse, le passage au concept 2.0, un four pour l’offre food, un corner alimentaire, le marché extérieur : ce qu’il rapporte chaque année et en combien de temps il est remboursé. Les tireuses se simulent dans Contrat extérieur et Parc de tireuses.',
    remplir: 'Le coût, la durée d’amortissement, le mois de mise en service, le CA et les charges en plus, le financement. Chaque projet préréglé part d’ordres de grandeur à remplacer par tes devis ; Corner alimentaire et Marché extérieur partent des repères du siège quand il les a réglés (pour l’extérieur : tireuses, investissement et heures par semaine selon l’objectif de CA).',
    calcul: 'EBE en plus = CA × (marge − démarque) − redevance et publicité − charges. Délai de retour = coût ÷ EBE en plus. Année 1 au prorata des mois ; avec un prêt, seules les échéances sortent.',
  },
  // Vague 9 (choix 138 à 146, Joseph 14/11/2026)
  simExterieur: {
    titre: 'Contrat extérieur',
    quoi: 'Ce que rapporte un contrat avec une association ou un client extérieur : marge par fût, fûts pour être à l’équilibre, remise tenable.',
    remplir: 'Les fûts prévus et la durée du contrat en années, le prix de vente du fût en TTC ou en HT (au choix, la marge s’affiche), le prix d’achat HT, la remise (en %, en euros par fût TTC ou HT, ou en prix facturé), la remise reversée en don ou les fûts offerts, le nombre de tireuses (à acheter ou déjà là) et de bouteilles de CO2 (une de plus que de tireuses par défaut, vendues 40 € TTC, prix d’achat HT repris du siège et modifiable), les consignes (fût 60 €, bouteille 85 €), les livraisons et le temps passé, les gobelets réutilisables fournis sur l’année et leur prix, le don éventuel. Le prix du kilomètre et le coût d’une heure viennent des repères du siège, modifiables.',
    calcul: 'Net par fût = prix après remise − redevance et publicité (3 %) − achat − rétrocession du sponsoring. Prix saisis en TTC : HT = TTC ÷ 1,2, tous les calculs en HT. CO2 : vendu au client à la bouteille, CA HT = prix TTC ÷ 1,2, achat = bouteilles vendues × prix d’achat HT, marge = CA HT − achat. Remise en don : le fût est facturé au plein prix, puis la remise est reversée en don à l’association, au montant TTC (remise HT × 1,2) ; avec le reçu Cerfa, 60 % reviennent en réduction d’impôt l’année suivante, dans la limite de 20 000 € de dons (ou 0,5 % du CA HT du magasin si c’est plus), le bloc Don compris ; coût = don − réduction, comparé au coût de la même remise commerciale (fûts × remise HT × 0,97). Fûts offerts : achetés sans CA, en coût fixe ; ce n’est pas un don, pas de reçu Cerfa (un don de fûts à une association se saisit dans le bloc Don). Coût du geste = fûts × remise × 0,97 + fûts offerts × prix d’achat. Consignes : ni recette ni charge ; avancées au fournisseur et rendues au retour ; bloqué au plus fort = fûts d’une livraison × consigne + bouteilles en place × consigne (0 si le client paie les consignes). Coûts fixes = tireuse (prix ÷ durée de vie + entretien ; si le contrat est plus court que la durée de vie, prix ÷ années du contrat, par prudence) + livraisons (km × prix du km + heures × coût horaire) + don + sponsoring + matériel + gobelets (nombre × prix d’un gobelet) + astreinte (heures × coût horaire). Les livraisons ne sont pas facturées en plus : elles sont comptées une seule fois, en coût. Locations de tireuse facturées : des recettes, après redevance. Le sponsoring a une contrepartie publicitaire : c’est une charge pleine, sans réduction d’impôt. Équilibre = coûts fixes ÷ net par fût, au fût supérieur. Don : quand le reçu Cerfa est demandé, 60 % reviennent en réduction d’impôt (mécénat). La réduction ne vaut que si ce que le magasin reçoit en retour (visibilité, exclusivité des fûts) reste nettement inférieur au don, en pratique un quart de sa valeur au plus. Demande le reçu Cerfa à l’association. Les dons de l’année (bloc Don et remise en don ensemble) ouvrent la réduction dans la limite de 20 000 € ou 0,5 % du CA HT du magasin si c’est plus, soit au plus 12 000 € de réduction pour 20 000 € donnés ; au-delà, pas de réduction cette année. Le tableau donne le gain de l’année par paliers réguliers jusqu’à une fois et demie le plus grand des fûts prévus et de l’équilibre, avec les fûts prévus et le seuil : fûts × net par fût + locations nettes − coûts fixes. Contrat plus court que la durée de vie de la tireuse : reste non amorti = prix × années restantes ÷ durée de vie, perdu si le client part et que la tireuse ne ressert pas ; l’équilibre « si elle ressert » reprend l’amortissement sur la durée de vie. Gain sur la durée du contrat = gain de l’année × années du contrat.',
  },
  simPrixFut: {
    titre: 'Prix du fût d’un gros marché',
    quoi: 'Pour un gros marché extérieur (festival, salon, grand événement), le prix du fût qui paie tous les coûts du marché, le billet d’entrée, le reversement au client et la marge souhaitée, et la masse de marge dégagée par an et sur la durée du contrat. À côté du Contrat extérieur, qui part d’un prix pour dire si le contrat est rentable.',
    remplir: 'Tout se compte par an. La durée du contrat en années, les fûts prévus par an, le prix d’achat du fût HT et le reversement au client par fût. Les tireuses achetées pour le marché (nombre, prix, durée de vie). Les livraisons : nombre par an, kilomètres aller-retour, indemnité kilométrique (repère du siège, modifiable), heures par livraison, et les heures de l’équipe sur place ; le coût d’une heure chargée est la moyenne de l’équipe, une part du SMIC ou un montant libre. Les autres coûts annexes ligne par ligne (PLV, stand, entretien des tireuses, achats annexes…), chacun payé par an ou une fois pour tout le contrat (réparti alors sur ses années). Le billet d’entrée : don (reçu Cerfa à demander à l’association) ou sponsoring. La marge souhaitée : en part du CA HT, en euros par fût ou en euros par an. Les consignes (fût, bouteille de CO2) et si le client les paie.',
    calcul: 'Coûts du marché par an = tireuses (nombre × prix ÷ durée du contrat si elle est plus courte que leur durée de vie, sinon ÷ durée de vie) + kilomètres (livraisons × km × indemnité) + équipe ((livraisons × heures par livraison + heures sur place) × coût d’une heure) + autres coûts annexes + coût réel du billet (don avec reçu Cerfa : 60 % reviennent en réduction d’impôt, dans la limite de 20 000 € de dons ou 0,5 % du CA HT du magasin si c’est plus ; sponsoring : charge pleine). Prix du fût HT = (achat + reversement + coûts du marché ÷ fûts) ÷ (1 − redevance et publicité 3 % − part du CA souhaitée) ; avec une marge en euros : (achat + reversement + (coûts + marge) ÷ fûts) ÷ 0,97. Masse de marge = CA HT − redevance et publicité − achat des fûts − reversement − coûts du marché ; sur le contrat = masse de l’année × années. Prix plancher : même calcul sans marge. Reste non amorti = prix des tireuses × années restantes ÷ durée de vie, perdu si elles ne resservent pas. Consignes : ni recette ni charge ; bloqué au plus fort = fûts d’une livraison × consigne + bouteilles en place × consigne (0 si le client les paie). Reversement et marge par fût se saisissent en TTC ou en HT, le prix du fût s’affiche dans la même unité (TTC = HT × 1,2) ; le tableau de masse de marge va par paliers réguliers jusqu’à une fois et demie le plus grand des fûts prévus et de l’équilibre. Équilibre = coûts du marché ÷ (prix × 0,97 − achat − reversement), au fût supérieur.',
  },
  simTireuses: {
    titre: 'Parc de tireuses',
    quoi: 'Combien de fûts et de week-ends loués pour payer une tireuse de plus, si le parc est plein, s’il faut racheter ou remplacer une tireuse. Le planning reste dans la plateforme de location des tireuses.',
    remplir: 'L’occupation se compte en week-ends : une tireuse louée un week-end compte pour un, quel que soit le nombre de jours. Saisis la part des week-ends loués en saison et le reste de l’année (valeurs du siège, modifiables), ou les sorties lues dans la plateforme ; le nombre de tireuses vient des Équipements de la fiche du magasin, modifiable ; les week-ends refusés faute de tireuse ; les fûts par week-end ; le prix d’une neuve. Le prix de vente du fût TTC (prix conseillé) et son prix d’achat HT viennent du Contrat extérieur, modifiables : la marge par fût en euros et en pourcentage du prix HT, puis le net par fût (après redevance et publicité, et CO2) en découlent. Le coût d’une heure chargée des simulateurs est par défaut la moyenne de l’équipe du magasin (repère du siège si l’équipe n’est pas saisie), ou une part du SMIC, ou un montant libre.',
    calcul: 'Week-ends loués par tireuse = week-ends de saison × occupation de saison + autres week-ends × occupation hors saison. Coût annuel d’une neuve = prix ÷ durée de vie + entretien. Fûts pour la payer = coût annuel ÷ net par fût, au fût supérieur ; week-ends = fûts ÷ fûts par week-end. Parc plein au-delà du seuil réglé par le siège. On rachète si la marge perdue sur les week-ends refusés dépasse le coût annuel ; on remplace une tireuse dont les réparations de l’année le dépassent. Ce que rapporte le parc = tireuses × week-ends loués par tireuse × fûts par week-end, au prix de vente HT (CA), à la marge par fût et au net par fût.',
  },
  simPression: {
    titre: 'Ma carte pression',
    quoi: 'La marge de chaque bec, le temps pour vider un fût et les fûts à commander ; et ce que rapporterait un bec ajouté ou remplacé.',
    remplir: 'Pour chaque bec : prix du fût HT, litres, perte (mousse, purge), prix du demi, du 33 cl et de la pinte TTC, ventes par semaine. Les prix d’achat changent : vérifie-les à chaque visite. « La perte sur une semaine » : fûts vidés, verres vendus par format, litres offerts et CA HT de la pression, lus en caisse.',
    calcul: 'Litres servis = litres × (1 − perte) ; coût du demi = prix du fût ÷ litres servis × 0,25. Marge = (prix TTC ÷ (1 + TVA) − coût) ÷ prix HT. Jours pour vider = litres servis ÷ litres vendus par jour (7 jours sur 7). Alerte au-delà du nombre de jours réglé par le siège, la bière s’abîme. Projet : marge du nouveau bec − part prise aux autres becs (à leur marge moyenne par litre) − marge du bec remplacé. Perte réelle de la semaine = litres sortis (fûts × litres) − litres vendus − offerts. Une part est normale (bière qu’on laisse couler au service, mousse vidée à chaque fût percé) : perte standard = litres sortis × taux standard (7 % par défaut, réglé par le siège dans Paramètres, modifiable ici). Seul l’écart compte : coût = écart × prix d’achat HT du litre ; CA manqué = écart × prix moyen HT du litre vendu ; × 52 pour l’année.',
  },
  simCalculette: {
    titre: 'Prix et marge',
    quoi: 'Le prix de vente pour une marge visée, ou la marge d’un prix : un verre, une planche, un coffret, un cocktail.',
    remplir: 'Les composants et leur coût HT, le taux de TVA, puis la marge visée ou le prix TTC. La famille remplit la marge visée et la TVA réglées par le siège. « Plusieurs produits » : un coffret, une planche, un panier, chaque produit avec son coût, sa consigne non reprise, son prix et sa quantité.',
    calcul: 'Prix HT = coût ÷ (1 − marge) ; prix TTC = HT × (1 + TVA). Taux de marge = (prix HT − coût) ÷ prix HT. Coefficient = prix TTC ÷ coût HT. Plusieurs produits : marge = (somme des prix HT − somme des coûts et consignes) ÷ somme des prix HT. Taux de TVA et marges par famille réglés par le siège.',
  },
  simRemisesB2B: {
    titre: 'Remises entreprise par paliers',
    quoi: 'Une commande d’entreprise (comité d’entreprise, mariage, cadeaux d’affaires), ou les venues régulières des salariés d’une société au bar : la remise de chaque palier, la marge qui reste et ce qu’on cède au client.',
    remplir: 'Les paliers (à partir de combien d’unités, quelle remise) et la marge plancher, modifiables à chaque simulation. Par famille : unités, prix public moyen TTC et % de marge sur le prix HT avant remise, pour une première idée. Produit par produit : la commande réelle, ligne à ligne, avec le prix d’achat ; la marge par unité s’affiche à côté. Une bouteille ou une bourriche compte pour une unité ; le prix d’achat comprend les accises.',
    calcul: 'Le palier se lit sur le total des unités ; sa remise s’applique à toute la commande. Prix HT = prix public TTC ÷ (1 + TVA). CA HT net = CA HT × (1 − remise). Taux de marge = (CA HT net − achats HT) ÷ CA HT net, comparé au plancher. Remise maximale d’un produit = 1 − achat ÷ (prix HT × (1 − plancher)). Ce qu’il reste au magasin = marge − redevance et publicité (3 % du CA HT net). Creux : en passant un seuil, la marge totale retombe sous celle du haut du palier précédent jusqu’à la quantité indiquée (au même mélange de produits). Démarcher d’autres entreprises : temps = heures par semaine × semaines × coût d’une heure chargée ; marge attendue = entreprises × ticket moyen HT × marge (celle de la commande par défaut) − redevance et publicité ; entreprises pour payer le temps = temps ÷ (ticket × (marge − 3 %)), à l’entreprise supérieure. Au bar : on part des venues habituelles de la société (par semaine ou par mois), sans remise ; pour chaque remise TTC testée, par produit ou par panier, le simulateur donne les venues en plus qu’il faut pour garder la même masse de marge, et donc à partir de combien de venues ouvrir le palier. C’est théorique : rien n’oblige les salariés à venir plus. Une fois le palier atteint, la remise vaut pour toutes les venues, habituelles comprises. Loi Évin (article L3322-9 du code de la santé publique) : une remise sur l’alcool doit aussi valoir pour les boissons sans alcool ; elle porte ici sur tout le panier (food, softs, alcool). Remise HT par produit = remise TTC ÷ (1 + TVA du produit : 10 % food et softs sur place, 20 % alcool) ; par panier = remise TTC × CA HT ÷ CA TTC du panier. Marge d’une venue = CA HT remisé − achats HT. Venues pour garder la même marge = habituelles × marge d’une venue sans remise ÷ marge d’une venue remisée, à la venue supérieure ; venues en plus = ce nombre − habituelles. Remise maximale d’un produit = (prix HT − achat ÷ (1 − plancher)) × (1 + TVA).',
  },
  simOuverture: {
    titre: 'Dimanche ou jour férié',
    quoi: 'Ce que rapporte une ouverture exceptionnelle, une fois l’équipe payée avec sa majoration.',
    remplir: 'Le CA HT attendu au bar et en cave, la part qui se serait faite un autre jour, les heures payées et les frais du jour.',
    calcul: 'Gain = marge du CA nouveau − redevance et publicité − heures × coût horaire × (1 + majoration) − frais. La majoration est réglée par le siège selon la convention collective. CA pour ne rien perdre = coûts ÷ (part nouvelle × (marge moyenne − 3 %)).',
  },
  simRemuneration: {
    titre: 'Me rémunérer',
    quoi: 'Le même bénéfice sorti de plusieurs façons : ma répartition, le montage recommandé pour ce que je veux garder, tout en rémunération, tout en dividendes. Ce que je garde chaque mois après impôts, ce qui part en impôts et cotisations (en négatif), ce qui reste dans la société et ce qui sort de sa trésorerie. Des ordres de grandeur pour préparer l’échange avec l’expert-comptable, pas un conseil fiscal.',
    remplir: 'Le statut du dirigeant : non salarié (gérant majoritaire de SARL ou d’EURL, cotisations à la Sécurité sociale des indépendants) ou assimilé salarié (président de SAS ou de SASU, gérant minoritaire ou égalitaire de SARL, régime général). Le bénéfice avant sa rémunération et avant l’impôt sur les sociétés (repris du budget : résultat avant impôt + coût du gérant). Non salarié : le capital, les primes d’émission et les comptes courants d’associés, chacun à part. Le nombre de parts du foyer et ses autres revenus imposables (conjoint, autre activité). Puis la rémunération nette par mois et la part du résultat versée en dividendes, ou ce que je veux garder par mois : le simulateur recommande le montage.',
    calcul: 'Cotisations = rémunération nette × taux réglé par le siège (non salarié : environ 45 %, minimum d’environ 1 255 € par an ; assimilé salarié : environ 80 %, parts patronale et salariale). La rémunération et ses cotisations se déduisent du bénéfice. Impôt sur les sociétés : celui des paramètres du budget (2026 : 15 % jusqu’à 42 500 € de bénéfice, 25 % au-delà) ; il est nul « tout en rémunération » puisque tout le bénéfice part en salaire chargé, et maximal « tout en dividendes ». Dividendes = résultat net × part distribuée, au prélèvement forfaitaire unique (« flat tax ») de 31,4 % en 2026 : 12,8 % d’impôt sur le revenu et 18,6 % de prélèvements sociaux. Non salarié : la part des dividendes au-delà de 10 % du capital, des primes et des comptes courants paie les cotisations du non-salarié (environ 45 %) au lieu des 18,6 % ; apporter en compte courant relève ce seuil. Impôt sur le revenu de la rémunération : barème 2026 (0 % jusqu’à 11 600 €, 11 %, 30 % au-delà de 29 579 €, 41 % au-delà de 84 577 €, 45 % au-delà de 181 917 €, par part), sur le net moins 10 % pour frais (plafond 14 555 €), en plus des autres revenus du foyer ; plafonnement du quotient familial et décote ignorés. Je garde = rémunération nette − son impôt + dividendes nets. Recommandation : pour le montant visé par mois, net après tous les impôts (ce qui arrive sur le compte, la notion la plus simple), le couple rémunération et dividendes qui laisse le plus dans la société, c’est-à-dire le moins d’impôts et de cotisations ; « 1 € de bénéfice te laisse » compare ce que rapporte un euro de plus en rémunération et en dividendes à ce niveau. Les cotisations ouvrent des droits (retraite, indemnités journalières), les dividendes non : une rémunération très basse se discute avec l’expert-comptable. Trésorerie : la rémunération sort chaque mois, l’impôt sur les sociétés par acomptes trimestriels, les dividendes en une fois après l’approbation des comptes. Sources : loi de finances 2026 (n° 2026-103, barème revalorisé de 0,9 %), loi de financement de la sécurité sociale 2026 (CSG des revenus du capital à 10,6 %), code de la sécurité sociale (article L131-6), service-public.gouv.fr, legifiscal.fr.',
  },
  simFormation: {
    titre: 'Former un collaborateur',
    quoi: 'Ce que coûte au magasin la formation d’un collaborateur : son temps payé, le prix de la formation, le trajet, l’hôtel et les repas, le remplacement en magasin, puis ce que prennent le CPF du collaborateur, l’OPCO et, pour un apprenti, l’aide de l’État. Des ordres de grandeur : la prise en charge réelle dépend de l’OPCO du magasin, de ses fonds de l’année et de l’accord de l’organisme de formation (certifié Qualiopi).',
    remplir: 'Les jours et les heures par jour, le coût chargé d’une heure du collaborateur, le prix HT de la formation par jour. Le trajet en voiture (allers-retours, kilomètres, puissance fiscale), les péages, les nuits d’hôtel et les repas. Les heures payées en magasin pour le remplacer. Puis la demande à l’OPCO (taille de l’entreprise, reprise de l’équipe du budget, et budget de l’année déjà utilisé), les droits CPF que le collaborateur accepte de mobiliser, ou le niveau du diplôme si c’est un apprenti.',
    calcul: 'Coût = heures × coût de l’heure + jours × prix par jour + allers-retours × km × barème kilométrique + péages + nuits × prix + repas × prix + remplacement. Barème kilométrique 2026 (jusqu’à 5 000 km par an, inchangé depuis 2023) : 3 CV 0,529 €, 4 CV 0,606 €, 5 CV 0,636 €, 6 CV 0,665 €, 7 CV et plus 0,697 € par km, + 20 % en électrique. CPF : les droits mobilisés viennent d’abord en déduction du prix de la formation ; le salarié paie un reste à charge de 150 € par formation depuis le 2 avril 2026 (décret n° 2026-234), sauf si le magasin complète le financement. OPCO : un caviste relève de la convention du commerce de détail alimentaire spécialisé (IDCC 3237), dont l’OPCO est L’Opcommerce. Plan de développement des compétences des moins de 50 salariés (critères de la branche mis à jour le 21/03/2026) : budget fixe de 2 000 € par an et par entreprise sous 11 salariés, 3 500 € de 11 à 49, dans la limite des fonds disponibles ; prix de la formation pris jusqu’à 100 %, puis salaire jusqu’à 13 € par heure de formation, dans le même budget ; trajet, hôtel et repas restent au magasin. Budget restant = budget de l’année − déjà utilisé − prise en charge de cette formation. Dossier à déposer avant le début de la formation. Apprenti (contrat conclu en 2026, moins de 250 salariés) : formation au CFA payée par l’OPCO, aide de l’État la 1re année de 5 000 € jusqu’au bac, 4 500 € en BTS, 2 000 € en licence ou master (décret n° 2026-168 du 6 mars 2026), 6 000 € en situation de handicap. CA HT pour payer la formation = reste à charge ÷ (marge − 3 % de redevance et publicité). Repères modifiables par le Directeur dans Paramètres. Sources : service-public.gouv.fr, lopcommerce.com (critères de prise en charge, commerce de détail alimentaire spécialisé), legifiscal.fr (barème kilométrique), akto.fr (règles 2026, aides à l’apprentissage), ocapiat.fr, legisocial.fr (CPF).',
  },
  simProductivite: {
    titre: 'Productivité et frais de personnel',
    quoi: 'Une idée rapide, mois par mois, de ce que coûte l’équipe face au chiffre d’affaires : heures payées, frais de personnel chargés, part des frais de personnel dans le CA HT et CA HT par heure payée, face à la cible de productivité du réseau.',
    remplir: 'Le CA HT de chaque mois (repris du budget, de l’an dernier en caisse, ou un CA annuel réparti sur la saisonnalité du budget). L’équipe : un poste par ligne avec sa catégorie, ses heures par semaine, son brut par mois (sa rémunération pour un gérant non salarié), son mois d’arrivée et son dernier mois. Les extras se saisissent dans l’équipe, en catégorie Extra : heures par semaine et taux horaire brut, congés payés compris ; arrivée et dernier mois pour une saison. La part du bar dans le CA choisit la cible dans la grille du réseau.',
    calcul: 'Frais de personnel du mois = brut × (1 + taux de charges de la catégorie − réduction générale) + congés payés provisionnés, pour chaque personne présente dans le mois, comme dans le budget (sans primes ni hausses) ; pour un extra, brut = taux horaire × heures par semaine × 52 ÷ 12, chargé comme un employé, sans congés payés en plus. Heures payées = heures par semaine × 52 ÷ 12, extras compris. % frais de personnel = frais de personnel ÷ CA HT. CA HT par heure = CA HT ÷ heures payées. Mois en vert à la cible ou au-dessus, en orange de 90 % à 100 % de la cible, en rouge en dessous. Heures au-dessus de la cible = heures payées − CA HT ÷ cible. ETP = heures payées ÷ 1 607.',
  },
  simLoyer: {
    titre: 'Mon loyer',
    quoi: 'Ce que pèsent le loyer et les charges locatives dans le CA, et ce que coûte une hausse (indexation, renouvellement du bail) ou rapporte une renégociation.',
    remplir: 'Le CA HT, la marge et l’EBE (repris du budget), le loyer et les charges locatives HT par an (repris des frais du budget), puis la hausse en % ou le nouveau loyer par mois, et les années qui restent au bail.',
    calcul: 'Loyer et charges sur le CA = (loyer + charges) ÷ CA HT. EBE après = EBE − écart de loyer. Sur le reste du bail = écart par an × années. CA HT en plus pour absorber la hausse = écart ÷ (marge − redevance et publicité, 3 %). Loyer au repère du siège = repère × CA HT − charges, quand le siège a réglé un repère.',
  },
  simMix: {
    titre: 'Mix produit',
    quoi: 'Ce que rapporte un ajustement de la gamme, à CA égal : pousser les familles les mieux margées et réduire la place des moins margées fait gagner des points de marge. La même idée entre la cave et le bar : la marge du bar est plus forte, mais il demande plus d’heures.',
    remplir: 'Entre familles : l’univers (la cave et le bar ne s’additionnent jamais), puis pour chaque famille son CA HT et son taux de marge (repris du budget), et la part visée dans le CA de l’univers. Entre Cave et Bar : le CA HT et la marge de chacun, la part du CA déplacée, puis les heures en plus, saisies ou lues dans la grille de productivité du siège.',
    calcul: 'Entre familles : taux de marge = somme des parts × taux de marge de chaque famille, avant et après ; parts visées ramenées à 100 % si leur total s’en écarte. Effet d’une famille = (part visée − part avant) × son taux de marge. Marge en plus = CA × points gagnés ; redevance et publicité ne changent pas (même CA), l’EBE gagne autant. Repère : 1 point de part pris à la famille la moins margée pour la mieux margée = écart de leurs taux × 1 %. Entre Cave et Bar : marge = CA de la cave × sa marge + CA du bar × sa marge ; heures selon la grille = CA ÷ productivité visée, après moins avant, ÷ 52 ; EBE = marge en plus − heures × coût d’une heure chargée.',
  },
  simReseau: {
    titre: 'Un levier sur plusieurs magasins',
    quoi: 'Ce que rapporterait un même geste commercial fait par plusieurs magasins : une sélection, une région, les magasins d’un Coach ou tout le périmètre. Pour animer une réunion ; rien n’est enregistré.',
    remplir: 'Choisis les magasins, le levier (vente additionnelle, panier, tickets, prix) et l’univers.',
    calcul: 'Sur le budget de l’année de chaque magasin : vente additionnelle = tickets visés ÷ fréquence × prix ÷ (1 + TVA), à la marge de l’univers ; panier = tickets × euros en plus ÷ (1 + TVA) ; tickets = CA de l’univers × taux, à sa marge ; prix = CA de l’univers × hausse, tout en marge. EBE en plus = marge − redevance et publicité. Un magasin sans budget proposé n’est pas compté.',
  },
  productiviteCible: {
    titre: 'Productivité cible',
    quoi: 'Le CA par heure travaillée visé par le réseau, selon la part du bar : le service au bar prend plus de temps.',
    calcul: 'Cible lue dans la grille du siège selon la part du bar dans le CA du budget. Heures visées = CA ÷ cible ; ETP = heures ÷ 1 607 (temps plein annuel).',
  },
  diagnosticMarge: {
    titre: 'Écart de marge',
    quoi: 'Quand la marge réelle passe sous la marge de la caisse, ce que l’écart coûte et les causes à vérifier.',
    remplir: 'Coche les causes trouvées avec le franchisé, ajoute une phrase si besoin. L’audit de marge en magasin reste un document.',
    calcul: 'Un point de marge = 1 % du CA HT de la période. Écart en euros = CA × (marge réelle − marge de la caisse). Alerte au seuil de marge des alertes (1 point par défaut).',
  },
  questionsCalendrier: {
    titre: 'Questions à répondre',
    quoi: 'Ce qui change l’an prochain : temps forts et clients extérieurs, ou travaux, achats et emprunts.',
    remplir: 'Réponds à chaque question : « Oui » ouvre la saisie, « Rien de prévu » la marque comme vue. La carte passe à « Fait » quand tout a une réponse.',
    calcul: 'Une question a sa réponse dès qu’une saisie existe ou qu’elle est marquée « Rien de prévu ». La réponse ne change aucun calcul.',
  },
  investissements: {
    titre: 'Achats d’équipement',
    quoi: 'Ce que le magasin achète pour durer : tireuse, frigo, mobilier, caisse. Les travaux ont leur bloc.',
    remplir: 'Le montant HT, le mois de mise en service et la durée d’amortissement en années (5 ans pour un équipement, 3 pour l’informatique, souvent).',
    calcul: 'Payé TTC le mois de l’achat, TVA récupérée le mois suivant. Dotation de l’année = montant ÷ durée × mois restants ÷ 12, sous l’EBE.',
  },
  emprunts: {
    titre: 'Financements',
    quoi: 'Les prêts du magasin, un apport du franchisé dans l’année. Sans prêt saisi, les emprunts en cours sont repris des frais.',
    remplir: 'Les prêts se saisissent une fois, avec leur date (voir Prêts du magasin). L’apport : son montant et le mois où il arrive. Sans prêt saisi, pour les emprunts en cours repris des frais : le mois de la dernière échéance s’ils finissent dans l’année.',
    calcul: 'Intérêts sous l’EBE, capital dans la trésorerie. Un apport entre en trésorerie sans toucher au résultat.',
  },
  prets: {
    titre: 'Prêts du magasin',
    quoi: 'Chaque prêt du magasin, saisi une fois : ses intérêts et son capital se calculent pour l’année en cours, le budget et les années suivantes.',
    remplir: 'D’après le tableau d’amortissement de la banque : montant emprunté, taux, durée, mois de la 1re échéance, différé éventuel (mois où l’on ne paie que les intérêts). Sans le tableau : le capital restant dû juste avant la prochaine échéance, et la mensualité.',
    calcul: 'Échéances mensuelles constantes au taux fixe saisi. Intérêts du mois = capital restant dû × taux ÷ 12, le reste de l’échéance rembourse le capital. Un prêt saisi est déjà dépensé : il n’apporte pas d’argent en trésorerie, seules ses échéances en sortent. Dès qu’un prêt est saisi, les lignes « Intérêts sur emprunts » et « Capital remboursé » des frais en sont tirées ; les intérêts de comptes courants et les agios restent ceux des frais. Taux variables, échéances trimestrielles et crédit-bail ne sont pas gérés (le crédit-bail reste un loyer dans les charges externes).',
  },
  caf: {
    titre: 'Capacité d’autofinancement',
    quoi: 'L’argent que l’activité de l’année laisse au magasin pour rembourser ses emprunts et investir.',
    calcul: 'CAF = résultat net + dotations aux amortissements. Trésorerie dégagée = CAF − capital remboursé. Variation de l’année = trésorerie dégagée − investissements + emprunts et apport (hors stock et décalages de TVA). Échéances ÷ CAF : part de la CAF prise par les emprunts.',
  },
  fusion: {
    titre: 'Avant la fusion avec l’app réseau',
    quoi: 'Le CA de la caisse comparé, mois par mois, aux chiffres saisis à la main dans l’app réseau, et les magasins dont le nom a changé dans l’app réseau. À la fusion, la caisse devient la seule source du CA et les chiffres saisis dans l’app réseau sont retirés.',
    remplir: 'Un mois connu de l’app réseau mais absent de la caisse serait perdu : importe-le avant la fusion. Un magasin renommé dans l’app réseau se rattache ici, ses budgets, son réel et son équipe suivent son nouveau nom.',
    calcul: 'CA de l’app réseau = CA cave + CA bar + CA extérieur. Écart = (caisse − app réseau) ÷ app réseau, sur les mois chiffrés des deux côtés. Au-delà de 2 % sur un mois, le magasin est signalé.',
  },
  parc: {
    titre: 'Évolution du parc',
    quoi: 'Les magasins entrés et sortis du réseau chaque année, et le nombre de magasins au 31 décembre. Une sortie est une fermeture, une liquidation, une tombée d’enseigne ou une cession hors réseau. La partie claire d’une barre est prévue, pas encore faite.',
    calcul: 'Parc au 31/12 = magasins ouverts aujourd’hui, moins les ouvertures et plus les sorties qui ont eu lieu depuis (pour une année passée) ou plus les ouvertures et moins les sorties prévues d’ici là (pour l’année en cours ou à venir). Un magasin déjà ouvert sans date d’ouverture compte dans le parc mais dans aucune année ; un projet sans date n’est pas encore compté.',
  },
  // Gamme (29/12/2026)
  gammeFichiers: {
    titre: 'Mes exports de caisse',
    quoi: 'L’export du stock du jour et ceux du chiffre d’affaires des produits, pour la cave et pour le bar. Ils sont enregistrés dans l’app : ton Coach, ton Responsable Régional et la direction du réseau les voient aussi, jamais les autres franchisés.',
    remplir: 'Dépose un fichier par catégorie, tous en même temps si tu veux, ou un seul avec tout. Un fichier plus récent remplace l’ancien de la même catégorie. Le stock du bar se dépose avec celui de la cave : les deux s’additionnent. Mets exactement les dates choisies dans tes exports. Magasin ouvert en cours d’année : mets la date d’ouverture. Ensuite, garde toujours la même date de début. L’idéal est 12 mois de ventes.',
    calcul: 'Un produit absent de l’export du stock est compté comme épuisé. Une quantité négative compte pour zéro. Au bar, un fût est compté d’après ses litres. L’outil propose dès un mois de ventes. Les propositions sont à confirmer en dessous de 3 mois en bière, craft, sans alcool et softs, 6 en vin, 9 en spiritueux : seul ce qui n’a rien vendu sort alors, sauf si la place saisie ne suffit pas. Un produit apparu dans le stock depuis moins de 3 mois n’est ni arrêté ni remplacé, et ses ventes se comptent depuis son arrivée.',
  },
  gammeCommande: {
    titre: 'Quantités proposées',
    quoi: 'Ce qu’il faut commander pour couvrir les ventes de la cave et du bar jusqu’à la fin de la période, stock déduit. Compte en rayon avant d’envoyer.',
    remplir: 'Change une quantité avec − et +, carton par carton. « Commande passée » enregistre la date et les remplacements.',
    calcul: 'Ventes prévues selon la saison, plus une marge de sécurité sur les meilleures ventes, plus le stock minimum du rayon, moins le stock. Le stock minimum complète la commande jusqu’au franco.',
  },
  gammeRemplacements: {
    titre: 'Remplacements vers le cœur de gamme',
    quoi: 'Ne recommande pas un produit épuisé : mets son équivalent à la même place. Ceux qui ont le bouton « Remplacer » attendent la commande suivante. Un produit épuisé laisse sa place à son équivalent, seulement si cet équivalent manque dans le magasin. L’objectif est d’avoir tout le cœur de gamme, pas de n’avoir que lui.',
    calcul: 'Équivalent : même unité de besoin, même style, prix proche. Le gain est annuel, avec les prix et les marges du magasin, si tous les clients passent au nouveau produit.',
  },
  gammeAnalyse: {
    titre: 'Ma gamme',
    quoi: 'La cible : à chaque étage, la part de tes références suit la part de tes ventes. D’abord les whiskies face aux rhums et au reste, puis la France face à l’Écosse et à l’Irlande, puis l’entrée, le milieu et le haut de gamme. Les étages sont ceux des unités de besoin du réseau : univers, famille, sous-famille, format ou niveau de prix, puis produits. Une ligne annonce ce que tu trouves en l’ouvrant, avec les mêmes chiffres. Le montant à côté d’un produit est la valeur de son stock.',
    calcul: 'Références visées : celles d’aujourd’hui, épuisés à recommander compris, ou ta place si tu l’as saisie. Ce total se partage entre les familles selon leurs ventes à la cave, puis dans chaque famille entre ses sous-familles, puis entre les niveaux de prix. Une référence sur 2 places compte pour deux. Un écart d’un dixième, ou d’une référence et demie, est une bonne part : rien ne change, sauf si l’étage du dessus grossit ou se réduit. Trop de références (orange) : la ligne ne grossit pas, et une sous-famille n’y reçoit aucun ajout. Pas assez (vert) : elle ne se réduit pas, sauf si ta place est trop petite. Une unité de besoin s’agrandit ou se réduit, jamais les deux. À arrêter : ce qui ne s’est jamais vendu, puis ce qui rapporte moins qu’une référence de plus là où il en manque, puis les moins vendues d’une ligne qui a trop de références quand sa voisine en manque. Jamais le cœur de gamme, ce qui se vend bien ni « Ta signature ». À remplacer : une référence cœur de gamme de la même unité de besoin prend la place, même couleur ou même style, même niveau de prix. À doubler, 2 places en linéaire : quand les 2 premières références font au moins 65 % des ventes de l’unité de besoin et partent au moins 3 fois par mois ; rien d’autre ne s’ajoute alors. À ajouter : le cœur de gamme absent d’abord, deux fois plus de références au maximum. « De la gamme suit les ventes » : 100 % quand chaque unité de besoin a exactement sa part. CA et marge par an : un point de plus dans « de la gamme suit les ventes » rapporte 0,5 % du CA cave du rayon (réglable). Exemple : 75 % à 88 %, 13 points, 6,5 % de CA en plus. Le gain s’affiche là où la part des références se rapproche de celle des ventes. Un produit arrêté ne fait perdre aucune vente, ses voisins les reprennent ; un cœur de gamme reprend celles du produit qu’il remplace, et 20 % de plus (réglable). C’est une estimation, à mesurer en magasin. Stock récupéré : la valeur au prix d’achat de ce qui s’arrête ou se remplace. Dans la bière, le sol se compare au sol et la crémaillère à la crémaillère. Ventes : en euros hors taxes, ramenées à un mois moyen de l’année, saison comprise (indices dans Réglages, Saisonnalité). Niveaux de prix : les seuils des unités de besoin du réseau, pour le vin en 75 cl et les spiritueux. Un produit qui n’est pas à la centrale est rangé d’après son nom ; un whisky d’origine inconnue se précise en l’ouvrant. Au bar : ce qui se vend au bar et jamais à la cave, hors de la place et des parts. Grands crus : les vins tranquilles à 35 € et plus, dans un meuble à part, hors de la place et des parts des vins. Un produit jamais vendu est rangé par un prix estimé. Coffrets hors gamme.',
  },
  gammeGarder: {
    titre: 'À garder',
    quoi: 'Tout le reste est ton choix : recommande ce qui se vend. Les craft tournent, sans remplacement un pour un.',
    calcul: 'Se vend bien : au moins autant que la moitié des produits de son unité de besoin, ou dans ceux qui font 80 % du chiffre d’affaires.',
  },
  gammePlace: {
    titre: 'Ma place en magasin',
    quoi: 'Combien de références, ou d’emplacements au sol, tes rayons et tes meubles peuvent recevoir. Tant qu’il reste de la place, faire entrer un produit n’en fait sortir aucun.',
    remplir: 'Compte tes meubles : le nombre de références possibles s’en déduit. Vin : 5 niveaux, 2 à 4 références chacun. Spiritueux : 4 niveaux, 8 à 10 chacun. Sans alcool et softs : 5 niveaux de 5, plus les bières posées au sol. Pour la bière, mets le nombre d’emplacements au sol et de références en crémaillère. Mets 0 pour revenir à la place d’aujourd’hui.',
    calcul: 'Références visées : exactement ta place, une fois saisie, épuisés à recommander compris. De la place en plus : elle va à ce que les clients achètent, le cœur de gamme absent d’abord. Pas assez de place : ce qui rapporte le moins sort, jamais le cœur de gamme en rayon ni les meilleures ventes. Sans place saisie : à peu près le nombre d’aujourd’hui. Réduire est possible quand au moins 20 % des références ne se vendent pas. Ajouter est conseillé quand presque tout se vend et que 60 % des références partent en moins de 3 mois.',
  },
  gammePresence: {
    titre: 'La place de chaque unité de besoin',
    quoi: 'Une unité de besoin regroupe les produits équivalents pour le client. Elle a trop de place quand elle en prend plus qu’elle ne fait de ventes. Les vins de ta région ont droit à plus de place.',
    calcul: 'Part de la place comparée à la part du chiffre d’affaires de la cave, dans le même univers (les ventes du bar servent à la commande) ; pour la bière, le sol et la crémaillère se comptent à part. La place se compte en références, et en emplacements pour la bière au sol : une pile de caisses, quelle que soit sa hauteur. Une bière qui vend 3 fois plus qu’une bière au sol ordinaire, et dont 48 bouteilles partent en moins de 3 mois, mérite 2 emplacements.',
  },
  gammeGains: {
    titre: 'Ce que tu gagnes',
    quoi: 'Si tu appliques toute la liste : une estimation hors taxes, avec les prix et les marges du magasin. Ce n’est pas une promesse.',
    calcul: 'Trésorerie : ton stock moins le stock utile, avec les nouveaux produits. Elle se libère une seule fois, avant remises. Le cœur de gamme visé est celui qui tient dans ta place. Le minimum en rayon et un carton entamé ne comptent jamais comme du surplus. Stock à faire baisser : les 10 plus gros surplus par univers, au-dessus du stock maximum, à partir de 50 €. Les marges de l’export sont hors promotions de la centrale. Marge par an : un remplaçant reprend les ventes de l’ancien, à sa propre marge. Plus la gamme suit les ventes, plus elle répond aux clients : chaque point gagné rapporte 0,5 % du CA cave du rayon (réglable). Un produit arrêté ne fait perdre aucune vente, ses voisins les reprennent. C’est une estimation, à mesurer dans nos magasins. Les clients en plus et les paniers plus gros ne sont pas comptés à part.',
  },
  gammeTresorerie: {
    titre: 'Stock utile',
    quoi: 'Le stock minimum des références qui restent, plus les ventes entre deux livraisons. Hors coffrets et fûts, au prix d’achat hors taxes.',
    calcul: 'Partout au moins 24 par bière au sol, 6 en crémaillère, 6 par vin et 2 par vin qui tourne peu. Au-delà, le stock maximum de chaque famille : 12 mois de ventes en spiritueux, 6 en vin, 3 en craft, 2 ailleurs. Le minimum d’une référence lente peut durer jusqu’à un an.',
  },
  gammeReglages: {
    titre: 'Règles de commande',
    quoi: 'Les mêmes pour tous les magasins. Les valeurs de départ conviennent à la plupart des magasins. Les meilleures ventes sont celles qui font 80 % du chiffre d’affaires.',
    calcul: 'Stock maximum : à 3 mois, un produit qui vend 10 bouteilles par mois ne dépasse pas 30, sauf minimum en rayon ; 0 = pas de limite. Durée de vie : seulement la craft et les bières allemandes en 50 cl. La date écrite sur le produit passe avant. Saisonnalité : 1 = un mois moyen, 2 = deux fois plus de ventes.',
  },
} satisfies Record<string, TexteAide>

export type SujetAide = keyof typeof AIDE

// Sujet d'aide d'une clé d'hypothèse (« flux/cave », « marge/cave/Bière », « hausseSalaires »…)
export function sujetDeCle(cle: string): SujetAide | null {
  const t = cle.split('/')[0]
  const parType: Record<string, SujetAide> = { flux: 'tickets', panier: 'panier', mix: 'mix', evolution: 'evolution', univers: 'univers', marge: 'marge', demarque: 'demarque', hausseSalaires: 'hausseSalaires', inflationFrais: 'inflationFrais' }
  return parType[t] ?? null
}
