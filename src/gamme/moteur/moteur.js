// Moteur de l'outil « Gamme », repris tel quel de l'outil HTML autonome (Joseph, 29/12/2026) : mêmes règles, mêmes
// résultats (les phrases des actions « marge » et « déstockage » changent). Calcul pur, sans écran ni base ; types publics dans moteur.d.ts, règles dans docs/regles-metier.md.
const E = (() => {
  const nz = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[’']/g, ' ')
      .replace(/[^A-Z0-9.,°]+/g, ' ')
      .trim()
  const has = (s, r) => new RegExp(r).test(s)
  /* ---- Rayons : règles de tampon, de carton et de durée maxi ---- */
  const RAYONS = {
    sol: { n: 'Bière au sol', t: [24, 24], lot: 12 },
    crem: { n: 'Bière en crémaillère', t: [2, 2], lot: 12 },
    b75: { n: 'Bière 75 cl et plus', t: [2, 2], lot: 6 },
    mini: { n: 'Mini-fûts', t: [1, 0], lot: 1 },
    vin: { n: 'Vin 75 cl', t: [3, 1], lot: 6 },
    vinf: { n: 'BIB et magnums', t: [1, 0], lot: 1 },
    spi: { n: 'Spiritueux', t: [1, 0], lot: 1 },
    sa: { n: 'Sans alcool', t: [6, 2], lot: 12 },
    soft: { n: 'Softs', t: [12, 6], lot: 24 },
    epi: { n: 'Épicerie et saucissons', t: [6, 0], lot: 12 },
    cof: { n: 'Coffrets et compositions', t: [0, 0], lot: 1 },
  }
  const UNIV = { Bière: ['sol', 'crem', 'b75', 'mini'], Vin: ['vin', 'vinf'], Spiritueux: ['spi'], 'Sans alcool et softs': ['sa', 'soft'], Épicerie: ['epi'] }
  /* ---- Unités de besoin fines du sans alcool, des softs et de l'épicerie (Joseph, 30/12/2026) : l'ancien cœur de gamme n'en
     avait qu'une par famille, un cola y passait pour l'équivalent d'un kombucha. Premier motif trouvé, sinon la dernière. ---- */
  const SOFT_SA = 'Cocktails sans alcool prêts à boire'
  const FINES = {
    'Bières sans alcool': [
      ['Bières sans alcool IPA', '\\bIPA\\b|PALE ALE|HAZY|\\bNEIPA\\b|PUNK AF|WEIRD WEATHER|DELTA ZERO'],
      ['Bières sans alcool blanches', 'BLANCHE|WEISS|WEIZEN|\\bWIT\\b'],
      ['Bières sans alcool brunes et ambrées', 'STOUT|PORTER|BRUNE|AMBREE|ROUSSE|MOTOR OIL'],
      ['Bières sans alcool fruitées', 'KRIEK|PECHE|FRUIT|TROPICAL|ROUGE|CITRON|GOSE|SOUR|LIEFMANS|FRAMBOISE|ANANAS|PAMPLEMOUSSE|RADLER|CERISE'],
      ['Bières sans alcool blondes'],
    ],
    'Vins sans alcool': [
      ['Vins sans alcool effervescents', 'BULLES|EFFERV|PETILL|SPARK|BRUT|BLANC DE BLANCS'],
      ['Vins sans alcool rosés', 'ROSE\\b'],
      ['Vins sans alcool rouges', 'ROUGE|PINOT NOIR|MERLOT|CABERNET|SYRAH|GAMAY'],
      ['Vins sans alcool blancs'],
    ],
    'Spiritueux et apéritifs sans alcool': [
      [SOFT_SA, 'MOCKTAIL|\\b(20|25|33) ?CL\\b'],
      ['Rhums et whiskies sans alcool', 'RHUM|\\bRUM\\b|RHHM|SPICED|WHISK|MALT|AGAVE|DARK CANE|SPIRITS ?-? ?W\\b'],
      ['Gins et botaniques sans alcool', '\\bGIN\\b|\\bG\\.|BOTANIC|CITADELLE|JARDINS|JNPR|FYNBOS'],
      ['Apéritifs et liqueurs sans alcool'],
    ],
    'Softs et mixers': [
      [SOFT_SA, 'COCKTAIL|MOCKTAIL|MOJITO|SPRITZ|\\bMULE\\b|DAIQUIRI|PALOMA|\\bG ?&? ?T\\b'],
      ['Sirops et sucres', 'SIROP|GRENADINE|SUCRE DE CANNE|JUS DE CITRON'],
      ['Kombuchas et kéfirs', 'KOMBU|KEFIR'],
      ['Tonics et ginger beers', 'TONIC|TONIQUE|GINGER BEER|GINGER ALE'],
      ['Thés glacés et matés', '\\bTHE\\b|TEA\\b|TEEZ|\\bMATE\\b|INFUS'],
      ['Colas', 'COLA|\\bCOCA\\b|ROYAL CROWN|PEPSI'],
      ['Eaux', '\\bEAU\\b|PERRIER|EVIAN|VITTEL|BADOIT|PELLEGRINO|CRISTALINE|VOLVIC'],
      ['Limonades et sodas', 'LIMONADE|SODA|ORANGINA|SCHWEPPES|SPRITE|LEMON|ENERGY'],
      ['Jus et boissons aux fruits', '\\bJUS\\b|NECTAR|SCHORLE|CIDR|OASIS|RAUCH|CARAIBOS|GRANITH|SPUNKY|SPARKLING|PETILLANT|BULLES DE|POMME|FRUIT'],
      ['Limonades et sodas'],
    ],
    Épicerie: [
      ['Sauces et condiments', '^SAUCE|KETCHUP|MAYO|^MOUTARDE|CONFIT DE BIERE'],
      ['Chips et biscuits salés', 'CHIPS|BRETZEL|GRESSIN|CRACKER'],
      ['Saucissons et charcuterie', 'SAUCISS|CHORIZO|SPANIOLO|COPPA|JAMBON'],
      ['Terrines, pâtés et rillettes', 'TERRINE|RILLETTE|\\bA ?&? ?J\\b|\\bPATE\\b|FOIE|EMIETT'],
      ['Tartinables', 'TARTIN|HOUMOUS|TAPENADE|CREME DE|DELICE DE'],
      ['Épicerie sucrée', 'CHOCO|CROC\\b|CARAMEL|CONFITURE|NOUGAT|MERINGUE|\\bM M\\b|COOKIE|CARRES|PEPITES|GRIOTTINES'],
      ['Chips et biscuits salés', 'SABLES?\\b|BISCUIT'],
      ['Autre épicerie'],
    ],
  }
  const noms = (f) => new Set(FINES[f].map((x) => x[0])),
    SOFTS = noms('Softs et mixers'),
    EPI = noms('Épicerie')
  // Portos et vins doux naturels : avec les liqueurs et les crèmes, en spiritueux (Joseph, 31/12/2026, 13 h 47)
  const MUTES = 'PORTO\\b|TAWNY|RUBY\\b|PINEAU(?! D AUNIS)|MACVIN|BANYULS|MAURY\\b|RIVESALTES'
  const fine = (ub, nom, code) => {
    if (/^Anisés/.test(ub) && (/^(V|SPO)/.test(code || '') || has(nz(nom), MUTES))) return 'Portos et vins doux'
    if (!FINES[ub]) return ub
    const s = nz(nom)
    if (ub !== 'Épicerie' && has(s, 'COFFRET|BOURRICHE')) return 'Coffrets et compositions sans alcool'
    return FINES[ub].find((x) => !x[1] || has(s, x[1]))[0]
  }
  const estFine = (ub) => SOFTS.has(ub) || EPI.has(ub) || /sans alcool/.test(ub)
  function rayonOf(ub) {
    if (/^(Coffrets)/.test(ub)) return 'cof'
    if (ub === 'Mini-fûts') return 'mini'
    if (/^Craft/.test(ub) || ub === 'Cidres') return 'crem'
    if (/^(Bouteilles 75|Magnums 1,5)/.test(ub)) return 'b75'
    if (/(25-33 cl|50 cl)$/.test(ub)) return 'sol'
    if (/^(BIB|Magnums de vin)/.test(ub)) return 'vinf'
    if (/^(Rouge|Blanc |Rosé|Moelleux|Champagne|Crémants|Bulles)/.test(ub)) return 'vin'
    if (SOFTS.has(ub)) return 'soft'
    if (/sans alcool/.test(ub)) return 'sa'
    if (EPI.has(ub)) return 'epi'
    return 'spi'
  }
  function universOf(ub) {
    const r = rayonOf(ub)
    if (r === 'cof') return /vin/.test(ub) ? 'Vin' : /spirit/.test(ub) ? 'Spiritueux' : /sans alcool/.test(ub) ? 'Sans alcool et softs' : 'Bière'
    return Object.keys(UNIV).find((u) => UNIV[u].includes(r))
  }
  /* ---- Saisonnalité : 12 indices par mois, ramenés à une moyenne de 1 ---- */
  const SAISONS = {
    rose: ['Vins rosés', [0.3, 0.3, 0.5, 0.9, 1.5, 1.9, 2.3, 2, 1.1, 0.5, 0.3, 0.4]],
    bulles: ['Champagne et bulles', [0.6, 0.7, 0.7, 0.9, 1, 1, 0.9, 0.9, 0.7, 0.7, 1.1, 2.8]],
    rouge: ['Vins rouges', [1, 1, 1, 0.95, 0.85, 0.75, 0.7, 0.75, 0.95, 1.15, 1.2, 1.7]],
    blanc: ['Vins blancs secs', [0.85, 0.85, 0.9, 1, 1.05, 1.05, 1.1, 1.1, 0.95, 0.95, 0.95, 1.25]],
    moel: ['Vins moelleux', [0.8, 0.8, 0.85, 0.9, 0.9, 0.8, 0.8, 0.8, 0.9, 1, 1.3, 2.15]],
    bib: ['BIB', [0.8, 0.8, 0.9, 1, 1.15, 1.25, 1.3, 1.25, 1, 0.9, 0.85, 0.8]],
    blonde: ['Bières blondes et pils', [0.8, 0.8, 0.85, 0.95, 1.1, 1.25, 1.35, 1.25, 1, 0.9, 0.85, 0.9]],
    blanche: ['Bières blanches', [0.6, 0.6, 0.75, 1, 1.25, 1.5, 1.6, 1.5, 1, 0.75, 0.65, 0.8]],
    fruit: ['Bières fruitées', [0.8, 0.8, 0.9, 1, 1.15, 1.25, 1.3, 1.25, 1, 0.85, 0.8, 0.9]],
    hiver: ['Triples, ambrées, brunes', [1.05, 1.05, 1, 0.95, 0.9, 0.85, 0.8, 0.85, 0.95, 1.1, 1.2, 1.3]],
    craft: ['IPA et craft', [0.9, 0.9, 0.95, 1, 1.05, 1.1, 1.1, 1.05, 1, 0.95, 0.95, 1.05]],
    mini: ['Mini-fûts', [0.7, 0.7, 0.8, 1, 1.1, 1.3, 1.35, 1.25, 0.9, 0.8, 0.8, 1.3]],
    cadeau: ['Coffrets et compositions', [0.4, 0.45, 0.5, 0.55, 0.7, 1.5, 0.55, 0.5, 0.5, 0.7, 1.7, 3.9]],
    brun: ['Whisky, rhum, cognac', [0.7, 0.7, 0.75, 0.8, 0.8, 1.15, 0.75, 0.7, 0.75, 0.9, 1.3, 2.7]],
    arr: ['Rhums arrangés et punchs', [0.7, 0.7, 0.8, 0.9, 1.05, 1.25, 1.35, 1.25, 0.9, 0.8, 0.95, 1.35]],
    aper: ['Gin, vodka, apéritifs', [0.7, 0.75, 0.85, 0.95, 1.1, 1.3, 1.3, 1.2, 0.9, 0.8, 0.9, 1.25]],
    liq: ['Liqueurs et crèmes', [0.8, 0.8, 0.8, 0.85, 0.85, 0.85, 0.8, 0.8, 0.85, 1, 1.3, 2.3]],
    sa: ['Sans alcool', [1.2, 0.9, 0.9, 1, 1.05, 1.15, 1.25, 1.2, 0.95, 0.85, 0.8, 0.85]],
    soft: ['Softs', [0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.35, 1.3, 1, 0.9, 0.8, 0.85]],
    epi: ['Épicerie', [0.8, 0.8, 0.85, 0.95, 1, 1.1, 1.1, 1.1, 0.9, 0.9, 1.1, 1.4]],
  }
  function saisonOf(ub) {
    if (SOFTS.has(ub)) return 'soft'
    if (EPI.has(ub)) return 'epi'
    if (/sans alcool/.test(ub) && !/^Coffrets/.test(ub)) return 'sa'
    if (/^Rosé/.test(ub)) return 'rose'
    if (/^(Champagne|Crémants|Bulles)/.test(ub)) return 'bulles'
    if (/^Coffrets/.test(ub)) return 'cadeau'
    if (/^Rouge/.test(ub) || ub === 'Magnums de vin') return 'rouge'
    if (/^Moelleux/.test(ub)) return 'moel'
    if (ub === 'BIB') return 'bib'
    if (/^Blondes légères|^Cidres|^Fût : Pils/.test(ub)) return 'blonde'
    if (/^Blanches|^Fût : Blanches/.test(ub)) return 'blanche'
    if (/^Blanc /.test(ub)) return 'blanc'
    if (/^Fruitées|^Fût : Fruit/.test(ub)) return 'fruit'
    if (/^Blondes de car|^Ambrées|^Brunes|^Fût : (Tripl|Rouss|Stout)|^(Bouteilles 75|Magnums 1,5)/.test(ub)) return 'hiver'
    if (ub === 'Mini-fûts') return 'mini'
    if (/^Rhum Arr/.test(ub)) return 'arr'
    if (/^(Gin|Vodka|Anis)/.test(ub)) return 'aper'
    if (/^(Liqueurs|Crèmes|Portos)/.test(ub)) return 'liq'
    if (/^(Whisky|Rhum|Cognac)/.test(ub)) return 'brun'
    return 'craft'
  }
  /* ---- Vins de la région du magasin ---- */
  const REGIONS = {
    'Auvergne-Rhône-Alpes': /Rhône|Beaujolais|Savoie/,
    'Bourgogne-Franche-Comté': /Bourgogne|Beaujolais|Jura/,
    Bretagne: /Loire/,
    'Centre-Val de Loire': /Loire/,
    Corse: /Corse/,
    'Grand Est': /Alsace|Champagne/,
    'Hauts-de-France': /Champagne/,
    'Île-de-France': null,
    Normandie: null,
    'Nouvelle-Aquitaine': /Bordeaux|Sud-Ouest/,
    Occitanie: /Languedoc|Sud-Ouest/,
    'Pays de la Loire': /Loire/,
    'Provence-Alpes-Côte d’Azur': /Provence|Rhône/,
  }
  /* ---- Classement automatique ---- */
  const reg = [
    [
      'Bourgogne',
      'BOURGOGNE|CHABLIS|MACON|BEAUNE|MEURSAULT|POMMARD|VOLNAY|GEVREY|NUITS|MERCUREY|GIVRY|RULLY|MONTAGNY|POUILLY FUISSE|SAINT VERAN|ST VERAN|MARSANNAY|SAVIGNY|SANTENAY|CHASSAGNE|PULIGNY|VIRE CLESSE|ALOXE|FIXIN|IRANCY|ALIGOTE|LADOIX|BOUZERON|POUILLY VINZELLES|AUXEY|MONTHELIE|VOSNE|CHAMBOLLE|MOREY|CORTON|COTEAUX BOURGUIGNONS',
    ],
    ['Beaujolais', 'BEAUJOLAIS|MORGON|FLEURIE|BROUILLY|CHENAS|JULIENAS|MOULIN A VENT|LYONNAIS|CHIROUBLES|REGNIE|SAINT AMOUR'],
    [
      'Bordeaux',
      'BORDEAUX|MEDOC|GRAVES|EMILION|POMEROL|BLAYE|COTES DE BOURG|PAUILLAC|MARGAUX|FRONSAC|CASTILLON|PESSAC|ESTEPHE|JULIEN|MOULIS|LISTRAC|LUSSAC|PUISSEGUIN|HAUT MEYREAU|ENTRE DEUX MERS',
    ],
    [
      'Vallée du Rhône',
      'RHONE|CHATEAUNEUF|GIGONDAS|VACQUEYRAS|CAIRANNE|RASTEAU|CROZES|HERMITAGE|CORNAS|SAINT JOSEPH|ST JOSEPH|CONDRIEU|VENTOUX|LUBERON|LIRAC|TAVEL|ARDECHE|VIOGNIER|COSTIERES|VINSOBRES|GRIGNAN|BEAUMES|RHODANIENNES|SEGURET|SABLET',
    ],
    [
      'Loire',
      'LOIRE|MUSCADET|CHINON|BOURGUEIL|SAUMUR|SANCERRE|MENETOU|QUINCY|TOURAINE|CHEVERNY|ANJOU|VOUVRAY|MONTLOUIS|SAVENNIERES|REUILLY|POUILLY FUME|FIEFS|VALENCAY|AUVERGNE|AUNIS|COTE ROANNAISE',
    ],
    [
      'Languedoc-Roussillon',
      'LANGUEDOC|ROUSSILLON|MINERVOIS|CORBIERES|FAUGERES|FITOU|PIC SAINT LOUP|PIC ST LOUP|TERRASSES DU LARZAC|CHINIAN|PAYS D OC|IGP OC|HERAULT|THONGUE|LIMOUX|PICPOUL|COLLIOURE|CLAPE|CEVENNES|THAU|AUDE|CATALANES|\\bGARD\\b|SAINT GUILHEM|CABARDES',
    ],
    [
      'Sud-Ouest',
      'CAHORS|MADIRAN|GAILLAC|GASCOGNE|BERGERAC|FRONTON|BUZET|MARCILLAC|JURANCON|BEARN|IROULEGUY|PECHARMANT|DURAS|TARN|COMTE TOLOSAN|SAINT MONT|UBY|COLOMBARD|TARIQUET',
    ],
    ['Provence et Corse', 'PROVENCE|BANDOL|CORSE|PATRIMONIO|AJACCIO|ILE DE BEAUTE|CASSIS|VAR |MEDITERRANEE|BAUX'],
    ['Alsace, Jura et Savoie', 'ALSACE|RIESLING|GEWURZ|JURA|ARBOIS|SAVOIE|SYLVANER|CHIGNIN|APREMONT|SAVAGNIN'],
    [
      'Vins du monde',
      'ITALI|ESPAGN|CHILI|ARGENTIN|AUSTRAL|PORTUGA|RIOJA|CHIANTI|PRIMITIVO|MALBEC|PUGLIA|TOSCAN|SICIL|MONTEPULCIANO|VALPOLICELLA|DOURO|AFRIQUE|ZELANDE|CALIFORNI|VINHO|TERRE SICILIANE|MENDOZA|NERO D AVOLA|RIBERA|RUEDA|ALLEMAG|GRECE|LIBAN|HONGRI|BARDOLINO|BARBERA|BAROLO|LANGHE|CATALOGNE|PRIORAT|ALENTEJO',
    ],
  ]
  // Un whisky se range par son nom : pays par pays, l'Écosse par ses distilleries et ses embouteilleurs. Un nom inconnu n'est plus compté
  // en Écosse (Joseph, 31/12/2026) : son origine reste « non précisée », et la part de l'Écosse est juste.
  const whis = [
    [
      'France',
      'AIKAN|ARMORIK|ARLETT|BELLEVOYE|BRAME|1107|EVADE|EDDU|FONTAGARD|ROZELIEUR|BREUIL|HAUTES GLACES|COUVREUR|SOLIGNY|LAFERT|OFFRIAN|TWENTY|GWALARN|FRENCH(?! OAK)|FRANCAIS|WARENGHEM|KORNOG|GLANN AR MOR|YEUN ELEZ|BLACK MOUNTAIN|NAGUELANN|MOON HARBOUR|UBERACH|BERCLOUX|ALFRED GIRAUD|KUENTZ|VILANOVA|TERRE DE CERES|TERRE DE SILENE|POINTE BLANCHE|ROUGET DE L|LEHMANN|P ?&? ?M SINGLE|NINKASI|CASTAN\\b|DOMAINE MAVELA|MICHARD|MENHIR|DREUM|GRAND SOLAGE|\\bHEPP\\b|MEYER|WOLFBERGER|ELSASS|ALSAC|BRETON|BRETAGNE|\\bBZH\\b|LORRAINE|CORSE|ALTORE|VERCORS|SEQUOIA|JEAN BOYER|GALAAD|BM SIGNATURE|BORNICHE|ERGASTER|DISTILLERIE|DOMAINE|CHATEAU|OUCHE NANON|GOUDALE|HAGMEYER|BASTILLE|HEXAGON|BRENNE|JULHES|NORTHMAEN|KAERILIS|AR LOCH|CELTIC WHISKY',
    ],
    [
      'Irlande',
      'BUSHMILLS|GLENDALOUGH|JAMESON|LAMBAY|CONNELL|REDBREAST|TEELING|WHISTLER|WEST CORK|DUBLINER|CONNEMARA|(GREEN|YELLOW|BLUE|RED) SPOT|NATTERJACK|POGUES|SEXTON|WATERFORD|IRISH|TULLAMORE|KILBEGGAN|MIDLETON|SLANE\\b|WRITERS|KNAPPOGUE|CLONAKILTY|DINGLE|DUNVILLE|\\bPOWERS\\b|DUBLIN|IRLANDE|IRELAND|PADDY|TYRCONNELL|\\bHYDE\\b|DRUMSHANBO|PROPER (NO )?TWELVE|ROE (& |AND )?CO\\b|GREENORE|SILKIE|CLONTARF|CORRY|METHOD (& |AND )?MADNESS|BUSKER|\\bEGAN.?S?\\b|KINAHAN|FERCULLEN',
    ],
    [
      'Japon',
      'HAKUSHU|ICHIRO|NIKKA|TOTTORI|AKASHI|HATOZAKI|MARS |TOGOUCHI|YAMAZAK|KURAYOSHI|HIBIKI|JAPON|JAPAN|KARUIZAWA|CHICHIBU|HANYU|YOICHI|MIYAGIKYO|KANOSUKE|TENJAKU|KAIYO|AMAHAGAN|AKKESHI|SAKURAO|KUJIRA|SUNTORY|FUJI\\b|FUJIMI|FUJI-SANROKU|SHINSHU|KOMAGATAKE|\\bIWAI\\b|TOKINOKA|\\bENSO\\b|SHIZUOKA|NAGAHAMA|KENSEI|KAMIKI|YAMAZAKURA|SHIBUI|UMIKI|\\bFUYU\\b|YAMATO|HOKKAIDO|NOBUSHI|\\bKIRIN\\b',
    ],
    ['Reste du monde', 'KAVALAN|KYRO|PENDERYN|COTSWOLDS|MACKMYRA|PAUL JOHN|\\bLAKES\\b|TAIWAN|AMRUT|INDRI\\b|RAMPUR|STARWARD|STAUNING|HIGH COAST|SMOGEN|SLYRS|\\bPUNI\\b|\\bOMAR\\b|CANADIAN|CROWN ROYAL|BIMBER|MILLSTONE|BELGIAN OWL|INDIAN?\\b|\\bINDE\\b|ISRAEL|MILK (& |AND )?HONEY|SWED|SUEDE|FINLAND|NORVEGE|DANEMARK|DANISH|TASMANIA|SULLIVAN|AUSTRALI|ZELANDE|ZEALAND|SOUTH AFRICA|THREE SHIPS|CANADA|ITALI|ESPAGN|ALLEMA|GERMAN|SUISSE|SWISS|BELG|GOLDLYS|FILLIERS|HOLLAND|ZUIDAM|WELSH|GALLES|ENGLISH|ANGLETERRE|FILEY BAY|NANTOU|TEERENPELI'],
    [
      'Écosse',
      'GLEN|ARDBEG|CAOL ?ILA|LAGAVULIN|TALISKER|LAPHROAIG|BOWMORE|MACALLAN|DALMORE|ISLAY|\\bOBAN\\b|\\bARRAN\\b|\\bJURA\\b|BENRO|BENRIACH|BENRINNES|BEN NEVIS|BRUICH|OCTOMORE|PORT CHARLOTTE|SMOKEHEAD|BALVENIE|ABERLOUR|ABERFELDY|ALLT|ANCNOC|ARDMORE|ARDNA|AUCHENTOSHAN|AUCHROISK|AULTMORE|AILSA BAY|BALBLAIR|BALLANTINE|BIG PEAT|MISTER PEAT|PEAT MONSTER|BLACK BOTTLE|BLADNOCH|BLAIR ATHOL|\\bBRORA\\b|BUNNAHABHAIN|CAMERONBRIDGE|CARDHU|CHIVAS|CLYNELISH|COMPASS BOX|COPPER DOG|CRAGGANMORE|CRAIGELLACHIE|CUTTY SARK|DAILUAINE|DALWHINNIE|DEANSTON|DEWAR|DOUGLAS LAING|DUNCAN TAYLOR|EDRADOUR|FAMOUS GROUSE|FETTERCAIRN|GORDON (& |ET )?MACPHAIL|HIGHLAND|HUNTER LAING|INVERGORDON|JOHNNIE WALKER|KILCHOMAN|KILKERRAN|KNOCKANDO|LABEL 5|LEDAIG|LINKWOOD|LOCH LOMOND|LOCHLEA|LONGMORN|LONGROW|HAZELBURN|MANNOCHMORE|MONKEY SHOULDER|MORTLACH|NAKED MALT|NAKED GROUSE|OLD MALT CASK|OLD PARTICULAR|PULTENEY|PORT ELLEN|RAASAY|ROCK ISLAND|ROYAL BRACKLA|SAMAROLI|SCALLYWAG|\\bSCAPA\\b|SCOTCH|SIGNATORY|SINGLETON|SPEYSIDE|SPEYBURN|SPRINGBANK|STRATHISLA|TAMDHU|TAMNAVULIN|TIMOROUS|TOBERMORY|TOMATIN|TOMINTOUL|TORABHAIG|TULLIBARDINE|WEMYSS|WOLFBURN|CAMPBELTOWN|LOWLAND|WILLIAM LAWSON|CLAN CAMPBELL|ELEMENT FUSION|ECOSSE|ECOSSAIS|SCOTLAND|CADENHEAD|ADELPHI|BERRY BRO|PORT ASKAIG|LOCHNAGAR|STRATHMILL|STRATHCLYDE|TEANINICH|TORMORE|INCHGOWER|INCHMURRIN|CROFTENGEA|CAPERDONICH|DUFFTOWN|GIRVAN|KININVIE|LITTLEMILL|MACDUFF|MILTONDUFF|NORTH BRITISH|ROSEBANK|SPEYMALT|HEBRID|\\bSKYE\\b|WHYTE (& |AND )?MACKAY|\\bJ ?& ?B\\b|\\bGRANT.?S?\\b|TEACHER|\\bBELL.?S\\b|VAT 69|BOUTIQUE.?Y|MURRAY MCDAVID|CARN MOR|JAMES EADIE|NC.?NEAN|DAFTMILL|KINGSBARNS|LINDORES|\\bLAGG\\b|MACHRIE|FINLAGGAN|SHEEP DIP|SPICE TREE|HEDONISM|SCOTS\\b',
    ],
    [
      'États-Unis',
      'BLANTON|BULLEIT|EAGLE RARE|ELIJAH|PLATTE|WOODFORD|WELLER|WILLETT|YELLOWSTONE|BUFFALO TRACE|MAKER|FOUR ROSES|JACK DANIEL|MICHTER|SAZERAC|WILD TURKEY|KNOB CREEK|BASIL HAYDEN|JIM BEAM|OLD FORESTER|EVAN WILLIAMS|HEAVEN HILL|RITTENHOUSE|PIKESVILLE|TENNESSEE|KENTUCKY|UNCLE NEAREST|BOURBON|NOAH.?S MILL|ROWAN.?S CREEK|OLD GRAND|OLD CROW|VAN WINKLE|BOOKER|\\b1792\\b|ANGEL.?S ENVY|HUDSON|WESTLAND|BALCONES|WIDOW JANE|HIGH WEST|DICKEL|GENTLEMAN JACK|EARLY TIMES|\\bRYE\\b|STRAIGHT|\\bCORN\\b|AMERICAN|\\bUSA\\b|TEXAS|LARCENY|REBEL YELL',
    ],
  ]
  const ORIGINE_INCONNUE = 'Whisky Origine non précisée'
  const whisky = (s) => {
    const w = whis.find((x) => has(s, x[1]))
    if (w) return 'Whisky ' + w[0]
    // Sans pays ni distillerie connue, on déduit (Joseph, 31/12/2026, 12 h 42) : « whiskey » s'écrit ainsi en Irlande, et un âge d'au moins
    // 10 ans est presque toujours écossais. Le reste se précise dans l'app, sur le produit.
    return has(s, 'WHISKEY') ? 'Whisky Irlande' : has(s, '\\b([1-4]\\d) ?(ANS|YO|Y\\.O|YEARS?)\\b') ? 'Whisky Écosse' : ORIGINE_INCONNUE
  }
  function vin(s) {
    if (has(s, 'MAGNUM|JEROBOAM|MATHUSALEM|MATUSALEM|BALTHAZAR|SALMANAZAR|NABUCHODONOSOR')) return 'Magnums de vin'
    if (has(s, 'BIB\\b|\\b(3|5|10) ?L\\b|BAG IN')) return 'BIB'
    if (has(s, 'MAGNUM|150 ?CL|1[.,]5 ?L|JEROBOAM')) return 'Magnums de vin'
    if (has(s, 'COFFRET|BOURRICHE|CALENDRIER|VALISETTE')) return 'Coffrets vin'
    if (has(s, 'CHAMPAGNE')) return 'Champagne'
    if (has(s, 'CREMANT|BLANC DE BLANCS BRUT|METHODE TRAD|FINES BULLES|SAUMUR BRUT|BLANQUETTE')) return 'Crémants et bulles de France'
    if (has(s, 'PROSECCO|CAVA\\b|MOSCATO|LAMBRUSCO|SPUMANTE|FRIZZANTE')) return 'Bulles du monde'
    if (has(s, 'EFFERVESCENT|PETILLANT|BULLES|MOUSSEUX')) return 'Crémants et bulles de France'
    if (has(s, MUTES)) return 'Portos et vins doux'
    if (has(s, 'MOELLEUX|LIQUOREUX|DOUX|SAUTERNES|LAYON|MONBAZILLAC|LOUPIAC|CADILLAC|PACHERENC|GROS MANSENG|VENDANGES? TARD|MUSCAT|COTEAUX DE L AUBANCE|N°4'))
      return 'Moelleux et liquoreux'
    let r = (reg.find((x) => has(s, x[1])) || ['Vin de France'])[0]
    let c = has(s, 'ROSE\\b|ROSES\\b|TAVEL')
      ? 'Rosé'
      : has(s, 'BLANC')
        ? 'Blanc'
        : has(s, 'ROUGE')
          ? 'Rouge'
          : has(
                s,
                'CHABLIS|MUSCADET|MEURSAULT|PULIGNY|POUILLY|VERAN|SAUVIGNON|CHARDONNAY|VIOGNIER|RIESLING|PICPOUL|ALIGOTE|COLOMBARD|SANCERRE|QUINCY|CHENIN|VOUVRAY|CONDRIEU|GEWURZ',
              )
            ? 'Blanc'
            : 'Rouge'
    if (c === 'Rosé' && !has(r, 'Provence|Vin de France')) r = 'Autres régions de France'
    if (c === 'Rosé' && r === 'Autres régions de France') return 'Rosé Autres régions de France'
    return c + ' ' + r
  }
  function spi(s) {
    if (has(s, 'COFFRET|CALENDRIER|BOURRICHE|TRILOGIE|MINIATURE')) return 'Coffrets spiritueux'
    if (has(s, 'SANS ALCOOL|0[.,]0')) return 'Spiritueux et apéritifs sans alcool'
    if (has(s, 'CREAM|CREMA|CREME')) return 'Crèmes'
    if (has(s, 'LIQUEUR|LIMONCELLO|COINTREAU|GENEPI|AMARETTO|JAGER|CASKADE|MENTHE PASTILLE|GET 27|CHARTREUSE')) return 'Liqueurs'
    if (has(s, 'PASTIS|ABSINTHE|VERMOUTH|CAMPARI|APEROL|APERITIVO|\\bPORTO\\b|PINEAU|SUZE|PIMM')) return 'Anisés, vermouths, portos'
    if (has(s, '\\bGIN\\b')) return 'Gin'
    if (has(s, 'VODKA|TEQUILA|MEZCAL')) return 'Vodka, tequila, mezcal'
    if (has(s, 'ARRANGE|CABRAKAN|TI CED|GWAI|PUNCH|PLANTEUR|ENCORE\\+?|TI PUNCH|MAMA SAMA|FRESQUE')) return 'Rhum Arrangés et punchs'
    if (has(s, 'SPICED|EPICES|KRAKEN|CANEROCK')) return 'Rhum Épicés'
    if (has(s, 'WHISK|BOURBON|SINGLE MALT|BLENDED|OLD MALT')) {
      return whisky(s)
    }
    if (has(s, 'COGNAC|ARMAGNAC|CALVADOS|EAU DE VIE|PISCO|BRANDY')) return 'Cognac, armagnac, calvados'
    if (
      has(s, 'BOLOGNE|DEPAZ|\\bHSE\\b|FAVORITE|NEISSON|\\bJ ?M\\b|LONGUETEAU|SAINT JAMES|TROIS RIVIERES|BALLY|CLEMENT|CLAIRIN|MAUNY|AGRICOLE|SAVANNA|ISAUTIER')
    )
      return 'Rhum Agricole'
    if (has(s, 'RHUM|RUM\\b|\\bRON\\b|DIPLOMATICO|DON PAPA|PLANTERAY|PLANTATION|ZACAPA|ABUELO')) return 'Rhum Traditionnel'
    const w = whisky(s)
    if (w !== ORIGINE_INCONNUE) return w
    return 'Liqueurs'
  }
  function biere(s, sc, code) {
    if (has(s, 'CIDRE|CIDER|POIRE\\b|MAGNERS')) return 'Cidres'
    if (/^(BIE-BOI|BIE-CAD|BCO)/.test(code) || /BOIS|CADEAU/.test(sc) || has(s, 'COFFRET|VALISETTE|BOURRICHE|CALENDRIER|CAISSETTE|CAISSE (BOIS|OUTIL)|^BOIS\\b|DEMI METRE'))
      return 'Coffrets et compositions bière'
    if (/^BMI/.test(code) || sc === 'MINI FUT' || has(s, 'MINI ?FUT')) return 'Mini-fûts'
    if (has(s, '1[.,]5 ?L|150 ?CL|MAGNUM|\\b3 ?L\\b|JEROBOAM')) return 'Magnums 1,5 L et plus'
    if (has(s, '75 ?CL')) return 'Bouteilles 75 cl'
    if (/^(BCA|BIE-CRE)/.test(code) || sc === 'CREMAILLERE') return 'Craft et crémaillère 33-50 cl'
    const g = has(s, '50 ?CL') ? '50 cl' : '25-33 cl',
      st = styleB(s)
    const l = {
      blanche: 'Blanches',
      fruit: 'Fruitées et sours',
      rousse: 'Ambrées et rousses',
      stout: 'Brunes, stouts et porters',
      ipa: 'IPA et pale ales',
      pils: 'Blondes légères',
      triple: 'Blondes de caractère',
    }[st || (g === '50 cl' ? 'pils' : 'triple')]
    if (g === '50 cl' && !/Blanches|Ambrées|Blondes lég/.test(l)) return 'Craft et crémaillère 33-50 cl'
    return l + ' ' + g
  }
  function styleB(s) {
    if (
      has(
        s,
        'KRIEK|CERISE|CHERRY|FRAMBOIS|PECHE|FRUIT|FRAISE|LINDEMANS|KASTEEL ROUGE|RUBUS|TROPICAL|SOUR|MANGUE|FRAM |PECHERESSE|TAROT NOIR|FLORIS|ROSEE?\\b|DELIRIUM RED|POMME',
      )
    )
      return 'fruit'
    if (has(s, 'HOUBLON CHOUFFE')) return 'ipa'
    if (has(s, 'BLANCHE|WEIZEN|WEISS|WITBIER|\\bWIT\\b|HEFE|VITUS|HERMINE|WHITE')) return 'blanche'
    if (has(s, 'STOUT|PORTER|BRUNE|DUBBEL|GUINNESS|SERPENT|QUADRUPEL|BLEUE|DUNKEL|GULDEN DRAAK|CHIMAY ROUGE')) return 'stout'
    if (has(s, '\\bIPA\\b|NEIPA|PALE ALE|\\bAPA\\b|VEDETT|HAZY')) return 'ipa'
    if (has(s, 'ROUSSE|AMBREE|AMBER|RED ALE|CHRISTMAS|NOEL|MARZEN|QUEUE DE CHARRUE AMB')) return 'rousse'
    if (
      has(
        s,
        'TRIPLE|TRIPEL|STRAFFE|ZOT|TROLLS|GIFLE|GRAND CRU|KAPITTEL|KARMELIET|CHOUFFE|TRAPPE|COUP DE CLOCHE|CHIMAY|DUVEL|LEFFE|KWAK|ABBAYE|FEUILLIEN|PAIX DIEU|DELIRIUM|\\bDEUS\\b',
      )
    )
      return 'triple'
    if (
      has(
        s,
        'PILS|HELL\\b|HELLES|LAGER|MEGAPILS|PAULANER|HACKER|BAYREUTHER|SPATEN|LOWENBRAU|HOFBRAU|JIPERNEL|CAMPUS|JUPILER|WARSTEINER|KROMBACHER|BITBURGER|MUNCHN|MUNICH',
      )
    )
      return 'pils'
    return ''
  }
  const STYLES = {
    pils: 'Pils et blondes légères',
    blanche: 'Blanches',
    triple: 'Triples et blondes de caractère',
    fruit: 'Fruitées et rouges',
    ipa: 'IPA et craft',
    rousse: 'Rousses et ambrées',
    stout: 'Stouts et brunes',
  }
  function futStyle(nom) {
    const s = nz(nom)
    if (has(s, 'CIDRE|CIDER')) return 'cidre'
    if (has(s, '0 ?%|SANS ALCOOL|DRIVE')) return 'sa'
    return styleB(s) || 'ipa'
  }
  function classer(p, dico, over) {
    const c = famille(p, dico, over),
      s = nz(p.nom)
    // Coffrets, caissettes, valisettes et bourriches sont hors gamme (Joseph, 30/12/2026), même rangés en rayon par la caisse ;
    // une bouteille livrée dans son coffret reste
    if (c.ub && c.src !== 'corrigé' && (has(s, 'COFFRET|CALENDRIER|BOURRICHE|CAISSETTE|VALISETTE') || /\+ ?[1-9] VERRES?\b/i.test(p.nom)) && !/\+ ?COFFRET/i.test(p.nom)) {
      const u = universOf(c.ub),
        k = { Bière: 'Coffrets et compositions bière', Vin: 'Coffrets vin', Spiritueux: 'Coffrets spiritueux', 'Sans alcool et softs': 'Coffrets et compositions sans alcool' }[u]
      if (k) return { ...c, ub: k }
    }
    return c.ub ? { ...c, ub: c.src === 'corrigé' ? c.ub : fine(c.ub, p.nom, p.code) } : c
  }
  // Un spiritueux rangé avec les bières par la caisse ou son code (Old Malt Cask, Joseph, 31/12/2026) : son nom ou son degré le dit
  const fort = (s) => has(s, 'OLD MALT CASK|SINGLE MALT|BLENDED MALT') || [...s.matchAll(/(\d+(?:[.,]\d+)?) ?%/g)].some((m) => parseFloat(m[1].replace(',', '.')) >= 35 && parseFloat(m[1].replace(',', '.')) <= 75)
  function famille(p, dico, over) {
    const f = rangee(p, dico, over),
      s = nz(p.nom)
    return f.ub && f.src !== 'corrigé' && universOf(f.ub) === 'Bière' && fort(s) ? { ub: spi(s), src: 'nom' } : f
  }
  function rangee(p, dico, over) {
    const c = p.code || '',
      s = nz(p.nom),
      cat = p.cat || '',
      sc = p.sc || ''
    if (over && over[p.key]) return { ub: over[p.key], src: 'corrigé' }
    if (/^(BFU|FUT-)/.test(c) || cat === 'FUT' || has(s, '^FUT ')) return { ub: 'Fût', src: 'code' }
    if (has(s, 'ECHANTILLON|^PLV|POSTER|CONSIGNE|KIT MARKETING')) return { ub: null }
    if (dico[c]) return { ub: dico[c], src: 'réseau' }
    if (/^(ASE|ALI-EPI)/.test(c) || (cat === 'ALIMENTAIRE' && sc === 'EPICERIE')) return { ub: 'Épicerie', src: 'code' }
    if (/^ALI/.test(c) && has(s, 'SAUCISSON|TERRINE|RILLETTE|CHIPS|BISCUIT') && !has(s, 'PLANCHE|MIXTE')) return { ub: 'Épicerie', src: 'nom' }
    if (/^(ACC|A[BV]I|E[A-Z]{2}\d|FCM|PKI|POB|PSI|T[A-Z]{2}\d|VBI|VSP|VVI|ALI|SOF-AUT)/.test(c) || /ACCESSOIRE|ALIMENTAIRE|CONSIGNE/.test(cat))
      return { ub: null }
    if (/^ZBI/.test(c) || (cat === 'SANS ALCOOL' && sc === 'BIERE')) return { ub: 'Bières sans alcool', src: 'code' }
    if (/^ZVI/.test(c) || (cat === 'SANS ALCOOL' && sc === 'VIN')) return { ub: 'Vins sans alcool', src: 'code' }
    if (/^ZSP/.test(c) || cat === 'SANS ALCOOL') return { ub: 'Spiritueux et apéritifs sans alcool', src: 'code' }
    if (/^Z/.test(c) && has(s, '\\bIPA\\b|LAGER|BIERE|WEISS|\\bWIT\\b|0[.,]0')) return { ub: 'Bières sans alcool', src: 'nom' }
    if (/^Z/.test(c) || cat === 'SOFT' || /^SOF/.test(c)) return { ub: 'Softs et mixers', src: 'code' }
    if (/^VBB/.test(c) || sc === 'BIB') return { ub: 'BIB', src: 'code' }
    if (/^(VCO|VIN-COF)/.test(c) || (cat === 'VIN' && sc === 'COFFRET')) return { ub: 'Coffrets vin', src: 'code' }
    if (/^V/.test(c) || cat === 'VIN') return { ub: vin(s), src: 'nom' }
    if (/^(SPC|SWC|SRC|SPI-COF)/.test(c) || (cat === 'SPIRITUEUX' && sc === 'COFFRET')) return { ub: 'Coffrets spiritueux', src: 'code' }
    if (/^SGI/.test(c)) return { ub: 'Gin', src: 'code' }
    if (/^SCR/.test(c)) return { ub: 'Crèmes', src: 'code' }
    if (/^SLI/.test(c)) return { ub: 'Liqueurs', src: 'code' }
    if (/^SVO/.test(c)) return { ub: 'Vodka, tequila, mezcal', src: 'code' }
    if (/^(SPA|SPI-ARR)/.test(c) || sc === 'ARRANGES') return { ub: has(s, 'CASKADE|LIQUEUR') ? 'Liqueurs' : 'Rhum Arrangés et punchs', src: 'code' }
    if (/^(SAR|SCA|SCO|SEA)/.test(c)) return { ub: 'Cognac, armagnac, calvados', src: 'code' }
    if (/^(SAB|SPO|SVE)/.test(c)) return { ub: 'Anisés, vermouths, portos', src: 'code' }
    if (/^(SWH|SPI-WHI)/.test(c) || sc === 'WHISKIES') return { ub: whisky(s), src: 'nom' }
    if (/^SRB/.test(c)) return { ub: 'Rhum Épicés', src: 'code' }
    if (/^(SRH|SPI-RHU)/.test(c) || sc === 'RHUMS') {
      const u = spi(s)
      return { ub: /^Rhum/.test(u) ? u : 'Rhum Traditionnel', src: 'nom' }
    }
    if (/^S/.test(c) || cat === 'SPIRITUEUX') return { ub: spi(s), src: 'nom' }
    if (cat && !/^(BIERE|A DEFINIR)$/.test(nz(cat)) && !/^B/.test(c)) return { ub: null } // achat direct d'une autre catégorie (cocktail) : pas une bière
    if (/^(B|D)/.test(c) || cat === 'BIERE') return { ub: biere(s, sc, c), src: 'nom' }
    return { ub: null }
  }
  /* ---- Lecture des exports ---- */
  const num = (v) => {
    if (typeof v === 'number') return v
    const x = parseFloat(
      String(v == null ? '' : v)
        .replace(/\s/g, '')
        .replace(',', '.'),
    )
    return isNaN(x) ? 0 : x
  }
  // Stock du bar : pas de catégorie ni de prix, des unités et des litres. Les bouteilles se comptent en unités ; un fût
  // branché n'est qu'en litres, ramenés en fûts par sa contenance. Une quantité négative vient de sorties de cave non
  // saisies : elle compte pour zéro, sans rien retirer à la cave.
  function lireBar(rows, h) {
    const c = h.findIndex((x) => x.startsWith('CODE')),
      l = h.findIndex((x) => x.startsWith('LIBELLE')),
      s = h.findIndex((x) => /^STOCK.*UNIT/.test(x)),
      t = h.findIndex((x) => /^STOCK.*LITRE/.test(x)),
      v = h.findIndex((x) => /^VALOR|^VALEUR/.test(x))
    let neg = 0
    const L = rows
      .slice(1)
      .filter((r) => r[c] && r[l])
      .map((r) => {
        const code = String(r[c]).trim().toUpperCase(),
          nom = String(r[l]).trim(),
          m = nz(nom).match(/(\d+) ?L\b/),
          fut = m && +m[1] >= 15 ? +m[1] : /^(BFU|FUT)/.test(code) ? 20 : 0,
          q = fut ? Math.round((num(r[t]) / fut) * 100) / 100 || num(r[s]) : num(r[s])
        if (q < 0) neg++
        const stk = Math.max(0, q),
          val = stk ? Math.max(0, num(r[v])) : 0
        return { code, nom, stk, val, pr: stk ? val / stk : 0, cat: fut ? 'FUT' : '', sc: '' }
      })
    return { type: 'stock', lieu: 'bar', neg, rows: L }
  }
  function lire(rows) {
    const h = (rows[0] || []).map(nz),
      ix = (...n) => h.findIndex((x) => n.some((y) => x === y || x.startsWith(y)))
    if (ix('CODE') < 0) return { type: null }
    if (ix('LIBELLE') >= 0 && h.some((x) => /^STOCK.*UNIT/.test(x)) && h.some((x) => /^STOCK.*LITRE/.test(x))) return lireBar(rows, h)
    if (ix('LIBELLE') >= 0 && ix('STOCK') >= 0) {
      const c = ix('CODE'),
        l = ix('LIBELLE'),
        s = h.indexOf('STOCK'),
        p = h.findIndex((x) => x.replace(/[. ]/g, '') === 'PRDI'),
        v = ix('VALEUR'),
        a = h.indexOf('CATEGORIE'),
        b = ix('SOUS')
      let neg = 0
      const L = rows
          .slice(1)
          .filter((r) => r[c] && r[l])
          .map((r) => {
            // Une quantité négative compte pour zéro (Joseph, 30/12/2026)
            const q = num(r[s])
            if (q < 0) neg++
            return {
            code: String(r[c]).trim().toUpperCase(),
            nom: String(r[l]).trim(),
            stk: Math.max(0, q),
            val: q < 0 ? 0 : v >= 0 ? num(r[v]) : q * num(r[p]),
            pr: num(r[p]),
            cat: String(r[a] || '')
              .trim()
              .toUpperCase(),
            sc: String(r[b] || '')
              .trim()
              .toUpperCase(),
            }
          })
      return { type: 'stock', neg, rows: L }
    }
    if (ix('NOM COMMERCIAL') >= 0) {
      const c = ix('CODE'),
        l = ix('NOM COMMERCIAL'),
        q = h.indexOf('QUANTITE'),
        v = h.indexOf('VOLUME'),
        ca = h.findIndex((x) => /CHIFFRE/.test(x) && !/PRECEDENTE/.test(x)),
        m = ix('MARGE BRUTE')
      return {
        type: 'ventes',
        rows: rows
          .slice(1)
          .filter((r) => r[c] && r[l])
          .map((r) => ({ code: String(r[c]).trim().toUpperCase(), nom: String(r[l]).trim(), q: num(r[q]), v: num(r[v]), ca: num(r[ca]), mb: num(r[m]) })),
      }
    }
    return { type: null }
  }
  /* ---- Regroupement des produits ---- */
  const VIDE = new Set(
    'DE DU DES LA LE LES L D ET AU AUX EN THE CL IVC VC VP ROUGE BLANC ROSE AOP AOC IGP VDF 33 50 75 70 25 CHATEAU DOMAINE MAISON BIO'.split(' '),
  )
  const toks = (s) => [
    ...new Set(
      nz(s)
        .replace(/[.,°]/g, ' ')
        .split(' ')
        .filter((t) => t && !VIDE.has(t) && !/^(19|20)\d\d$/.test(t) && !/^\d+(CL|L|G)$/.test(t)),
    ),
  ]
  const SANS_REGION = /^(FAMILLE|SEC|NM|CB|VIN|VINS|FRANCE|PAYS|OC|ALSACE|JURA|SAVOIE|BORDEAUX|BOURGOGNE|BEAUJOLAIS|LOIRE|RHONE|LANGUEDOC|ROUSSILLON|PROVENCE|CORSE)$/
  // un petit chablis n'est pas un chablis
  const AUTRE_VIN = /^(PETIT|PETITE|VIEILLES|RESERVE|PRESTIGE|1ER|PREMIER)$/
  const inclus = (x, y) => x.every((t) => y.includes(t)) && !y.some((t) => AUTRE_VIN.test(t) && !x.includes(t))
  const nk = (s) => nz(s).replace(/[^A-Z0-9]/g, '')
  function fusion(d) {
    const P = new Map(),
      get = (c, n) => {
        if (!P.has(c))
          P.set(c, {
            key: c,
            code: c,
            codes: [c],
            nom: n,
            stk: 0,
            stb: 0, // dont stock du bar
            val: 0,
            pr: 0,
            qc: 0,
            vc: 0,
            cac: 0,
            mc: 0,
            qb: 0,
            vb: 0,
            cab: 0,
            mb: 0,
            cat: '',
            sc: '',
            inS: false,
          })
        return P.get(c)
      }
    d.stock.forEach((r) => {
      const p = get(r.code, r.nom)
      p.nom = r.nom
      if (r.stk >= 0) {
        p.stk += r.stk
        if (r.bar) p.stb += r.stk
        p.val += r.val
      }
      p.pr = r.pr || p.pr
      p.cat = r.cat || p.cat
      p.sc = r.sc || p.sc
      p.inS = true
    })
    d.cave.forEach((r) => {
      const p = get(r.code, r.nom)
      p.nom = r.nom
      p.qc += r.q
      p.vc += r.v
      p.cac += r.ca
      p.mc += r.mb
    })
    d.bar.forEach((r) => {
      const p = get(r.code, r.nom)
      if (!p.qc) p.nom = r.nom
      p.qb += r.q
      p.vb += r.v
      p.cab += r.ca
      p.mb += r.mb
    })
    return P
  }
  function absorbe(P, a, b) {
    ;['stk', 'stb', 'val', 'qc', 'vc', 'cac', 'mc', 'qb', 'vb', 'cab', 'mb', 'eqb'].forEach((k) => (a[k] = (a[k] || 0) + (b[k] || 0)))
    a.pr = a.pr || b.pr
    a.cat = a.cat || b.cat
    a.sc = a.sc || b.sc
    a.inS = a.inS || b.inS
    a.codes = a.codes.concat(b.codes)
    if (b.stk > 0 && b.stk >= a.stk - b.stk && /20\d\d/.test(b.nom)) a.nom = b.nom
    P.delete(b.key)
  }
  /* ---- Analyse complète ---- */
  function analyser(d, R) {
    const P = fusion(d),
      over = R.over || {}
    for (const p of P.values()) {
      const c = classer(p, d.dico, over)
      p.ub = c.ub
      p.src = c.src
      p.eqb = 0
    }
    let nf = 0
    // Un même vin sous plusieurs codes ou millésimes ne compte qu'une fois (Joseph, 30/12/2026) : mêmes mots, sans l'année ni la région,
    // même couleur. Si un des noms ne dit pas la région, il est rangé avec celui qui la dit, pas en « Vin de France ».
    // Un mot de plus dans un des noms ne change rien, s'il en reste trois en commun et que le prix d'achat est le même à 25 % près.
    const vins = {},
      loin = (a, b, x) => a.pr && b.pr && Math.max(a.pr, b.pr) / Math.min(a.pr, b.pr) > x
    for (const p of P.values()) {
      const c = /^(Rouge|Blanc|Rosé) /.exec(p.ub || '')
      if (!c) continue
      p.tk = toks(p.nom).filter((x) => !SANS_REGION.test(x))
      if (p.tk.length > 1) (vins[c[1]] = vins[c[1]] || []).push(p)
    }
    const vague = (p) => (p.src === 'corrigé' ? 0 : / Vin de France$/.test(p.ub) ? 3 : p.src === 'réseau' ? 1 : 2)
    for (const l of Object.values(vins)) {
      l.sort((x, y) => y.qc + y.qb - (x.qc + x.qb))
      l.forEach((a, i) => {
        if (!P.has(a.key)) return
        for (const b of l.slice(i + 1)) {
          const [x, y] = a.tk.length < b.tk.length ? [a.tk, b.tk] : [b.tk, a.tk]
          if (!P.has(b.key) || !inclus(x, y) || (x.length < y.length ? x.length < 3 || loin(a, b, 1.25) : loin(a, b, 1.6))) continue
          const sur = vague(b) < vague(a) ? b : a,
            { ub, src } = sur
          absorbe(P, a, b)
          a.ub = ub
          a.src = src
          nf++
        }
      })
    }
    // mêmes produits sous deux codes : nom identique, puis mots communs (achats directs, millésimes)
    const L = [...P.values()].filter((p) => p.ub)
    const parNom = new Map()
    for (const p of L) {
      const k = nk(p.nom)
      if (!P.has(p.key)) continue
      const o = parNom.get(k)
      if (o && (o.qc + o.qb === 0) !== (p.qc + p.qb === 0)) {
        const [a, b] = o.qc + o.qb ? [o, p] : [p, o]
        absorbe(P, a, b)
        parNom.set(k, a)
        nf++
      } else parNom.set(k, p)
    }
    const par = {}
    for (const p of P.values())
      if (p.ub && p.ub !== 'Fût') {
        p.tk = toks(p.nom)
        ;(par[p.ub] = par[p.ub] || []).push(p)
      }
    for (const u in par) {
      const local = /^D\d/,
        isV = rayonOf(u) === 'vin'
      for (const b of par[u]) {
        if (!P.has(b.key)) continue
        const loc = local.test(b.key) && !(b.qc + b.qb),
          mil = isV && /20\d\d/.test(b.nom)
        if (!loc && !mil) continue
        const cand = par[u]
          .filter((a) => a !== b && P.has(a.key) && !(loc && local.test(a.key)) && (loc || /20\d\d/.test(a.nom)))
          .filter((a) => {
            const [x, y] = a.tk.length < b.tk.length ? [a.tk, b.tk] : [b.tk, a.tk]
            return x.length >= (loc ? 2 : 3) && (isV ? inclus(x, y) : x.every((t) => y.includes(t)))
          })
        if (cand.length === 1) {
          const a = cand[0]
          if (a.qc + a.qb >= b.qc + b.qb) absorbe(P, a, b)
          else absorbe(P, b, a)
          nf++
        }
      }
    }
    // équivalent bouteilles au bar
    const jours = Math.max(1, Math.round((R.fin - R.deb) / 864e5) + 1)
    const sais = {}
    for (const g in SAISONS) {
      const t = (R.saisons && R.saisons[g]) || SAISONS[g][1],
        m = t.reduce((a, b) => a + b) / 12
      sais[g] = t.map((x) => x / m)
    }
    const jr = (a, n, g, k) => {
      let s = 0
      const t = new Date(a)
      for (let i = 0; i < n; i++) {
        const m = t.getMonth()
        let x = sais[g][m]
        if (R.dry && m === 0 && k) x *= k === 'sa' ? 1.3 : k === 'bar' ? 0.71 : 0.9
        s += x
        t.setDate(t.getDate() + 1)
      }
      return s
    }
    const cache = {}
    const SJ = (a, n, g, k) => {
      const c = a + '|' + n + '|' + g + '|' + k
      return cache[c] === undefined ? (cache[c] = jr(a, n, g, k)) : cache[c]
    }
    const cl = (p) => {
      const m = nz(p.nom).match(/(\d+(?:[.,]\d+)?) ?(CL|L)\b/)
      if (m) {
        const v = parseFloat(m[1].replace(',', '.')) * (m[2] === 'L' ? 100 : 1)
        if (v >= 20) return v
      }
      if (p.qc && p.vc) return (p.vc / p.qc) * 100
      return rayonOf(p.ub) === 'spi' ? 70 : 75
    }
    const prods = [],
      futs = []
    for (const p of P.values()) {
      if (!p.ub) {
        continue
      }
      if (p.ub === 'Fût') {
        const m = nz(p.nom).match(/(\d+) ?L\b/)
        p.L = m ? +m[1] : 20
        p.st = over['F' + p.key] || futStyle(p.nom)
        p.mega = /MEGAPILS/.test(nz(p.nom))
        futs.push(p)
        continue
      }
      const r =
        p.sc === 'SOL' && rayonOf(p.ub) === 'crem' && p.ub !== 'Cidres' ? 'sol' : p.sc === 'CREMAILLERE' && rayonOf(p.ub) === 'sol' ? 'crem' : rayonOf(p.ub)
      p.r = r
      p.univ = universOf(p.ub)
      p.g = saisonOf(p.ub)
      const ver = (r === 'vin' || r === 'vinf' || r === 'spi') && p.vb > 0
      p.eqb = ver ? p.vb / (cl(p) / 100) : p.qb
      p.q = p.qc + p.eqb
      p.cout = p.pr || (p.qc ? (p.cac - p.mc) / p.qc : 0) || (p.stk > 0 ? p.val / p.stk : 0)
      if (!p.cout && p.q) p.cout = (p.cac + p.cab - p.mc - p.mb) / p.q
      p.tm0 = p.cac > 0 ? p.mc / p.cac : null
      p.tm1 = p.cac > 0 ? 1 - ((p.cac - p.mc) * (1 - (R.promoTx || 0) / 100)) / p.cac : null
      p.promo = !!(R.promo || {})[p.key]
      if (p.promo && p.cac > 0) p.mc += ((p.cac - p.mc) * (R.promoTx || 0)) / 100
      p.ca = p.cac + p.cab
      p.marge = p.mc + p.mb
      p.mu = p.q > 0 ? p.marge / p.q : 0
      p.pvc = p.qc ? (p.cac / p.qc) * TVA(p.univ) : 0
      p.direct = /^(SPI-|ALI-|BIE-|VIN-|D\d)/.test(p.code)
      // Un produit arrivé en cours de période se mesure depuis son arrivée, pas sur toute la période (Joseph, 31/12/2026)
      const ar = R.arrives && p.codes.every((c) => R.arrives[c]) ? p.codes.map((c) => R.arrives[c]).sort((a, b) => b[1] - a[1])[0] : null,
        deb = ar ? Math.min(Math.max(+R.deb, ar[0]), +R.fin - 13 * 864e5) : +R.deb,
        jp = deb > +R.deb ? Math.round((R.fin - deb) / 864e5) + 1 : jours
      p.jours = Math.min(jp, jours)
      p.recent = ar && +R.fin - ar[1] < 90 * 864e5 ? ar[1] : 0
      const sd = SJ(jp < jours ? deb : +R.deb, p.jours, p.g, '')
      // Saison (Joseph, 30/12/2026) : les ventes de la période deviennent celles d'une période moyenne, du rosé compté l'hiver comme du
      // whisky compté en décembre. Correction du simple au double au plus. sd : jours de vente ordinaires contenus dans la période.
      p.sd = sd
      p.fs = Math.min(2, Math.max(0.5, jours / sd))
      p.bc = p.qc / sd
      p.bb = p.eqb / sd
      const sa = p.r === 'sa' || p.r === 'soft'
      p.prev = (a, n) => p.bc * SJ(a, n, p.g, sa ? 'sa' : p.r === 'epi' ? '' : 'cave') + p.bb * SJ(a, n, p.g, sa ? 'sa' : p.r === 'epi' ? '' : 'bar')
      prods.push(p)
    }
    // 20/80
    const tot = prods.reduce((s, p) => s + Math.max(0, p.ca), 0),
      classe = (k, c) => {
        const t = prods.reduce((s, p) => s + Math.max(0, p[k]), 0)
        let cu = 0
        ;[...prods]
          .sort((a, b) => b[k] - a[k])
          .forEach((p) => {
            p[c] = p[k] <= 0 ? '—' : cu < 0.5 * t ? 'A' : cu < 0.8 * t ? 'B' : 'C'
            cu += Math.max(0, p[k])
          })
      }
    // Le choix de la gamme et la place se font sur la cave seule ; la commande et le stock, sur la cave et le bar (Joseph,
    // 30/12/2026). cg, qg, clg : chiffre d'affaires, ventes et classe de la cave (tout, si seules les ventes du bar sont là)
    const cave = prods.some((p) => p.cac > 0)
    for (const p of prods) {
      p.cg = (cave ? p.cac : p.ca) * p.fs
      p.qg = (cave ? p.qc : p.q) * p.fs
    }
    classe('ca', 'cl')
    classe('cg', 'clg')
    const auj = +R.auj,
      T = R.rayons
    for (const p of prods) {
      p.p30 = p.prev(auj, 30)
      p.p30g = cave ? p.bc * SJ(auj, 30, p.g, p.r === 'sa' || p.r === 'soft' ? 'sa' : p.r === 'epi' ? '' : 'cave') : p.p30
      p.actif = !(R.stop || {})[p.key] && p.q > 0 && (p.stk > 0 || p.cl === 'A' || p.cl === 'B')
      const t = T[p.r],
        bas = p.cl === 'A' || p.cl === 'B' ? t.t[0] : t.t[1],
        ind = sais[p.g][new Date(auj).getMonth()]
      p.duree = maxJ(p, R)
      // trop lente pour le sol : 24 bouteilles durent plus de 6 mois ; jamais une bonne vente ni, plus bas, le cœur de gamme
      p.lent = p.r === 'sol' && !(p.cl === 'A' || p.cl === 'B') && t.t[1] > (p.bc + p.bb) * 182
      p.tampon = !p.actif || p.q <= 0 ? 0 : ind < 0.6 ? Math.floor(bas / 2) : bas
      if (p.lent && R.lentSansTampon) p.tampon = 0
      p.cj = p.p30 > 0 ? p.stk / (p.p30 / 30) : p.stk > 0 ? 999 : 0
      p.exces = p.stk > 0 ? Math.max(0, p.stk - Math.max(p.prev(auj, p.duree), normal(p, R))) * p.cout : 0
    }
    // UB
    const ubs = {}
    for (const p of prods) {
      const u = (ubs[p.ub] = ubs[p.ub] || { ub: p.ub, univ: p.univ, r: p.r, refs: 0, jam: 0, ca: 0, cg: 0, q: 0, stk: 0, val: 0, p30: 0, exces: 0, marge: 0, L: [] })
      u.L.push(p)
      if (p.stk > p.stb) {
        u.refs++
        if (p.q <= 0) u.jam++
      }
      u.ca += p.ca
      u.cg += p.cg
      u.q += p.q
      u.stk += p.stk
      u.val += p.val
      u.p30 += p.p30
      u.exces += p.exces
      u.marge += p.marge
    }
    const un = {}
    for (const u of Object.values(ubs)) {
      const z = (un[u.univ] = un[u.univ] || { refs: 0, ca: 0, val: 0 })
      z.refs += u.refs
      z.ca += u.cg
      z.val += u.val
    }
    const rx = REGIONS[R.region]
    for (const u of Object.values(ubs)) {
      const z = un[u.univ]
      u.pr = z.refs ? u.refs / z.refs : 0
      u.pc = z.ca ? u.cg / z.ca : 0
      u.ec = (u.pr - u.pc) * 100
      u.local = !!(rx && u.univ === 'Vin' && rx.test(u.ub))
      u.cj = u.p30 ? u.stk / (u.p30 / 30) : 999
      const hi = u.local ? 2 : 1.25
      u.st = u.pr >= hi * u.pc && u.ec >= 1.5 ? 'trop' : u.pr <= 0.8 * u.pc && u.ec <= -1.5 ? 'peu' : 'ok'
    }
    // Fûts : litres par style
    const F = {}
    for (const s in STYLES) F[s] = { s, n: STYLES[s], lit: 0, ca: 0, mb: 0, stk: 0, L: [], cout: 0 }
    let mega = { stk: 0, L: 0, n: [] }
    for (const f of futs) {
      const v = f.vb + f.vc
      if (f.mega) {
        mega.stk += f.stk
        mega.L += f.stk * f.L
        mega.n.push(f)
        continue
      }
      const o = F[f.st]
      if (!o) continue
      o.lit += v
      o.ca += f.cab + f.cac
      o.mb += f.mb + f.mc
      o.stk += Math.max(0, f.stk) * f.L
      if (f.stk > 0 || v > 0) o.L.push(f)
    }
    const perte = 1 + (R.perte || 0) / 100
    for (const o of Object.values(F)) {
      o.g = saisonOf('Fût : ' + o.n)
      const b = (o.lit * perte) / SJ(+R.deb, jours, o.g, '')
      o.prev = (a, n) => b * SJ(a, n, o.g, 'bar')
      o.p30 = o.prev(auj, 30)
      o.cj = o.p30 ? o.stk / (o.p30 / 30) : 999
      const c = o.L.filter((f) => f.pr && f.stk > 0)
      o.cl = o.lit ? (o.ca - o.mb) / o.lit / perte : c.length ? c.reduce((s, f) => s + f.pr / f.L, 0) / c.length : 3.2
      o.ml = o.lit ? o.mb / o.lit : 0
      o.tampon = o.lit > 0 ? R.tamponFut : 0
    }
    return { P: prods, ubs: Object.values(ubs), un, futs: Object.values(F), mega, jours, tot, nf, auj, R, sais }
  }
  /* ---- Cœur de gamme : reconnaître, trouver l'équivalent dans l'unité de besoin, basculer quand le stock est écoulé ---- */
  const CV = new Set(
    'DE DU DES LA LE LES L D ET AU AUX EN THE CL IVC VC VP NC AOP AOC IGP VDF ROUGE BLANC ROSE CHATEAU DOMAINE MAISON BIO BTE CAN NEW PACK ETUI SANS AVEC CB VIN FRANCE BOUTEILLE BOITE BLONDE BIERE PAYS'.split(
      ' ',
    ),
  )
  const mots = (s) => [
    ...new Set(
      nz(s)
        .replace(/[.,°%]/g, ' ')
        .split(' ')
        .filter((t) => t.length > 1 && !CV.has(t) && !/^(19|20)\d\d$/.test(t) && !/^\d+(CL|L|G)?$/.test(t)),
    ),
  ]
  const couleur = (s) =>
    has(s, 'ROSE\\b|\\bRSE\\b|CABERNET D? ?ANJOU')
      ? 'rose'
      : has(s, 'BLANC')
        ? 'blanc'
        : has(s, 'ROUGE')
          ? 'rouge'
          : has(s, 'CHARDONNAY|SAUVIGNON\\b(?! ROUGE)|COLOMBARD|VIOGNIER|RIESLING|GROS MANSENG') && !has(s, 'CABERNET')
            ? 'blanc'
            : has(s, 'MERLOT|CABERNET|SYRAH|PINOT NOIR|GAMAY')
              ? 'rouge'
              : ''
  const CEP = ['CHARDONNAY', 'SAUVIGNON', 'VIOGNIER', 'COLOMBARD', 'MERLOT', 'CABERNET', 'SYRAH', 'PINOT NOIR', 'GAMAY', 'RIESLING'],
    SB = ['TRIPLE|TRIPEL', 'BLANCHE|WEISS|WIT\\b', 'BRUNE|DONKER|BRUIN', 'ROUGE|RED\\b', 'IPA', 'STOUT', 'QUADRUPLE|QUAD\\b', 'ROUSSE|AMBR']
  // deux noms désignent-ils deux produits différents ? (âge, degré, couleur, cépage, style, format, numéro)
  function differe(a, b, univ) {
    const ra = a,
      rb = b
    a = nz(a)
    b = nz(b)
    const deg = (s) => {
        const m = String(s).match(/(\d+(?:[.,]\d+)?) ?%/)
        return m ? parseFloat(m[1].replace(',', '.')) : null
      },
      x = deg(ra),
      y = deg(rb),
      num = (s) => (s.replace(/\b(19|20)\d\d\b/g, '').match(/\b\d{3,}\b/g) || []).sort().join(),
      lit = (s) => (/MAGNUM/.test(s) ? 'M' : (s.match(/\b(\d+) ?L\b/) || [])[1] || '')
    if (ans(a) !== ans(b) || num(a) !== num(b) || /MAGNUM/.test(a) !== /MAGNUM/.test(b) || (lit(a) && lit(b) && lit(a) !== lit(b))) return true
    if (x !== null && y !== null && x > 15 && Math.abs(x - y) > 4) return true
    if (/^Vin/.test(univ) || /^(Vins|BIB|Magnums)/.test(univ) || univ === 'Sans alcool et softs') {
      const c = couleur(a),
        d = couleur(b)
      if (c && d && c !== d) return true
      const f = (l) => CEP.filter((z) => has(l, z)).join()
      if (f(a) && f(b) && f(a) !== f(b)) return true
    }
    if (univ === 'Bière' && SB.some((z) => has(a, z) !== has(b, z))) return true
    return false
  }
  const ans = (s) => (nz(s).match(/(\d+) ?ANS/) || [])[1] || ''
  // Le début du code centrale dit la sous-famille quand le nom ne la dit pas (Joseph, 31/12/2026, 12 h 42 : « ça doit suivre les catégories »)
  const PREFIXES = { SVO: 'vodka', STE: 'tequila', SME: 'mezcal', SPO: 'porto', SVE: 'vermouth', SAB: 'anis', SCO: 'cognac', SAR: 'armagnac', SCA: 'calvados', SEA: 'fruits' }
  function detail(ub, nom, code) {
    return lireDetail(ub, nom) || (/^(Vodka|Anis|Cognac)/.test(ub) && PREFIXES[String(code || '').slice(0, 3)]) || ''
  }
  function lireDetail(ub, nom) {
    const s = nz(nom),
      t = (...l) => (l.find((x) => has(s, x[1])) || [''])[0]
    if (/^Vodka/.test(ub)) return t(['mezcal', 'MEZCAL'], ['tequila', 'TEQUILA'], ['vodka', 'VODKA'])
    if (/^Anis/.test(ub))
      return t(
        ['sake', 'SAKE|UMESHU|YUZU'],
        ['porto', 'PORTO\\b|TAWNY|RUBY\\b|PINEAU|MACVIN'],
        ['vermouth', 'VERMOUTH|BITTER|CAMPARI|APEROL|APERITIVO|SPRITZ'],
        ['anis', 'PASTIS|ANIS|ABSINTHE|RICARD'],
      )
    if (/^Cognac/.test(ub))
      return t(
        ['calvados', 'CALVA|DROUIN|DUPONT|POMME'],
        ['armagnac', 'ARMAGNAC|JEAN CAVE|BAS ARM'],
        ['cognac', 'COGNAC|\\bVSOP\\b'],
        ['fruits', 'POIRE|FRAMBOISE|MIRABELLE|EAU DE VIE|WILLIAM|PRUNE'],
      )
    if (/^Whisky/.test(ub))
      return has(s, 'TOURB|PEAT|ISLAY|ARDBEG|LAPHROAIG|LAGAVULIN|CAOL|KILCHOMAN|OCTOMORE|PORT CHARLOTTE|SMOKE|TALISKER|LEDAIG|BOWMORE') ? 'tourbe' : 'doux'
    if (ub === 'BIB') {
      const v = (s.match(/\b(3|5|10|2[.,]25) ?L\b/) || [])[1]
      return couleur(s) ? couleur(s) + (v ? (parseFloat(v) >= 5 ? ' 5 L' : ' 3 L') : '') : ''
    }
    if (ub === 'Magnums de vin' || ub === 'Champagne')
      return has(s, 'CHAMPAGNE|CREMANT|VOUVRAY|BRUT') && ub !== 'Champagne'
        ? 'bulles'
        : ub === 'Champagne'
          ? has(s, 'ROSE\\b')
            ? 'rose'
            : 'blanc'
          : couleur(s)
    if (/^(Bouteilles 75|Magnums 1,5|Mini-f|Craft)/.test(ub)) return styleB(s) || (has(s, 'BLONDE?\\b') ? 'triple' : '')
    if (ub === 'Liqueurs')
      return t(
        ['citron', 'LIMONCELLO|CITRON|YUZU|LEMON'],
        ['poire', 'POIRE'],
        ['menthe', 'MENT(HE|A)'],
        ['cafe', 'CAFE|COFFEE'],
        ['plantes', 'ST GERMAIN|GENEPI|SAPIN|CHARTREUSE|SUREAU|VERVEINE|GENTIANE|PLANTES'],
        ['noix', 'NOISETTE|AMARETTO|AMANDE|NOIX'],
      )
    if (ub === 'Gin') return has(s, 'PINK|ROSE\\b|FRUIT|PECHE|FRAISE|FRAMBOISE|CERISE|AGRUME|CITRON|ORANGE|PAMPLEMOUSSE|YUZU|MANGUE|BASILIC|SLOE|PRUNELLE|MIEL|VIOLETTE|SUREAU|FIGUE|FLEUR|FLORAL|OLD TOM|BARREL|AGED|EPICE') ? 'aroma' : 'classique'
    if (/^Rhum Arr/.test(ub)) return has(s, 'PUNCH|PLANTEUR') ? 'punch' : 'arrange'
    return ''
  }
  // Niveaux de prix des unités de besoin, sur le prix de vente TTC : sous le premier seuil, entrée de gamme ; à partir du second, haut de
  // gamme. Seuils de Joseph, repris du référentiel « Diagnostic cœur de gamme » (V7, 23/11/2026). Seuls le vin en 75 cl et les
  // spiritueux sont découpés par prix ; ailleurs l'unité de besoin est « tous prix » (niveau 3).
  const SEUILS = [
    [/^Rouge /, 10, 20],
    [/^Blanc /, 10, 18],
    [/^Rosé /, 8, 13],
    [/^Champagne/, 32, 45],
    [/^(Crémants|Bulles)/, 10, 15],
    [/^Moelleux/, 10, 17],
    [/^Portos et vins doux/, 15, 30],
    [/^Whisky /, 40, 60],
    [/^Rhum Arrangés/, 25, 35],
    [/^Rhum Épicés/, 30, 40],
    [/^Rhum /, 35, 50],
    [/^Gin$/, 35, 45],
    [/^Cognac/, 40, 60],
    [/^(Liqueurs|Crèmes)$/, 22, 32],
    [/^Anisés/, 20, 35],
  ]
  const seuils = (ub, nom) => (/^Vodka/.test(ub) ? (/VODKA/i.test(nom) ? [30, 45] : [35, 50]) : (SEUILS.find(([r]) => r.test(ub)) || []).slice(1))
  // Au-dessus, les grands crus (Joseph, 30/12/2026) : niveau 4 des vins tranquilles, « une UB dans chaque famille et région ». Seuil de
  // 35 € validé par Joseph. Les champagnes gardent leur propre échelle.
  const GRAND_CRU = 35
  function niveau(ub, nom, prix) {
    if (prix >= GRAND_CRU && /^(Rouge|Blanc|Rosé|Moelleux)/.test(ub)) return 4
    const t = seuils(ub, nom)
    return t.length ? (prix < t[0] ? 0 : prix < t[1] ? 1 : 2) : 3
  }
  // Un produit jamais vendu n'a pas de prix de vente dans les exports : on l'estime depuis son prix d'achat, au coefficient de l'univers
  function prixDe(P) {
    const l = P.filter((p) => p.pvc > 0 && p.cout > 0).map((p) => p.pvc / p.cout).sort((a, b) => a - b),
      coef = l[Math.floor(l.length / 2)] || 1.8
    return (p) => p.pvc || p.cout * coef
  }
  // En rayon à la cave ; ni coffrets, hors gamme, ni mini-fûts, à part (Joseph, 30/12/2026)
  const enRayon = (A, un) => A.P.filter((p) => p.univ === un && p.r !== 'cof' && p.r !== 'mini' && p.stk > p.stb)
  // Un remplaçant a la même couleur ou le même style, et le même niveau de prix (Joseph, 30/12/2026)
  const ROBES = ['ROUGE|RED\\b', 'ROUSSE|AMBR', 'BRUNE|DONKER|BRUIN', 'BLANCHE|WEISS|WIT\\b'],
    robe = (nom) => ROBES.filter((z) => has(nz(nom), z)).join()
  const memeStyle = (p, c) => {
    if (BIERES_MELEES.test(p.ub) && robe(p.nom) !== robe(c.nom)) return false // une bière rouge ne laisse pas sa place à une blonde
    return MELEES.test(p.ub) ? !!p.d && p.d === c.d : !p.d || !c.d || p.d === c.d
  }
  const TVA = (u) => (/^(Sans alcool et softs|Épicerie)$/.test(u) ? 1.055 : 1.2) // boissons sans alcool et épicerie à emporter : 5,5 %
  const FETE = /NOEL|CHRISTMAS|OKTOBER|CALENDRIER|WINTER|NOUVEAU/
  // gain annuel d'un remplacement, à prix et marges du magasin : t = part des ventes reprises par le nouveau. Un cœur de gamme vend plus que la
  // référence qu'il remplace (Joseph, 02/01/2027 : « le volume fera le reste ») : `volCoeur` % de ventes à la cave en plus
  function gainB(A, p, c, t) {
    const M = A.moyM,
      q = c.p && c.p.cout && c.p.pvc ? c.p : null,
      tv = TVA(p.univ),
      pv = (q ? q.pvc : c.pvc) / tv,
      m = M[p.r] || [1, 0.35],
      co = q ? q.cout : pv * (1 - m[1] / m[0]),
      bar = p.cout ? Math.max(0, p.cab - p.mb) / p.cout : 0,
      an = (365 / A.jours) * (p.fs || 1),
      qc = p.qc * (1 + (A.R.volCoeur || 0) / 100),
      brut = qc * (pv - co) + p.cab - bar * co
    return { ca: (t * (qc * pv + p.cab) - p.ca) * an, m: (t * brut - p.marge) * an, seuil: brut > 0 ? Math.max(0, p.marge / brut) : 9 }
  }
  // Unités de besoin qui mêlent plusieurs styles : sans style reconnu des deux côtés, pas d'équivalent (Joseph, 30/12/2026).
  // Pour les bières, le nom passe avant le détail du référentiel, qui range une blonde de 75 cl en IPA.
  const BIERES_MELEES = /^(Bouteilles 75|Magnums 1,5|Mini-f)/,
    MELEES = /^(Bouteilles 75|Magnums|Mini-f|Craft|Vodka|Anis|Cognac|BIB|Liqueurs)/
  function coeur(A, ref) {
    const R = A.R,
      over = R.cdg || {},
      garde = R.garde || {},
      ta = (R.report || 0) / 100,
      auj = A.auj,
      dl = R.delai + 7,
      dk = {},
      tol = Math.log(1 + (R.tolPrix || 15) / 100)
    for (const d in ref.det || {}) ref.det[d].split(' ').forEach((c) => (dk[c] = d))
    const C = ref.l.map(([code, nom, ub, pvc, d]) => ({
        code,
        nom,
        ub: fine(ub, nom + (ub === 'Vins sans alcool' && d ? ' ' + { rose: 'ROSE', blanc: 'BLANC', rouge: 'ROUGE', bulles: 'BRUT' }[d] : ''), code),
        pvc,
        d: FINES[ub] ? '' : (BIERES_MELEES.test(ub) && detail(ub, nom)) || d || detail(ub, nom, code),
        t: mots(nom),
        a: ans(nom),
        p: null,
      })),
      parCode = {},
      parUb = {}
    C.forEach((c) => {
      parCode[c.code] = c
      ;(parUb[c.ub] = parUb[c.ub] || []).push(c)
    })
    const S = A.P.filter((p) => p.r !== 'cof')
    // Des bières sans alcool se posent aussi au sol (Joseph, 30/12/2026) : la caisse ne dit pas lesquelles, ce sont les plus vendues
    // à la cave, autant que d'emplacements saisis par le magasin. Elles prennent alors le minimum de la bière au sol.
    S.filter((p) => /^Bières sans alcool/.test(p.ub) && p.qg > 0).sort((a, b) => b.qg - a.qg).slice(0, R.solSa || 0).forEach((p) => (p.auSol = true))
    S.forEach((p) => {
      if (!p.actif || p.q <= 0 || (p.lent && R.lentSansTampon)) return
      const t = tDe(p, R),
        w = p.r === 'sol' ? Math.max(1, place(p, R)) : (R.empl || {})[p.key] >= 2 ? 2 : 1, // deux places en linéaire : deux fois le minimum
        bon = p.cl === 'A' || p.cl === 'B',
        cap = Math.floor(p.prev(auj, Math.min(90, maxJ(p, R)))),
        mi = miniAn((bon ? Math.max(t[1], Math.min(t[0], BASE[p.r] || t[1], cap)) : t[1]) * w, p.prev(auj, 365))
      p.mini = mi
      p.tampon = bon ? Math.max(mi, Math.min(t[0] * w, cap)) : mi
    }) // le minimum en rayon prime, au-delà jamais plus de 3 mois de ventes ; celui des références lentes peut durer jusqu'à un an
    for (const p of S) {
      p.cdg = null
      p.bas = null
      p.t = mots(p.nom)
      p.d = estFine(p.ub) ? '' : (BIERES_MELEES.test(p.ub) && detail(p.ub, p.nom)) || p.codes.map((c) => dk[c]).find((x) => x) || detail(p.ub, p.nom, p.codes[0])
      const c = p.codes.map((x) => parCode[x]).find((x) => x)
      if (c && over[p.key] !== 0) {
        p.cdg = c
        p.lent = false
        if (!c.p || p.ca > c.p.ca) c.p = p
        p.d = c.d || p.d
        if (over[p.key] === undefined) p.cdgSrc = 'code'
      }
    }
    // même produit sous un autre code (nouveau millésime, ancien code) : mots communs, prix et âge cohérents
    const freq = {}
    C.concat(S).forEach((x) => x.t.forEach((m) => (freq[m] = (freq[m] || 0) + 1)))
    const poids = (l) => l.reduce((s, m) => s + 1 / Math.sqrt(freq[m] || 1), 0)
    for (const p of S) {
      if (p.cdg || over[p.key] === 0) continue
      let b = null,
        bs = 0
      for (const c of parUb[p.ub] || []) {
        const com = c.t.filter((m) => p.t.includes(m))
        if (!com.length || differe(c.nom, p.nom, p.univ)) continue
        const s = poids(com) / poids([...new Set([...c.t, ...p.t])]),
          ec = p.pvc ? Math.abs(Math.log(p.pvc / c.pvc)) : null,
          ok = s >= 0.8 ? ec === null || ec < 0.35 : s >= 0.62 ? ec !== null && ec < 0.2 : s >= 0.45 && p.univ === 'Vin' ? ec !== null && ec < 0.03 : false
        if (ok && s > bs) {
          bs = s
          b = c
        }
      }
      if (b) {
        p.cdg = b
        p.cdgSrc = 'nom'
        if (!b.p || p.ca > b.p.ca) b.p = p
      }
    }
    for (const p of S) if (!p.cdg && over[p.key] === 1) p.cdg = { code: p.code, nom: p.nom, ub: p.ub, pvc: p.pvc, d: p.d, t: p.t, p, hors: 1 }
    S.forEach((p) => {
      if (p.cdg && p.cdg.hors) (parUb[p.ub] = parUb[p.ub] || []).push(p.cdg)
    })
    const ubL = {}
    A.ubs.forEach((u) => (ubL[u.ub] = u))
    const equiv = (p) => {
      const l = []
      if (!p.pvc) return l
      for (const c of parUb[p.ub] || []) {
        if (!memeStyle(p, c) || niveau(p.ub, p.nom, p.pvc) !== niveau(c.ub, c.nom, c.pvc)) continue
        const ec = Math.abs(Math.log(c.pvc / p.pvc))
        if (ec > 2 * tol) continue
        const q = c.p,
          vend = q && q.actif && q.cl !== 'C',
          com = c.t.filter((m) => p.t.includes(m) && freq[m] < 60).length
        l.push({
          c,
          s: ec - (vend ? 0.12 : q && q.q > 0 && q.lent ? -0.05 : 0) - Math.min(2, com) * 0.08,
          direct: ec <= tol,
        })
      }
      return l.sort((a, b) => a.s - b.s)
    }
    // Un produit qui se vend bien dans son unité de besoin ne sort jamais (Joseph, 30/12/2026) : au moins autant que la moitié
    // des autres, ou dans les produits qui font 80 % du chiffre d'affaires
    const parU = {}
    S.forEach((p) => p.qg > 0 && (parU[p.ub] = parU[p.ub] || []).push(p.qg))
    for (const u in parU) parU[u] = parU[u].sort((a, b) => a - b)[Math.floor(parU[u].length / 2)]
    S.forEach((p) => (p.fort = p.q > 0 && ([p.cl, p.clg].some((c) => c === 'A' || c === 'B') || p.qg >= parU[p.ub])))
    // statut de chaque produit hors cœur de gamme
    const neuf = {}
    for (const p of S) {
      if (p.cdg || !(p.stk > 0 || p.actif || (R.suivi || {})[p.key]) || !parUb[p.ub]) continue
      const craft = /^Craft/.test(p.ub),
        u = ubL[p.ub],
        E1 = equiv(p),
        e = E1[0],
        j =
          p.q > 0
            ? (() => {
                for (let n = 0; n <= 360; n += 3) if (p.prev(auj, n) >= Math.max(0, p.stk)) return n
                return 999
              })()
            : 999
      const fs = (R.suivi || {})[p.key],
        ch = fs ? fs.eq : garde[p.key],
        cc = ch && ch !== 'garde' && parUb[p.ub].find((x) => x.code === ch),
        fait = !!(fs && cc),
        frais = fait && fs.ph === R.phk,
        vide = p.stk <= p.prev(auj, dl)
      let st,
        why = ''
      if (fait) st = 'fait'
      else if (p.q <= 0) st = 'dort'
      else if (cc) st = vide ? 'now' : 'ecoule'
      else if (craft) st = 'craft'
      else if (ch === 'garde') st = 'garde'
      else if (FETE.test(nz(p.nom))) st = 'saison'
      else if (!e) st = 'sans'
      else if (p.fort) st = 'top'
      else if (p.qg <= 0) st = 'sans'
      else if (u && u.local) ((st = 'avis'), (why = 'Vin de ta région'))
      else if (p.direct) ((st = 'avis'), (why = 'Achat direct'))
      else if (!e.direct) ((st = 'avis'), (why = 'Prix un peu différent'))
      else st = vide ? 'now' : 'ecoule'
      p.bas = {
        p,
        st,
        why,
        e: cc || (e && e.c),
        choisi: !!cc,
        frais,
        retard: fait && !frais && (auj - fs.d) / 864e5 > R.delai + 14,
        autres: E1.map((x) => x.c)
          .filter((x) => x !== (cc || e.c))
          .slice(0, 4),
        j,
      }
    }
    const L = S.filter((p) => p.bas)
      .map((p) => p.bas)
      .sort((a, b) => b.p.ca - a.p.ca)
    const mM = (A.moyM = {})
    S.forEach((p) => {
      if (p.cac > 0 && p.cout) {
        const m = (mM[p.r] = mM[p.r] || [0, 0])
        m[0] += p.cac
        m[1] += p.mc
      }
    })
    // le cœur de gamme n'est pas toute la gamme : un remplacement ne sert qu'à faire entrer une référence cœur de gamme absente. Le reste est au choix du magasin
    const enR = (c) => !!(c.p && c.p.stk > 0),
      pris = new Set(L.filter((b) => b.choisi && b.e).map((b) => b.e.code)),
      places = {},
      prix = {},
      rang = (p, x) => p.ub + '|' + niveau(p.ub, p.nom, x)
    A.prix = (p) => (prix[p.univ] = prix[p.univ] || prixDe(enRayon(A, p.univ)))(p)
    // Grands crus : un meuble à part, hors de la place des meubles vin (Joseph, 31/12/2026, 11 h 20)
    A.P.forEach((p) => (p.gc = p.univ === 'Vin' && niveau(p.ub, p.nom, A.prix(p)) === 4))
    // Vendu au bar et jamais à la cave : il ne prend pas de place dans les rayons de la cave, et rien ne s'arrête là (Joseph, 31/12/2026, 16 h 01)
    A.P.forEach((p) => (p.auBar = !p.gc && p.r !== 'mini' && p.r !== 'cof' && p.q > 0 && p.qg <= 0))
    // Places à prendre par unité de besoin et niveau de prix : une par référence cœur de gamme absente. Les produits sans aucune vente les
    // cèdent d'abord ; un produit qui se vend, même peu, n'est remplacé que s'il en reste. Univers sans fichier de ventes : rien à en conclure.
    // Sans alcool et softs : un seul univers, mais deux catégories de la caisse, donc deux fichiers possibles
    const fichier = (p) => (p.r === 'sa' || p.r === 'soft' ? p.r : p.univ),
      vend = new Set(A.P.filter((p) => p.q > 0).map(fichier))
    // Dès un mois de ventes, l'outil propose (Joseph, 31/12/2026, 9 h 32). « Sûr » : assez de mois pour la famille ; sinon la proposition est à
    // confirmer, et un produit qui s'est vendu sur cette courte période ne part pas pour un autre.
    // Hors saison, une courte période ne dit rien : un rosé ne se juge pas sur l'hiver.
    A.juge = (p) => p.jours >= 28 && p.sd >= Math.min(60, p.jours / 2) && !p.recent && vend.has(fichier(p))
    A.sur = (p) => A.juge(p) && p.jours >= aJuger(familleDe(p), R) && p.sd >= 60
    C.forEach((c) => !enR(c) && (places[rang(c, c.pvc)] = (places[rang(c, c.pvc)] || 0) + 1))
    L.forEach((b) => (b.choisi || (b.st === 'dort' && b.p.stk > b.p.stb && A.juge(b.p))) && places[rang(b.p, A.prix(b.p))]--)
    // Place fixée par le magasin (Joseph, 30/12/2026) : tant qu'il reste de la place, faire entrer ne fait rien sortir
    const Z0 = zones(A),
      room = (A.room = {})
    for (const z in Z0) room[z] = Math.max(0, capDe(A, z, Z0[z].n) - Z0[z].n)
    // Un échange qui coûte de la marge ne se propose pas, volume en plus compris (Joseph, 30/12/2026 et 02/01/2027) ; à décider, il doit en faire gagner
    L.filter((b) => !b.choisi && ['now', 'ecoule', 'avis'].includes(b.st))
      .sort((a, b) => (a.st === 'avis') - (b.st === 'avis') || a.p.cg - b.p.cg || (b.st === 'now') - (a.st === 'now'))
      .forEach((b) => {
        const l = [b.e, ...b.autres],
          x = l
            .filter((c) => !enR(c) && !pris.has(c.code) && (b.st === 'avis' || Math.abs(Math.log(c.pvc / b.p.pvc)) <= tol))
            .filter((c) => gainB(A, b.p, c, ta).m > (b.st === 'avis' ? 5 : -1e-9))
            .sort((x, y) => gainB(A, b.p, y, ta).m - gainB(A, b.p, x, ta).m)[0]
        // Produit récent : on attend. Période courte : on ne remplace pas ce qui s'est vendu
        if (!x || !(b.p.q > 0 ? A.sur(b.p) : A.juge(b.p)) || !(places[rang(b.p, b.p.pvc)] > 0)) {
          b.st = 'libre'
          return
        }
        if (b.st !== 'avis' && room[zoneDe(b.p)] > 0) {
          room[zoneDe(b.p)]--
          b.st = 'libre'
          return
        }
        places[rang(b.p, b.p.pvc)]--
        pris.add(x.code)
        b.autres = l.filter((c) => c !== x && !enR(c))
        b.e = x
      })
    L.forEach((b) => {
      if (b.e && b.p.q > 0) b.g = gainB(A, b.p, b.e, ta)
    })
    // pas plus de N remplacements par commande : les autres attendent leur tour et sont recommandés comme avant
    let nb = L.filter((b) => b.frais).length
    L.filter((b) => b.st === 'now')
      .sort((a, b) => b.choisi - a.choisi || (b.g ? b.g.m : 0) - (a.g ? a.g.m : 0))
      .forEach((b) => {
        if (!b.choisi && nb >= (R.maxBasc === undefined ? 10 : R.maxBasc)) b.st = 'tour'
        else nb++
      })
    L.forEach((b) => (b.nv = b.st === 'now' || b.frais || b.retard))
    // demande reprise par l'équivalent : seulement la part que le vieux stock ne couvre plus
    const moy = {}
    S.forEach((p) => {
      if (p.cac > 0 && p.cout) {
        const m = (moy[p.r] = moy[p.r] || [0, 0])
        m[0] += p.cac
        m[1] += p.mc
      }
    })
    for (const b of L) {
      if (!['now', 'ecoule', 'fait'].includes(b.st)) continue
      const c = b.e,
        o = b.p
      let q = c.p
      if (!q || !A.P.includes(q)) {
        q = neuf[c.code]
        if (!q) {
          const m = moy[o.r] || [1, 0.35],
            pr = c.pvc / TVA(o.univ),
            mu = (pr * m[1]) / m[0]
          q = neuf[c.code] = {
            key: 'CDG' + c.code,
            code: c.code,
            codes: [c.code],
            nom: c.nom,
            ub: c.ub,
            r: o.r,
            univ: o.univ,
            g: o.g,
            cl: 'C',
            stk: 0,
            q: 0,
            actif: false,
            cout: pr - mu,
            mu,
            tm0: null,
            tm1: null,
            neuf: true,
            cdg: c,
            lent: false,
            ca: 0,
            prev0: () => 0,
            tampon: 0,
            direct: false,
            rep: [],
          }
        }
      }
      ;(q.rep = q.rep || []).push(o)
      if (b.nv) {
        q.relais = true
        if (!q.neuf && !q.actif && !(R.stop || {})[q.key]) q.intro = true
      }
    }
    const N = Object.values(neuf)
    for (const q of N) {
      const now = q.rep.filter((o) => o.bas.nv)
      q.pret = now.length > 0
      if ('BC'.indexOf(now.concat(q.rep)[0].cl) >= 0) q.cl = q.rep.some((o) => o.cl === 'B' || o.cl === 'A') ? 'B' : 'C'
      const t = R.rayons[q.r]
      q.tampon = q.cl === 'B' ? t.t[0] : t.t[1]
      q.prev = (a, n) => q.rep.reduce((s, o) => s + Math.max(0, o.prev(a, n) - Math.max(0, o.stk)) * ta, 0)
      q.p30 = q.rep.reduce((s, o) => s + o.p30 * ta, 0)
      q.duree = maxJ(q, A.R)
    }
    const dans = S.filter((p) => p.stk > 0 && parUb[p.ub]),
      cg = dans.filter((p) => p.cdg),
      vd = S.filter((p) => p.cg > 0 && parUb[p.ub]),
      caT = vd.reduce((s, p) => s + p.cg, 0),
      caC = vd.filter((p) => p.cdg).reduce((s, p) => s + p.cg, 0)
    A.C = { L, neuf: N, refs: dans.length, refsC: cg.length, ca: caT, caC, liste: C, parUb, maj: ref.maj, alias: S.filter((p) => p.cdgSrc === 'nom').length }
    return A
  }
  // un vin qui tourne peu se commande par 2, pas par carton entier
  const lotDe = (p, T) => (p.r === 'vin' && (p.cl === 'C' || p.mini < T.vin.lot) ? Math.max(1, Math.min(T.vin.lot, T.vin.t[1] || 1)) : T[p.r].lot)
  const bascule = (A, p) => A.C && A.R.bascule !== false && p.bas && ['now', 'ecoule', 'fait'].includes(p.bas.st)
  /* ---- Familles du stock maximum ---- */
  const BASE = { sol: 24, crem: 6, b75: 6, mini: 1, vin: 6, vinf: 1, spi: 1, sa: 6, soft: 12, epi: 6 }
  const FAMILLES = {
    biere: 'Bières classiques',
    craft: 'IPA et craft',
    vin: 'Vins',
    spi: 'Spiritueux',
    sa: 'Sans alcool et softs',
    epi: 'Épicerie',
  }
  const familleDe = (p) =>
    p.r === 'epi' ? 'epi' : /^(sa|soft)$/.test(p.r) ? 'sa' : p.univ === 'Bière' ? (/IPA|^Craft/.test(p.ub) ? 'craft' : 'biere') : p.univ === 'Vin' ? 'vin' : 'spi'
  // Durée de vie, en mois (Joseph, 31/12/2026) : seulement la craft, 6 mois, et les bières allemandes en 50 cl, 1 an ; le reste n'en a pas
  const VIE = { craft: ['IPA et craft', 6], all50: ['Bières allemandes en 50 cl', 12] }
  const vieDe = (p) => (p.univ !== 'Bière' || p.r === 'cof' ? null : /IPA|^Craft/.test(p.ub) ? 'craft' : /50 cl$/.test(p.ub) ? 'all50' : null)
  const vieJ = (p, R) => {
    const k = vieDe(p),
      v = (R.vie || {})[k]
    return k ? (v === undefined ? VIE[k][1] : v) * 30.4 || 9999 : 9999
  }
  // Stock maximum, en mois de ventes, durées de Joseph (31/12/2026, 9 h 02), réglé par famille : un spiritueux vendu 2 fois par an « peut être ok », une IPA non.
  // Jamais au-delà de la durée de vie. Coffrets : 2 mois.
  const STOCK = { biere: 2, craft: 3, vin: 6, spi: 12, sa: 2, epi: 2 }
  // Jours de ventes à avoir pour qu'une proposition soit sûre (Joseph, 31/12/2026 : « si on sort un mois, ça biaise ») : autant que le stock maximum de
  // sa famille, 3 mois au moins, 9 au plus. Un spiritueux vendu 2 fois par an ne se juge pas sur un trimestre.
  const aJuger = (k, R) => {
    const v = (R.stock || {})[k],
      m = v === undefined ? STOCK[k] : v
    return Math.round(30 * Math.min(9, Math.max(3, m || 9)))
  }
  const maxJ = (p, R) => {
    if (p.r === 'cof') return 60
    const k = familleDe(p),
      v = (R.stock || {})[k]
    return Math.min(Math.round((v === undefined ? STOCK[k] : v) * 30.4) || 9999, vieJ(p, R))
  }
  /* ---- Plan : quelles références gardent leur place ? ---- */
  // la bière au sol se compte en emplacements de caisses, à part de la crémaillère et des mini-fûts
  const miniAn = (n, an) => Math.min(n, Math.max(1, Math.ceil(an)))
  const tDe = (p, R) => R.rayons[p.auSol ? 'sol' : p.r].t // stock minimum [normal, tourne peu]
  const zoneDe = (x) =>
    x.r === 'cof' ? 'cof' : x.gc ? 'Grands crus' : x.auBar ? 'Au bar' : x.univ !== 'Bière' ? x.univ : x.r === 'sol' ? 'Bière au sol' : x.r === 'mini' ? 'Mini-fûts' : 'Bière en crémaillère'
  const place = (p, R) => (p.r === 'sol' ? Math.max(0, (R.empl || {})[p.key] === undefined ? 1 : +R.empl[p.key]) : (R.empl || {})[p.key] >= 2 ? 2 : 1)
  // place disponible dans une zone : celle fixée par le magasin, sinon celle d'aujourd'hui
  const capDe = (A, z, n) => (z !== 'Mini-fûts' && z !== 'Grands crus' && z !== 'Au bar' && Math.round((A.R.places || {})[z] || 0)) || n
  function zones(A) {
    const Z = {},
      pl = []
    for (const p of A.P) {
      if (p.r === 'cof') continue
      const z = zoneDe(p),
        o = (Z[z] = Z[z] || { z, ca: 0, n: 0, ub: {} }),
        u = (o.ub[p.ub] = o.ub[p.ub] || { ub: p.ub, ca: 0, n: 0 })
      o.ca += p.cg
      u.ca += p.cg
      if (p.stk > p.stb) {
        const w = place(p, A.R)
        o.n += w
        u.n += w
      }
    }
    return (A.Z = Z)
  }
  // répartit un nombre de places selon les ventes, au moins une par unité de besoin vendue, total exact
  function repartit(o, tot) {
    const l = Object.values(o.ub)
        .filter((u) => u.ca > 0)
        .sort((a, b) => b.ca - a.ca),
      ca = l.reduce((s, u) => s + u.ca, 0)
    Object.values(o.ub).forEach((u) => (u.vise = 0))
    if (!l.length) return
    if (tot < l.length) {
      l.slice(0, tot).forEach((u) => (u.vise = 1))
      return
    }
    l.forEach((u) => {
      u.x = (tot * u.ca) / ca
      u.vise = Math.max(1, Math.floor(u.x))
    })
    let d = tot - l.reduce((s, u) => s + u.vise, 0)
    while (d > 0) {
      l.sort((a, b) => b.x - b.vise - (a.x - a.vise))[0].vise++
      d--
    }
    while (d < 0) {
      const c = l.filter((u) => u.vise > 1).sort((a, b) => a.x - a.vise - (b.x - b.vise))[0]
      if (!c) break
      c.vise--
      d++
    }
  }
  /* bières au sol : quoi doubler, quoi retirer */
  function sol(A, tot) {
    const o = A.Z['Bière au sol']
    if (!o || !o.n) return null
    const T = tot > 0 ? Math.round(tot) : o.n
    repartit(o, T)
    const l = Object.values(o.ub)
      .filter((u) => u.n || u.vise)
      .map((u) => {
        const L = A.P.filter((p) => p.r === 'sol' && p.ub === u.ub),
          st = L.filter((p) => p.stk > 0),
          d = u.vise - u.n
        // on ajoute une place à celle qui vend le plus par emplacement ; on retire d'abord les références à sortir
        const add = {},
          w = {}
        st.forEach((p) => (w[p.key] = place(p, A.R)))
        const bon = st.filter((p) => p.note && p.note[0] === 'garder' && p.cg > 0)
        for (let i = 0; i < d && bon.length; i++) {
          const b = bon.slice().sort((a, c) => c.cg / (w[c.key] + 1) - a.cg / (w[a.key] + 1))[0]
          if (w[b.key] >= 3) break
          w[b.key]++
          add[b.key] = (add[b.key] || 0) + 1
        }
        const ret =
          d < 0
            ? st
                .filter((p) => p.note && p.note[0] === 'arreter')
                .sort((a, b) => a.cg - b.cg)
                .slice(0, -d)
            : []
        return {
          ub: u.ub,
          n: u.n,
          vise: u.vise,
          d,
          pr: u.n / o.n,
          pc: o.ca ? u.ca / o.ca : 0,
          plus: bon.filter((p) => add[p.key]).map((p) => ({ p, n: add[p.key] })),
          ret,
        }
      })
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    return { T, n: o.n, l, refs: A.P.filter((p) => p.r === 'sol' && p.stk > 0).sort((a, b) => b.ca - a.ca) }
  }
  // une bière au sol qui vend 3 fois la médiane mérite 2 places, si 2 caisses de 24 partent en moins de 3 mois
  function doubler(A) {
    const l = A.P.filter((p) => p.r === 'sol' && p.stk > 0 && p.p30g > 0),
      m = l.map((p) => p.p30g).sort((a, b) => a - b)[Math.floor(l.length / 2)] || 0
    return l
      .filter((p) => p.note && p.note[0] === 'garder' && p.p30g >= 3 * m && p.prev(A.auj, 90) >= 48)
      .sort((a, b) => b.p30g - a.p30g)
      .map((p) => ({ p, x: p.p30g / m, n: place(p, A.R) }))
  }
  // Le minimum en rayon et le carton entamé passent avant le stock maximum (Joseph, 31/12/2026, 9 h 17 : « c'est comme ça »)
  const normal = (p, R) => (p.tampon || 0) + Math.max(1, (R.lots || {})[p.key] || R.rayons[p.r].lot) - 1
  /* ---- Trésorerie : stock actuel contre stock utile, famille par famille ---- */
  function treso(A) {
    const o = {},
      vq = {},
      T = A.R.rayons
    for (const p of A.P) {
      if (p.r === 'cof') continue
      const x = (o[p.univ] = o[p.univ] || { u: p.univ, st: 0, ut: 0, ca: 0, ach: 0, j: 0 })
      if (p.stk > 0) x.st += p.val
      x.ca += p.ca
      const a = Math.max(0, p.ca - p.marge) / A.jours
      x.ach += a
      // stock utile : le minimum en rayon des références qui restent, plus les ventes entre deux livraisons
      const garde = p.note ? p.note[0] === 'garder' : !!p.cdg || (p.actif && !bascule(A, p)),
        te = garde ? p.tampon || tDe(p, A.R)[1] : 0,
        mi = te * (p.cout || 0)
      x.mi = (x.mi || 0) + mi
      const jc = Math.min((A.R.n || 21) + A.R.delai, vieJ(p, A.R)),
        vj = Math.max(0, p.q) / A.jours,
        // le minimum et les ventes d'ici la livraison, sans dépasser le plafond ; le minimum seul peut le dépasser
        base = Math.max(te, Math.min(te + vj * jc, vj * maxJ(p, A.R))),
        // un reste de carton n'est pas de l'argent à libérer
        cible = garde ? Math.max(base, Math.min(p.stk, te + normal(p, A.R) - (p.tampon || 0))) : base,
        ut = mi + (vj * jc > 0 ? (a * jc * (cible - te)) / (vj * jc) : (cible - te) * (p.cout || 0))
      x.ut += ut
      // les mêmes montants, en nombre de bouteilles et canettes
      if (p.univ !== 'Épicerie') {
        const k = p.r === 'sol' ? 'Bière au sol' : p.univ === 'Bière' ? 'Autres bières' : p.univ,
          b = (vq[k] = vq[k] || { u: k, q0: 0, q1: 0, vj: 0, e0: 0, e1: 0, n0: 0, n1: 0 })
        if (p.stk > 0) {
          b.q0 += p.stk
          b.e0 += p.val
          b.n0++
        }
        if (garde) b.n1++
        b.vj += vj
        b.q1 += cible
        b.e1 += ut
      }
    }
    for (const x of A.plan.aj) {
      if (x.c.p || x.r === 'cof') continue
      const y = (o[x.univ] = o[x.univ] || { u: x.univ, st: 0, ut: 0, ca: 0, ach: 0, j: 0 })
      y.mi = (y.mi || 0) + x.cout
      y.ut += x.cout
      const k = x.r === 'sol' ? 'Bière au sol' : x.univ === 'Bière' ? 'Autres bières' : x.univ,
        b = vq[k]
      if (b) {
        b.q1 += x.q
        b.n1++
        b.e1 += x.cout
      }
    }
    const l = Object.values(o).filter((x) => x.ca > 0 || x.st > 0),
      S = l.reduce((s, x) => s + x.st, 0),
      C = l.reduce((s, x) => s + x.ca, 0)
    l.forEach((x) => {
      x.ps = S ? x.st / S : 0
      x.pc = C ? x.ca / C : 0
      x.d = x.st - x.ut
      x.j = x.ach ? x.st / x.ach : 999
      x.ju = x.ach ? x.ut / x.ach : 0
    })
    return {
      vol: ['Bière au sol', 'Autres bières', 'Vin', 'Spiritueux', 'Sans alcool et softs'].map((k) => vq[k]).filter(Boolean),
      l: l.sort((a, b) => b.d - a.d),
      st: S,
      mi: l.reduce((s, x) => s + (x.mi || 0), 0),
      ut: l.reduce((s, x) => s + x.ut, 0),
    }
  }
  /* ---- Simulation annuelle : CA, marge, trésorerie. t = clients qui suivent, el = effet de la place sur les ventes ---- */
  function simule(A, t, el) {
    const an = 365 / A.jours,
      z = () => ({ ca: 0, m: 0, n: 0, base: 0 }),
      R = { swap: z(), place: z(), stop: z(), ub: {} },
      sw = new Set()
    A.C.L.forEach((b) => {
      if (!['now', 'tour', 'ecoule', 'fait'].includes(b.st) || !b.e || b.p.q <= 0) return
      const g = gainB(A, b.p, b.e, t)
      sw.add(b.p)
      if (b.st === 'fait') return
      R.swap.base = (R.swap.base || 0) + b.p.ca * b.p.fs * an
      R.swap.ca += g.ca
      R.swap.m += g.m
      R.swap.n++
      if (g.m > 0) R.swap.ok = (R.swap.ok || 0) + 1
    })
    A.plan.X.forEach((p) => {
      if (sw.has(p)) return
      R.stop.n++
      if (p.q > 0) {
        R.stop.ca -= p.ca * p.fs * (1 - t) * an
        R.stop.m -= Math.max(0, p.marge) * p.fs * (1 - t) * an
      }
    })
    for (const k in A.Z) {
      const o = A.Z[k],
        l = Object.values(o.ub),
        v = l.reduce((s, u) => s + (u.vise || 0), 0)
      if (!v || l.length < 2) continue
      for (const u of l) {
        if (!u.n || !u.ca || !u.vise) continue
        const f = Math.pow((u.vise * (k === 'Bière au sol' ? 1 : o.n / v)) / u.n, el) - 1
        let mg = 0,
          ca = 0
        A.P.forEach((p) => {
          if (p.ub === u.ub && zoneDe(p) === k) {
            mg += p.marge
            ca += p.ca
          }
        })
        const x = { ca: u.ca * f * an, m: ca ? (u.ca * f * an * mg) / ca : 0 }
        R.ub[k + '|' + u.ub] = x
        R.place.ca += x.ca
        R.place.m += x.m
        R.place.n++
      }
    }
    const T = ['swap', 'place', 'stop']
    R.tot = { ca: T.reduce((s, k) => s + R[k].ca, 0), m: T.reduce((s, k) => s + R[k].m, 0) }
    R.an = { ca: A.P.reduce((s, p) => s + p.ca * p.fs, 0) * an, m: A.P.reduce((s, p) => s + p.marge * p.fs, 0) * an }
    return R
  }
  const VOL = {
    normal: { sol: [24, 24], crem: [6, 6], b75: [6, 6], mini: [1, 1], vin: [6, 2], vinf: [1, 1], spi: [6, 1], sa: [6, 6], soft: [12, 6], epi: [6, 6] },
    fort: { sol: [48, 24], crem: [6, 6], b75: [6, 6], mini: [2, 1], vin: [6, 2], vinf: [2, 1], spi: [6, 1], sa: [12, 6], soft: [24, 12], epi: [8, 6] },
    plein: { sol: [72, 24], crem: [12, 6], b75: [12, 6], mini: [3, 1], vin: [12, 2], vinf: [3, 1], spi: [6, 2], sa: [24, 6], soft: [48, 12], epi: [12, 6] },
    maxi: { sol: [96, 24], crem: [12, 6], b75: [12, 6], mini: [4, 1], vin: [18, 2], vinf: [3, 1], spi: [6, 2], sa: [24, 6], soft: [48, 12], epi: [12, 6] },
  }
  const LOTM = { sol: 36, crem: 12, b75: 6, mini: 2, vin: 12, vinf: 3, spi: 3, sa: 24, soft: 48, epi: 12 }
  const cadence = (p) => (p.cout >= 60 ? 1 : p.cout >= 25 ? 3 : LOTM[p.r] || 6) // quantité tenable en un mois de mise en avant
  function plan(A, non) {
    const U = {}
    A.ubs.forEach((u) => (U[u.ub] = u))
    non = non || {}
    const V = A.P.filter((p) => p.stk > p.stb && p.r !== 'cof') // ce qui n'est qu'au bar ne prend pas de place à la cave
    for (const p of V) {
      const s = p.bas && p.bas.st,
        m = (non[p.key] || {}).m
      p.vie = vieJ(p, A.R)
      p.note = p.cdg
        ? ['garder', 'Cœur de gamme']
        : m && m !== 'Liste précédente'
          ? ['garder', m]
          : s === 'garde'
            ? ['garder', 'Gardé à ta demande']
            : p.fort
              ? ['garder', 'Se vend bien']
              : ['now', 'tour', 'ecoule', 'fait'].includes(s)
                ? ['arreter', 'Remplacé']
                : null
    }
    // Hors du cœur de gamme ne suffit pas pour sortir (Joseph, 30/12/2026) : il faut une référence cœur de gamme de la même
    // unité de besoin qui prend la place, une sortie pour une entrée. Les produits sans aucune vente partent les premiers ;
    // ceux qui se vendent restent. Sans cœur de gamme dans l'unité de besoin, rien ne sort. Les meubles restent pleins.
    const man = A.C.liste.filter((c) => !c.hors && !(c.p && c.p.stk > 0)),
      libre = {}
    const pris = new Set(V.filter((p) => p.note && p.note[0] === 'arreter' && p.bas.e).map((p) => p.bas.e.code))
    man.forEach((c) => !pris.has(c.code) && (libre[c.ub] = libre[c.ub] || []).push(c))
    // Au prix le plus proche, parmi les références de même couleur ou style et de même niveau de prix ; jamais
    // du simple au double (choix de Claude, à confirmer) : le haut de gamme n'a pas de plafond
    const releve = (p) => {
      const x = A.prix(p),
        ec = (c) => Math.abs(Math.log(c.pvc / x))
      return (libre[p.ub] || []).filter((c) => c.pvc > 0 && ec(c) < Math.LN2 && memeStyle(p, c) && niveau(p.ub, p.nom, x) === niveau(c.ub, c.nom, c.pvc)).sort((a, b) => ec(a) - ec(b))[0]
    }
    V.filter((p) => !p.note)
      .sort((a, b) => b.val - a.val)
      .forEach((p) => {
        const c = p.q > 0 || !A.juge(p) ? null : releve(p)
        if (p.q > 0) p.note = ['garder', p.qg > 0 ? 'Ton choix' : 'Se vend au bar']
        else if (c && !(A.room[zoneDe(p)] > 0 && A.room[zoneDe(p)]--)) {
          p.laisse = c // la référence qui prend sa place
          libre[p.ub] = libre[p.ub].filter((x) => x !== c)
          p.note = ['arreter', 'Jamais vendu']
        } else p.note = ['garder', A.juge(p) ? 'Jamais vendu' : 'Ton choix']
      })
    // Trop de références pour la place : src/gamme/reequilibre.ts en décide, du rayon vers les niveaux de prix, selon les ventes
    const Z = zones(A)
    V.forEach((p) => {
      if (p.note[0] === 'arreter' && !p.rep) p.tampon = 0
    }) // pas de minimum en rayon pour ce qui doit sortir
    const G = V.filter((p) => p.note[0] === 'garder'),
      X = V.filter((p) => p.note[0] === 'arreter'),
      ng = {}
    G.forEach((p) => {
      const z = zoneDe(p)
      ng[z] = (ng[z] || 0) + place(p, A.R)
    })
    const uv = Z,
      aj = man.map((c) => ({ ub: c.ub, univ: universOf(c.ub), r: rayonOf(c.ub), gc: niveau(c.ub, c.nom, c.pvc) === 4, c }))
    aj.forEach((x) => {
      const z = zoneDe(x)
      if (z !== 'cof') ng[z] = (ng[z] || 0) + 1
    })
    // nombre visé par unité de besoin, dans sa zone
    for (const z in Z) {
      const c = Z[z].n
      repartit(Z[z], capDe(A, z, c))
    }
    A.place = Object.keys(Z)
      .filter((z) => Z[z].n > 0)
      .map((z) => {
        const l = V.filter((p) => zoneDe(p) === z),
          dort = l.filter((p) => p.q <= 0 && A.juge(p)),
          reste = dort.filter((p) => p.note[0] === 'garder' && !p.cdg).length,
          n = Z[z].n,
          cap = capDe(A, z, n),
          entrer = aj.filter((x) => zoneDe(x) === z).length,
          sortir = l.filter((p) => p.note[0] === 'arreter').reduce((s, p) => s + place(p, A.R), 0),
          double = z === 'Bière au sol' ? doubler(A).filter((x) => x.n < 2).length : 0,
          vite = l.filter((p) => p.q > 0 && p.cj < 90).length / Math.max(1, l.length)
        // Signal, à part du conseil du moment : réduire si un cinquième des références ne se vend pas, ouvrir si presque tout
        // se vend et part en moins de 3 mois (seuils proposés par Claude, à confirmer)
        const sens = !l.some((p) => A.sur(p)) ? '' : dort.length >= 0.2 * l.length && reste ? 'reduire' : dort.length <= 0.05 * l.length && vite >= 0.6 ? 'ouvrir' : '',
          de = sens === 'reduire' ? reste : sens === 'ouvrir' ? Math.min(Math.ceil(cap / 10), Math.max(0, entrer - sortir) + double) : 0
        return { z, n, cap, dort: dort.length, dortVal: dort.reduce((s, p) => s + p.val, 0), vite, entrer, sortir, sens: de ? sens : '', de }
      })
    A.ubs.forEach((u) => {
      if (u.r === 'cof') return
      u.vise = 0
      let n = 0,
        ca = 0,
        zn = 0,
        zc = 0
      for (const z in Z) {
        const o = Z[z].ub[u.ub]
        if (o) u.vise += o.vise
      }
      if (u.univ === 'Bière') {
        const z = Object.keys(Z)
            .filter((z) => Z[z].ub[u.ub])
            .sort((a, b) => Z[b].ub[u.ub].ca - Z[a].ub[u.ub].ca)[0],
          o = Z[z]
        if (!o) return
        u.zone = z
        u.zca = o.ca
        u.pr = o.n ? o.ub[u.ub].n / o.n : 0
        u.pc = o.ca ? o.ub[u.ub].ca / o.ca : 0
        u.ec = (u.pr - u.pc) * 100
        u.st = u.pr >= 1.25 * u.pc && u.ec >= 1.5 ? 'trop' : u.pr <= 0.8 * u.pc && u.ec <= -1.5 ? 'peu' : 'ok'
      }
    })
    // ordre d'entrée : d'abord ce qui s'est déjà vendu ici, puis les unités de besoin qui vendent
    const vu = {}
    aj.sort((a, b) => (b.c.p ? b.c.p.cg : 0) - (a.c.p ? a.c.p.cg : 0) || ((U[b.ub] || {}).cg || 0) - ((U[a.ub] || {}).cg || 0))
    aj.forEach((x, i) => {
      const p = x.c.p,
        m = (A.moyM || {})[x.r] || [1, 0.35],
        pr = x.c.pvc / TVA(x.univ),
        t = A.R.rayons[x.r]
      x.k = vu[x.ub] = (vu[x.ub] || 0) + 1
      x.q = t.t[1]
      x.cu = p && p.cout ? p.cout : pr * (1 - m[1] / m[0])
      x.cout = x.q * x.cu
      x.i = i
    })
    entrees(A, aj)
    return (A.plan = { V, G, X, uv, aj, mix: mix(A, V, uv), mixG: mix(A, G, uv) })
  }
  // les références cœur de gamme de la prochaine commande, dans l'ordre d'entrée ; refait quand la liste à faire entrer change
  function entrees(A, aj) {
    aj.concat((A.plan || {}).aj || []).forEach((x) => x.c.p && delete x.c.p.entre)
    const pre = new Set(A.C.L.filter((b) => ['now', 'tour', 'ecoule', 'fait'].includes(b.st) && b.e).map((b) => b.e.code)),
      nouv = A.C.L.filter((b) => b.nv).length
    A.entre =
      A.R.bascule === false
        ? []
        : aj
            .filter(
              (x) =>
                !pre.has(x.c.code) && !(x.c.p && (x.c.p.actif || (A.R.stop || {})[x.c.p.key])) && !(A.R.stop || {})['CDG' + x.c.code] && !(A.R.sans || {})[x.r],
            )
            .sort((a, b) => a.k - b.k || a.i - b.i)
            .slice(0, Math.max(0, (A.R.maxEntre === undefined ? 10 : A.R.maxEntre) - nouv))
            .map((x) => {
              const g = (A.ubs.find((u) => u.ub === x.ub) || { L: [] }).L[0]
              return x.c.p
                ? Object.assign(x.c.p, { entre: x.q })
                : {
                    key: 'CDG' + x.c.code,
                    code: x.c.code,
                    codes: [x.c.code],
                    nom: x.c.nom,
                    ub: x.ub,
                    r: x.r,
                    univ: x.univ,
                    g: g ? g.g : 'brun',
                    cl: 'C',
                    stk: 0,
                    q: 0,
                    actif: false,
                    cout: x.cu,
                    mu: 0,
                    tm0: null,
                    tm1: null,
                    neuf: true,
                    entre: x.q,
                    cdg: x.c,
                    lent: false,
                    ca: 0,
                    p30: 0,
                    prev: () => 0,
                    prev0: () => 0,
                    tampon: x.q,
                    direct: false,
                    rep: [],
                  }
            })
  }
  // équilibre du mix : 100 quand chaque unité de besoin pèse autant en références qu'en ventes
  function mix(A, L, Z) {
    let t = 0,
      w = 0
    const n = {},
      nz = {}
    L.forEach((p) => {
      const z = zoneDe(p),
        k = z + '|' + p.ub,
        q = p.key ? place(p, A.R) : 1
      n[k] = (n[k] || 0) + q
      nz[z] = (nz[z] || 0) + q
    })
    for (const z in Z) {
      if (!nz[z] || Z[z].ca <= 0) continue
      let e = 0
      for (const b in Z[z].ub) e += Math.abs((n[z + '|' + b] || 0) / nz[z] - Z[z].ub[b].ca / Z[z].ca)
      t += (1 - e / 2) * Z[z].ca
      w += Z[z].ca
    }
    return w ? (t / w) * 100 : 0
  }
  // mois de mise en avant qu'il reste à faire pour solder les sorties avant l'échéance
  const effort = (A, jours) => A.plan.X.reduce((s, p) => s + Math.ceil(Math.max(0, p.stk - (p.q > 0 ? p.prev(A.auj, jours) : 0) - 0.5) / cadence(p)), 0)
  function destock(A) {
    const l = [],
      m = new Date(A.auj).getMonth(),
      fete = m === 11 || m < 2,
      U = {}
    A.ubs.forEach((u) => (U[u.ub] = u))
    for (const p of A.plan.V) {
      if (!p.cout || (fete && FETE.test(nz(p.nom)))) continue
      const jam = p.q <= 0,
        sort = p.note[0] === 'arreter',
        tard = !jam && p.cj > p.vie
      if ((!sort && !(tard && p.cl !== 'A')) || (sort && !jam && !tard && p.cj <= 60)) continue
      const trop = sort ? p.stk : Math.ceil(p.stk - Math.max(p.tampon, tDe(p, A.R)[1], p.prev(A.auj, Math.round(p.vie)))),
        q = Math.min(cadence(p), trop)
      if (q <= 0) continue
      const mois = jam ? null : p.cj / 30,
        tva = TVA(p.univ),
        plancher = Math.ceil(p.cout * 1.1 * tva * 10 - 0.001) / 10,
        x = jam || mois > 12 || tard ? 0.3 : 0.2
      let prix = p.pvc ? Math.max(plancher, Math.round(p.pvc * (1 - x) * 10) / 10) : null
      if (prix && prix > p.pvc * 0.95) prix = 0
      const cher = p.cout >= 25,
        a =
          {
            sol: 'Au bar : bière de la semaine, proposée à chaque table',
            crem: 'Au bar : bière de la semaine, proposée à chaque table',
            b75: 'Au bar, à partager : une par table',
            mini: 'En tête de rayon, avec ton conseil pour une soirée à la maison',
            vin: cher ? 'Conseil en caisse, bien en vue' : 'Au bar : vin du moment au verre, 6 verres par bouteille',
            vinf: 'Au bar : au verre',
            spi: cher
              ? p.stk > 1
                ? 'Ouvre une bouteille au bar, vends les autres au conseil'
                : 'Conseil en caisse, bien en vue'
              : 'Au bar : cocktail ou verre du moment',
            sa: 'Au bar : la boisson sans alcool de la semaine',
            soft: 'Au bar : proposé en premier avec chaque planche',
            epi: 'En caisse et avec les planches',
          }[p.r] || 'En tête de rayon'
      const u = U[p.ub],
        sur = u && u.ec > 0
      l.push({
        p,
        q,
        jam,
        mois,
        lib: q * p.cout,
        a,
        x,
        prix,
        plancher,
        sort,
        tard,
        pr: ((tard && p.vie < 400 ? 2 : 1) * (sur ? 4 : 1) * (q * p.cout + 25)) / Math.ceil(trop / cadence(p)),
      })
    }
    return l.sort((a, b) => b.pr - a.pr)
  }
  // où en sera la gamme si on tient n produits par mois ?
  function projette(A, n, pas = [6, 12]) {
    const { V, X, uv } = A.plan,
      st = new Map(X.map((p) => [p, p.stk])),
      ord = destock(A).filter((x) => x.sort),
      o = new Map(ord.map((x, i) => [x.p, i])),
      out = {}
    let lib = 0,
      rem = 0
    for (let m = 1; m <= Math.max(...pas); m++) {
      const r = X.filter((p) => st.get(p) > 0.5),
        reste = (12 - m + 1) * 30,
        S = new Set(
          r
            .filter((p) => !(p.q > 0 && st.get(p) <= p.prev(A.auj, reste)))
            .sort((a, b) => (o.has(a) ? o.get(a) : 1e6) - (o.has(b) ? o.get(b) : 1e6))
            .slice(0, n),
        )
      for (const p of r) {
        let q = p.q > 0 ? p.prev(+A.auj + (m - 1) * 30 * 864e5, 30) : 0
        if (S.has(p)) {
          const k = Math.min(cadence(p), Math.max(0, st.get(p) - q))
          q += k
          lib += k * p.cout
          rem += ((k * (p.pvc || p.cout * 1.8)) / TVA(p.univ)) * 0.25
        }
        st.set(p, st.get(p) - q)
      }
      if (pas.includes(m)) {
        const L = V.filter((p) => !st.has(p) || st.get(p) > 0.5).concat(
          A.plan.aj.slice(0, Math.ceil((A.plan.aj.length * m) / 6)).map((x) => ({ ub: x.ub, univ: x.univ, r: x.r, cdg: x.c })),
        )
        out[m] = { refs: L.length, mix: mix(A, L, uv), reste: X.filter((p) => st.get(p) > 0.5).length, cdg: L.filter((p) => p.cdg).length, lib, rem }
      }
    }
    return out
  }
  const choixD = (l, n) => {
    const c = {},
      o = []
    for (const x of l) {
      if (o.length >= n) break
      if ((c[x.p.univ] || 0) >= Math.ceil(n * 0.45)) continue
      c[x.p.univ] = (c[x.p.univ] || 0) + 1
      o.push(x)
    }
    return o
  }
  /* ---- Mesure : que deviennent les ventes de l'unité de besoin après un remplacement ? ---- */
  const photo = (A) => {
    const q = {}
    A.P.forEach((p) => {
      if (p.q > 0) q[p.key] = [Math.round(p.q * 10) / 10, Math.round(p.ca * 10) / 10]
    })
    return { deb: +A.R.deb, fin: +A.R.fin, q }
  }
  function mesure(A, suivi, photos) {
    const J = 864e5,
      som = (g, a, b) => {
        let s = 0
        for (let t = new Date(a), i = 0; t <= b && i < 1200; i++) {
          s += A.sais[g][t.getMonth()]
          t.setDate(t.getDate() + 1)
        }
        return s
      },
      cur = photo(A),
      K = Object.keys(suivi),
      vus = new Set(K),
      G = [],
      pb = []
    const parK = {}
    A.P.forEach((p) => (parK[p.key] = p))
    const eqK = (c) => A.P.filter((p) => p.cdg && p.cdg.code === c).map((p) => p.key)
    K.forEach((k) => eqK(suivi[k].eq).forEach((x) => vus.add(x)))
    const lots = {}
    K.forEach((k) => {
      const s = suivi[k]
      ;(lots[s.ph] = lots[s.ph] || []).push(k)
    })
    for (const h in lots) {
      const B = photos[h]
      if (!B) continue
      const ks = lots[h],
        d = suivi[ks[0]].d,
        liv = d + A.R.delai * J
      let a, D
      if (cur.fin <= B.fin || cur.fin <= liv) {
        pb.push('attente')
        continue
      }
      if (Math.abs(cur.deb - B.deb) < J) {
        let Z = B
        for (const z in photos) {
          const f = photos[z]
          if (Math.abs(f.deb - B.deb) < J && f.fin >= liv && f.fin < cur.fin && (Z === B || f.fin < Z.fin)) Z = f
        }
        a = Z.fin + J
        D = (k) => [0, 1].map((i) => Math.max(0, (cur.q[k] || [0, 0])[i] - (Z.q[k] || [0, 0])[i]))
      } else if (cur.deb >= liv - J) {
        a = cur.deb
        D = (k) => cur.q[k] || [0, 0]
      } else {
        pb.push('dates')
        continue
      }
      const cs = {},
        ra = (g) => (cs[g] === undefined ? (cs[g] = som(g, a, cur.fin) / Math.max(0.01, som(g, B.deb, B.fin))) : cs[g]),
        E = (k) => {
          const p = parK[k],
            b = B.q[k]
          if (!b) return [0, 0]
          const r = ra(p ? p.g : 'brun')
          return [b[0] * r, b[1] * r]
        }
      const ix = {}
      let T = [0, 0]
      for (const k in parK) {
        if (vus.has(k) || parK[k].r === 'cof') continue
        const u = parK[k].univ,
          i = (ix[u] = ix[u] || [0, 0]),
          x = D(k)[1],
          y = E(k)[1]
        i[0] += x
        i[1] += y
        T[0] += x
        T[1] += y
      }
      const I = (u) => {
          const i = ix[u] && ix[u][1] >= 300 ? ix[u] : T
          return i[1] > 0 ? Math.min(2, Math.max(0.5, i[0] / i[1])) : 1
        },
        parE = {}
      ks.forEach((k) => (parE[suivi[k].eq] = parE[suivi[k].eq] || []).push(k))
      for (const c in parE) {
        const s = suivi[parE[c][0]],
          i = I(s.univ)
        let pe = 0,
          at = 0
        parE[c].forEach((k) => {
          pe += Math.max(0, E(k)[1] * i - D(k)[1])
          at += E(k)[0] * i
        })
        let g = 0,
          q = 0,
          qa = 0,
          ca = 0
        eqK(c).forEach((k) => {
          const x = D(k),
            y = E(k)
          g += x[1] - y[1] * i
          ca += x[1]
          q += x[0]
          qa += y[0] * i
        })
        const px = q ? ca / q : pe / Math.max(0.1, at)
        const uk = Object.keys(parK).filter((k) => parK[k].ub === s.ub)
        G.push({
          ks: parE[c],
          eq: s.eqN,
          ub: s.ub,
          univ: s.univ,
          d,
          j: Math.round((cur.fin - a) / J) + 1,
          perdu: pe,
          repris: g,
          v: 2 * px * px * (q + qa),
          ubA: uk.reduce((z, k) => z + E(k)[1] * i, 0),
          ubR: uk.reduce((z, k) => z + D(k)[1], 0),
        })
      }
    }
    const pe = G.reduce((s, x) => s + x.perdu, 0),
      re = G.reduce((s, x) => s + x.repris, 0),
      se = pe ? Math.sqrt(G.reduce((s, x) => s + x.v, 0)) / pe : 9,
      j = G.length ? Math.min(...G.map((x) => x.j)) : 0
    return { G, pe, re, taux: pe ? re / pe : null, se, j, sur: pe > 0 && se <= 0.25 && j >= 28, pb: [...new Set(pb)] }
  }
  /* ---- Commande ---- */
  function besoin(A, n) {
    const { R, auj } = A,
      T = R.rayons,
      no = R.sans || {},
      l = [],
      pool = []
    const cr = A.P.filter((p) => p.r === 'crem' && /^Craft/.test(p.ub))
    const act = A.C && R.bascule !== false,
      PL = act
        ? A.P.concat(
            A.C.neuf.filter((q) => q.pret && !(R.stop || {})[q.key]),
            (A.entre || []).filter((q) => q.neuf),
          )
        : A.P
    for (const p of PL) {
      if (p.entre && act) {
        if (no[p.r]) continue
        const lot = (R.lots || {})[p.key] || lotDe(p, T),
          q = Math.ceil(p.entre / lot) * lot
        l.push({ p, q, qt: 0, cout: p.cout, f: p.prev(auj, n), sec: 0, lot, direct: p.direct })
        continue
      }
      if (act && p.note && p.note[0] === 'arreter' && !p.rep) continue
      if (p.neuf ? false : bascule(A, p) || (A.dst && A.dst.has(p.key) && !p.rep)) continue
      if ((!p.neuf && !p.intro && (p.q <= 0 || !(p.actif || (p.cdg && !(R.stop || {})[p.key] && p.p30 >= 3)))) || p.r === 'cof' || no[p.r] || (p.r === 'crem' && /^Craft/.test(p.ub))) continue
      const pl =
        act && !p.neuf && p.rep
          ? (a, m) => p.prev(a, m) + p.rep.reduce((s, o) => s + (Math.max(0, o.prev(a, m) - Math.max(0, o.stk)) * (R.report || 0)) / 100, 0)
          : p.prev
      const f0 = pl(auj, n),
        sec = ((R.sec || {})[p.cl] || 0) / 100,
        f = f0 * (1 + sec),
        stk = Math.max(0, p.stk),
        lot = (R.lots || {})[p.key] || lotDe(p, T),
        mx = Math.max(pl(auj, maxJ(p, R)), n > maxJ(p, R) ? f : 0)
      const arr = (b) => {
        let q = lot === 1 ? Math.max(0, Math.round(b - 0.001)) : b > 0.4 ? Math.ceil(b / lot - 0.15) * lot : 0
        const lim = p.tampon > 0 || lot === 1 ? Math.max(mx, p.tampon + lot - 1) : p.cl === 'A' && stk <= 0 && mx >= lot * 0.5 ? Math.max(mx, lot) : mx
        while (q > 0 && stk + q > lim) q -= lot
        return Math.max(0, q)
      }
      let tot = arr(f + p.tampon - stk),
        q = p.cl === 'A' ? tot : Math.min(tot, arr(f - stk))
      if (act && p.relais && stk <= 0 && q <= 0) ((q = lot), (tot = Math.max(tot, lot)))
      // En rupture ou presque : au moins un carton, s'il se vend avant sa date
      if (q <= 0 && pl(auj, 30) >= 3 && stk < pl(auj, 15) && lot <= pl(auj, Math.min(365, vieJ(p, R)))) ((q = lot), (tot = Math.max(tot, lot)))
      const qt = tot - q // l'équivalent doit être là quand l'ancien disparaît
      if (tot > 0) l.push({ p, q, qt, cout: p.cout, f: f0, sec, lot, direct: p.direct })
    }
    if (!no.crem && cr.length) {
      const f = cr.reduce((s, p) => s + p.prev(auj, n), 0),
        stk = cr.reduce((s, p) => s + Math.max(0, p.stk), 0),
        nr = cr.filter((p) => p.stk > 0).length,
        b = f + nr * T.crem.t[0] - stk,
        cc = cr.filter((p) => p.q > 0),
        cu =
          cc.reduce((s, p) => s + p.cout * p.q, 0) /
          Math.max(
            1,
            cc.reduce((s, p) => s + p.q, 0),
          )
      pool.push({
        n: 'Craft et crémaillère',
        u: 'bouteilles',
        f,
        stk,
        tampon: nr * T.crem.t[0],
        b,
        q: b > 0 ? Math.ceil(b / T.crem.lot) * T.crem.lot : 0,
        cu,
        ref: cr,
      })
    }
    const fu = no.fut
      ? []
      : A.futs
          .filter((o) => o.lit > 0 || o.stk > 0)
          .map((o) => {
            const f = o.prev(auj, n),
              b = f + o.tampon - o.stk
            return { o, f, b, q: b > 0 ? Math.max(0, Math.round(b / 20)) : 0, cu: o.cl * 20 }
          })
    const cen =
        l.filter((x) => !x.direct).reduce((s, x) => s + x.q * x.cout, 0) + pool.reduce((s, x) => s + x.q * x.cu, 0) + fu.reduce((s, x) => s + x.q * x.cu, 0),
      dir = l.filter((x) => x.direct).reduce((s, x) => s + x.q * x.cout, 0)
    // le stock tampon complète la commande jusqu'au franco, en commençant par les meilleures ventes
    let c = cen,
      reste = 0
    for (const x of l.filter((x) => x.qt > 0).sort((a, b) => b.p.p30 * b.p.mu - a.p.p30 * a.p.mu)) {
      if (!x.direct && (R.toutTampon || c < R.franco)) {
        x.q += x.qt
        c += x.qt * x.cout
        x.tp = x.qt
        x.qt = 0
      } else if (x.direct && R.toutTampon) {
        x.q += x.qt
        x.tp = x.qt
        x.qt = 0
      } else if (!x.direct) reste += x.qt * x.cout
    }
    return { n, l: l.filter((x) => x.q > 0), plus: l.filter((x) => x.qt > 0), pool, fu, vente: cen, cen: c, tamp: c - cen, reste, dir }
  }
  function attente(A) {
    // marge perdue si on saute la commande d'aujourd'hui
    const { auj, R } = A,
      d1 = R.delai,
      d2 = R.delai + 7
    let perte = 0,
      sem = 0
    const T = []
    for (const p of A.P) {
      if (!p.q || p.r === 'cof' || (R.sans || {})[p.r]) continue
      const w = p.prev(auj, 7) * p.mu
      sem += Math.max(0, w)
      if (!p.actif || /^Craft/.test(p.ub)) continue
      const rl = bascule(A, p) && p.bas.e.p && p.bas.e.p.stk > 0 ? 1 - (R.report || 0) / 100 : 1
      const a = p.prev(auj, d1),
        b = p.prev(auj, d2),
        m = Math.min(b - a, Math.max(0, b - Math.max(0, p.stk)))
      if (m > 0 && p.mu > 0) {
        const e = m * p.mu * rl
        perte += e
        T.push({ n: p.nom, e, p })
      }
    }
    const cr = A.P.filter((p) => /^Craft/.test(p.ub))
    if (cr.length && !(R.sans || {}).crem) {
      const S = cr.reduce((s, p) => s + Math.max(0, p.stk), 0),
        a = cr.reduce((s, p) => s + p.prev(auj, d1), 0),
        b = cr.reduce((s, p) => s + p.prev(auj, d2), 0),
        m = Math.min(b - a, Math.max(0, b - S)),
        mu =
          cr.reduce((s, p) => s + p.marge, 0) /
          Math.max(
            1,
            cr.reduce((s, p) => s + p.q, 0),
          )
      if (m > 0) {
        perte += m * mu
        T.push({ n: 'Craft et crémaillère', e: m * mu })
      }
    }
    if (!(R.sans || {}).fut)
      for (const o of A.futs) {
        sem += o.prev(auj, 7) * o.ml
        const a = o.prev(auj, d1),
          b = o.prev(auj, d2),
          m = Math.min(b - a, Math.max(0, b - o.stk))
        if (m > 0 && o.ml > 0) {
          perte += m * o.ml
          T.push({ n: 'Fûts : ' + o.n, e: m * o.ml, o })
        }
      }
    T.sort((a, b) => b.e - a.e)
    return { perte, sem, T }
  }
  function verdict(A, n) {
    const B = besoin(A, n),
      W = attente(A),
      fr = A.R.franco,
      seuil = (W.sem * A.R.seuil) / 100,
      grave = W.perte > seuil
    let next = null
    if (B.cen < fr)
      for (const d of [21, 28, 35, 42, 49, 56])
        if (d > n && besoin(A, d).cen >= fr) {
          next = d
          break
        }
    let k
    if (!grave) k = 'saute'
    else if (B.cen >= fr) k = 'ok'
    else if (next) k = 'allonge'
    else k = 'sous'
    return { k, B, W, seuil, next }
  }
  /* ---- Actions prioritaires ---- */
  const eur = (x) =>
    Math.round(x)
      .toLocaleString('fr-FR')
      .replace(/\u202f/g, ' ') + ' €'
  function actions(A) {
    const { auj, R, P } = A,
      a = [],
      top = (l, n = 8) => l.slice(0, n),
      it = (p, t) => ({ n: p.nom, t, key: p.key })
    const ru = P.filter((p) => p.actif && p.cl === 'A' && p.r !== 'cof' && !/^Craft/.test(p.ub) && p.mu > 0 && !bascule(A, p) && p.stk < p.prev(auj, R.delai))
      .map((p) => ({ p, e: Math.max(0, p.prev(auj, 30) - p.stk) * p.mu }))
      .sort((x, y) => y.e - x.e)
      .slice(0, 10)
    if (ru.length)
      a.push({
        id: 'rupture',
        e: ru.reduce((s, x) => s + x.e, 0),
        ic: 'Rupture',
        t: ru.length > 1 ? `Recommande tes ${ru.length} meilleures ventes épuisées` : `Recommande ${ru[0].p.nom}`,
        d: 'Elles seront vides avant la prochaine livraison. Commence par le haut de la liste.',
        g: 'de marge en jeu sur 30 jours',
        l: top(ru, 10).map((x) =>
          it(x.p, `${Math.max(0, Math.round(x.p.stk))} en stock, ${x.p.p30 < 1.5 ? '1 vendue' : Math.round(x.p.p30) + ' vendues'} en 30 jours`),
        ),
        go: 'cmd',
      })
    const fz = A.futs
      .filter((o) => o.ml > 0 && o.prev(auj, R.delai + 7) > o.stk)
      .map((o) => ({ o, e: Math.max(0, o.p30 - o.stk) * o.ml }))
      .sort((x, y) => y.e - x.e)
    if (fz.length)
      a.push({
        id: 'futs',
        e: fz.reduce((s, x) => s + x.e, 0),
        ic: 'Bar',
        t: `Prévois des fûts en ${fz
          .slice(0, 2)
          .map((x) => x.o.n.toLowerCase())
          .join(' et ')}`,
        d: 'Ces styles manqueront d’ici deux semaines. La bière est à ton choix, seul le style compte.',
        g: 'de marge en jeu sur 30 jours',
        l: fz.map((x) => ({ n: x.o.n, t: `${Math.round(x.o.stk)} L en réserve, ${Math.round(x.o.p30)} L servis en 30 jours` })),
        go: 'cmd',
      })
    const m = new Date(auj).getMonth(),
      noel = P.filter((p) => p.stk > 0 && (p.r === 'cof' || /BEAUJOLAIS NOUVEAU|CALENDRIER|NOEL|CHRISTMAS/.test(nz(p.nom)))),
      ete = P.filter((p) => p.g === 'rose' && p.stk > 0)
    const nn = noel.filter((p) => !/^Coffrets et compositions bière/.test(p.ub) || /CALENDRIER|NOEL/.test(nz(p.nom)))
    if ((m === 11 || m < 2) && nn.length) {
      const v = nn.reduce((s, p) => s + p.val, 0)
      if (v > 150)
        a.push({
          id: 'noel',
          e: v,
          ic: 'Saison',
          t: 'Vends maintenant ce qui ne se vendra plus après les fêtes',
          d: 'Table d’entrée et proposition à chaque client. Ce qui reste début janvier : ouvre les coffrets et vends les bouteilles à l’unité.',
          g: 'de stock à risque',
          l: top(nn.sort((x, y) => y.val - x.val)).map((p) => it(p, `${p.stk} en stock, ${eur(p.val)}`)),
          go: 'gamme',
        })
    }
    if (m >= 7 && m <= 9) {
      const x = ete.filter((p) => p.exces > 0),
        v = x.reduce((s, p) => s + p.exces, 0)
      if (v > 100)
        a.push({
          id: 'rose',
          e: v,
          ic: 'Saison',
          t: 'Finis les rosés avant l’automne',
          d: 'Mets-les en avant au bar et en cave. Pas de nouvelle commande.',
          g: 'de stock à écouler',
          l: top(x.sort((a, b) => b.exces - a.exces)).map((p) => it(p, `${p.stk} en stock`)),
          go: 'gamme',
        })
    }
    const ids = new Set(nn.map((p) => p.key)),
      ex = P.filter((p) => p.q > 0 && p.exces > 25 && !(ids.has(p.key) && (m === 11 || m < 2))).sort((x, y) => y.exces - x.exces)
    if (A.dest && A.dest.length) {
      const D = A.dest
      a.push({
        id: 'dest',
        e: D.reduce((s, x) => s + x.lib, 0),
        ic: 'Déstockage',
        t: D.length > 1 ? `Déstocke ces ${D.length} produits` : `Déstocke ${D[0].p.nom}`,
        d: 'C’est la liste de la semaine pour tenir ton plan. D’abord au bar et au conseil, sans remise. Le prix de sortie vient après deux semaines.',
        g: 'de stock à libérer',
        l: D.map((x) => it(x.p, `${x.q} à vendre. ${x.a}`)),
        go: 'suivi',
      })
    }
    if (!A.dest && ex.length) {
      const t = top(ex)
      a.push({
        id: 'exces',
        e: t.reduce((s, p) => s + p.exces, 0),
        ic: 'Surstock',
        t: `Écoule ces ${t.length} produits, sans en recommander`,
        d: 'Tête de rayon, conseil en caisse, service au verre ou en composition. Un ou deux produits par semaine suffisent.',
        g: 'de trésorerie à libérer',
        l: t.map((p) => it(p, `${Math.round(p.stk)} en stock, soit ${p.cj > 720 ? 'plus de 2 ans' : Math.round(p.cj / 30) + ' mois'} de vente`)),
        go: 'gamme',
      })
    }
    const ja = P.filter((p) => p.q <= 0 && p.stk > 0 && !ids.has(p.key)).sort((x, y) => y.val - x.val)
    if (!A.dest && ja.length > 4) {
      const t = top(ja, 10)
      a.push({
        id: 'jamais',
        e: t.reduce((s, p) => s + p.val, 0),
        ic: 'Dort',
        t: `Décide pour 10 produits jamais vendus`,
        d: `${ja.length} références n’ont fait aucune vente (${eur(ja.reduce((s, p) => s + p.val, 0))}). Commence par ces 10 : dégustation, conseil ou prix de sortie. Garde celles qui viennent d’arriver.`,
        g: 'immobilisés dans ces 10',
        l: t.map((p) => it(p, `${p.stk} en stock, ${eur(p.val)}`)),
        go: 'gamme',
      })
    }
    const px = (x) => Math.round(x * 100) + ' %',
      an = P.filter((p) => p.ca > 200 && p.qc > 20 && p.tm0 !== null && p.tm0 < 0.12 && !p.promo).sort((x, y) => y.cac - x.cac),
      vr = an.filter((p) => p.tm1 < 0.12)
    if (an.length)
      a.push({
        id: 'marge',
        e: an.reduce((s, p) => s + p.cac, 0),
        ic: 'Prix',
        t: `Vérifie ${an.length} marge${an.length > 1 ? 's' : ''} très basse${an.length > 1 ? 's' : ''} : promo ou erreur de prix ?`,
        d: `L’export calcule la marge au prix d’achat normal, sans les promos de la centrale. Un achat en promo se signale ligne par ligne.${
          vr.length
            ? ` À regarder d’abord : ${vr
                .map((p) => p.nom)
                .slice(0, 3)
                .join(', ')}, bas même avec une promo.`
            : ' Sinon, vérifie le prix de vente.'
        }`,
        g: 'de ventes concernées, pas une perte',
        l: [...an]
          .sort((x, y) => (y.tm1 < 0.12) - (x.tm1 < 0.12))
          .slice(0, 10)
          .map((p) => ({ ...it(p, `${px(p.tm0)} affichés, environ ${px(p.tm1)} avec une promo de ${R.promoTx} %`), promo: 1 })),
        go: 'gamme',
      })
    const pe = A.ubs
        .filter((u) => u.st === 'peu' && u.r !== 'cof' && A.sais[saisonOf(u.ub)][m] >= 0.8)
        .map((u) => ({ u, e: (((u.pc - u.pr) * (u.zca || A.un[u.univ].ca)) / A.jours) * 30 * 0.1 * (u.ca ? u.marge / u.ca : 0) }))
        .sort((x, y) => y.e - x.e),
      tr = A.ubs.filter((u) => u.st === 'trop').sort((x, y) => y.ec - x.ec)
    if (pe.length)
      a.push({
        id: 'ub',
        e: pe.slice(0, 3).reduce((s, x) => s + x.e, 0),
        ic: 'Gamme',
        t: `Donne plus de place à : ${pe
          .slice(0, 3)
          .map((x) => x.u.ub)
          .join(', ')}`,
        d: tr.length
          ? `Prends la place sur : ${tr
              .slice(0, 3)
              .map((u) => u.ub)
              .join(', ')}.`
          : 'Ajoute une ou deux références dans ces rayons.',
        g: 'de marge par mois si ces rayons gagnent 10 % de l’écart',
        l: pe.slice(0, 5).map((x) => ({ n: x.u.ub, t: `${Math.round(x.u.pr * 100)} % des références pour ${Math.round(x.u.pc * 100)} % du CA` })),
        go: 'gamme',
      })
    const le = P.filter((p) => p.lent && p.stk > 0 && p.q > 0)
    if (le.length > 5)
      a.push({
        id: 'lent',
        e: le.reduce((s, p) => s + p.stk * p.cout, 0) * 0.2,
        ic: 'Gamme',
        t: `Sors du sol ${Math.min(le.length, 10)} bières trop lentes`,
        d: `${le.length} bières au sol mettent trop longtemps à vendre 24 bouteilles. Passe-les en crémaillère ou arrête-les.`,
        g: 'de stock allégé (estimation)',
        l: top(
          le.sort((x, y) => x.p30 - y.p30),
          10,
        ).map((p) => it(p, `${p.p30 < 1 ? 'moins de 1' : Math.round(p.p30)} vendue(s) en 30 jours`)),
        go: 'gamme',
      })
    if (A.C && R.bascule !== false) {
      const w = A.C.L.filter((b) => b.st === 'now')
      if (w.length)
        a.push({
          id: 'coeur',
          e: (w.reduce((s, b) => s + b.p.ca, 0) / A.jours) * 30,
          ic: 'Cœur de gamme',
          t:
            w.length > 1
              ? `Remplace ${w.length} produits épuisés par leur équivalent cœur de gamme`
              : `Remplace ${w[0].p.nom} par son équivalent cœur de gamme`,
          d: 'Ne les recommande pas. Leur remplaçant est déjà en rayon ou dans ta commande : mets-le à la même place.',
          g: 'de ventes à reprendre sur 30 jours',
          l: w.map((b) => ({ n: b.p.nom, t: `remplacé par ${b.e.p ? b.e.p.nom : b.e.nom}` })),
          go: 'gamme',
        })
    }
    const ordre = { dest: 1.1, coeur: 0.5, rupture: 1.6, futs: 1.6, noel: 1.5, exces: 0.55, jamais: 0.35, marge: 0.12, ub: 2.5, lent: 0.6, rose: 1 }
    return a.map((x) => ({ ...x, s: x.e * (ordre[x.id] || 1) })).sort((x, y) => y.s - x.s)
  }
  return {
    nz,
    RAYONS,
    SAISONS,
    REGIONS,
    STYLES,
    UNIV,
    rayonOf,
    universOf,
    saisonOf,
    classer,
    fine,
    lire,
    analyser,
    coeur,
    bascule,
    detail,
    vin: (nom) => vin(nz(nom)),
    seuils,
    niveau,
    GRAND_CRU,
    prixDe,
    enRayon,
    VOL,
    doubler,
    gainB,
    simule,
    treso,
    zones,
    sol,
    VIE,
    FAMILLES,
    aJuger,
    STOCK,
    vieDe,
    vieJ,
    plan,
    entrees,
    mix,
    effort,
    projette,
    destock,
    choixD,
    photo,
    mesure,
    besoin,
    attente,
    verdict,
    actions,
    eur,
  }
})()
export default E
