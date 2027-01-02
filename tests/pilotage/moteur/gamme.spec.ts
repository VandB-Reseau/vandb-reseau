import { expect, test } from '@playwright/test'
import { rangsDe, type Ligne } from '../../../src/gamme/etages'
import { cartesDe, gestesDe, mix } from '../../../src/gamme/detail'
import { aVerifier, pointer, ruptures } from '../../../src/gamme/rayon'
import { recap } from '../../../src/gamme/recap'
import { feuillesRecap } from '../../../src/gamme/exportsExcel'
import { penche, reequilibre } from '../../../src/gamme/reequilibre'
import { cleUb, dire, niveauDe } from '../../../src/gamme/ub'
import { bilan, boissons, poserMeubles, calculer, categoriesManquantes, deIso, iso, etatAnterieur, etatNeuf, etatSuivant, exportsVides, lignesCommande, manque, moteur as E, nomRef, passerCommande, ranger, referencesEnStock, referencesParFamille, stockReel, type Exports } from '../../../src/gamme/etat'
import { lireListeCoeur, lireReferentiel } from '../../../src/gamme/referentielFichier'
import { MANQUANT, coeurFictif, exempleFictif, lignesBar, referentielFictif } from '../gamme-fictive'

// Règles de « Gamme », sur un magasin inventé
const x = exempleFictif()
const ligne = (cles: string[]) => (l: unknown[]) => Object.fromEntries(cles.map((k, i) => [k, l[i]]))
const f = (sig: string, rows: unknown[]) => [{ nom: sig, fam: sig, sig, n: rows.length, rows }]
const v = ['code', 'nom', 'q', 'v', 'ca', 'mb']
const exports = { stock: f('s', x.stock.map(ligne(['code', 'nom', 'stk', 'val', 'pr', 'cat', 'sc']))), cave: f('c', x.cave.map(ligne(v))), bar: f('b', x.bar.map(ligne(v))) } as unknown as Exports
const PRENOM = ['Alba', 'Boréal', 'Cobalt', 'Delta', 'Ébène', 'Fjord', 'Granit', 'Havre']
const jour = new Date(2026, 9, 27), depart = () => ({ ...etatNeuf(), region: 'Bretagne', deb: x.deb, fin: x.fin })
const passe = (etat = depart(), j = jour) => { const c = calculer(etat, exports, referentielFictif(), j); return { A: c.A!, etat: c.etat } }

test('Minimums et maximums de Joseph : bière au sol 24, crémaillère 6, vin 6 ou 2, stock maximum par famille', () => {
  const e = etatNeuf()
  expect(e.rayons.sol.t[1]).toBe(24)
  expect(e.rayons.crem.t).toEqual([6, 6])
  expect(e.rayons.vin.t).toEqual([6, 2])
  expect(e.stock).toEqual({ biere: 2, craft: 3, vin: 6, spi: 12, sa: 2, epi: 2 })
})

test('Il manque un fichier : pas de calcul, pas d’erreur', () => {
  expect(calculer(depart(), { stock: [], cave: [], bar: [] }, referentielFictif(), jour).A).toBeNull()
})

test('Le cœur de gamme absent du magasin est à faire entrer ; aucun produit du cœur de gamme n’est à sortir', () => {
  const { A } = passe()
  expect(A.plan.absents!.map((a) => a.c.nom)).toContain(MANQUANT)
  expect(A.plan.X.filter((p) => p.cdg)).toEqual([])
})

test('Une commande passée se retient : les remplacements partent dans le suivi, une seule fois', () => {
  const { A, etat } = passe(), attendus = A.C.L.filter((b) => b.st === 'now').length
  expect(attendus).toBeGreaterThan(0)
  expect(attendus).toBeLessThanOrEqual(etat.maxBasc)
  passerCommande(A, etat)
  expect(Object.keys(etat.suivi)).toHaveLength(attendus)
  const apres = passe(etat)
  expect(apres.A.C.L.filter((b) => b.frais)).toHaveLength(attendus)
})

test('Sorties : un produit qui se vend bien reste, et rien ne sort sans une référence cœur de gamme pour prendre sa place', () => {
  const { A } = passe(), ubs = [...new Set(A.plan.V.map((p) => p.ub))]
  expect(A.plan.X.length).toBeGreaterThan(0)
  expect(A.plan.X.filter((p) => p.fort).map((p) => p.nom)).toEqual([])
  for (const u of ubs) {
    // Les arrêts qui rendent de la place, « Ma gamme » les décide à part
    const sortent = A.plan.places!.filter((p) => p.ub === u), dorment = A.plan.V.filter((p) => p.ub === u && !p.cdg && p.q <= 0)
    expect(sortent.length, u).toBeLessThanOrEqual(A.plan.absents!.filter((x) => x.ub === u).length)
    // Tant qu'un produit sans aucune vente reste en rayon au même niveau de prix, aucun produit qui se vend ne sort
    const niveau = (p: (typeof sortent)[number]) => niveauDe(p.ub, p.nom, A.prix(p))
    for (const k of new Set(sortent.filter((p) => p.q > 0).map(niveau))) expect(dorment.filter((p) => niveau(p) === k && !sortent.includes(p)).map((p) => p.nom), u).toEqual([])
  }
  // Un grand magasin n'est jamais ramené à une taille : mêmes règles avec 3 000 références de plus
  const plus = Array.from({ length: 3000 }, (_, i) => ({ code: `SWH9${String(i).padStart(4, '0')}`, nom: `Whisky essai ${i} 70 cl`, stk: 1, val: 30, pr: 30, cat: 'SPIRITUEUX', sc: 'WHISKIES' }))
  const grand = calculer(depart(), { ...exports, stock: [...exports.stock, { nom: 'x', fam: 'x', sig: 'x', n: 1, rows: plus }] }, referentielFictif(), jour).A!
  expect(grand.plan.places!.length).toBeLessThanOrEqual(grand.plan.absents!.length)
})

test('Sans cœur de gamme, sans ventes déposées ou sur une période trop courte : rien ne sort', () => {
  const ref = referentielFictif(), sans = { ...ref, coeur: { ...ref.coeur, l: ref.coeur.l.filter((l) => l[2] !== 'Softs et mixers') } }
  const X = (e = depart(), y = exports, r: typeof ref = ref) => calculer(e, y, r, jour).A!.plan.X
  expect(X().some((p) => p.r === 'soft')).toBe(true)
  expect(X(depart(), exports, sans).filter((p) => p.r === 'soft')).toEqual([])
  const ote = (l: Exports['cave']) => l.map((y) => ({ ...y, rows: y.rows.filter((r) => !r.code.startsWith('S')) }))
  expect(X(depart(), { ...exports, cave: ote(exports.cave), bar: ote(exports.bar) }).filter((p) => p.univ === 'Spiritueux')).toEqual([])
  expect(X({ ...depart(), deb: iso(+deIso(depart().fin) - 20 * 864e5) }).filter((p) => p.q <= 0)).toEqual([])
})

test('La gamme se choisit sur les ventes de la cave, la commande compte aussi le bar', () => {
  const cible = passe().A.plan.X.find((p) => p.q <= 0)!, vente = { code: cible.code, nom: cible.nom, q: 400, v: 0, ca: 900, mb: 400 }
  const avecBar = calculer(depart(), { ...exports, bar: [{ ...exports.bar[0], rows: [...exports.bar[0].rows, vente] }] }, referentielFictif(), jour).A!
  const p = avecBar.P.find((y) => y.key === cible.key)!, place = (a: typeof avecBar) => a.ubs.find((u) => u.ub === cible.ub)!.pc
  // Vendu au bar seulement : il reste, sans peser dans la place de la cave, et ses ventes comptent dans les besoins
  expect([p.note?.[0], p.qg]).toEqual(['garder', 0])
  expect(place(avecBar)).toBe(place(passe().A))
  expect(p.p30).toBeGreaterThan(0)
})

test('Unités de besoin fines : un cola n’est pas l’équivalent d’un kombucha', () => {
  const ub = (nom: string, cat = 'SOFT', sc = 'AUTRES') => E.classer({ key: 'x', code: 'ZXX000001', nom, cat, sc }, {}).ub
  expect([ub('Essai Cola 33 cl'), ub('Essai Kombucha citron 33 cl'), ub('Essai Ginger beer 20 cl'), ub('Essai Limonade pêche'), ub('Jus de pomme')]).toEqual(['Colas', 'Kombuchas et kéfirs', 'Tonics et ginger beers', 'Limonades et sodas', 'Jus et boissons aux fruits'])
  expect([ub('Essai IPA 0,3%', 'SANS ALCOOL', 'BIERE'), ub('Essai blonde 0,0%', 'SANS ALCOOL', 'BIERE'), ub('Essai rosé 0%', 'SANS ALCOOL', 'VIN')]).toEqual(['Bières sans alcool IPA', 'Bières sans alcool blondes', 'Vins sans alcool rosés'])
  // L'ancien classement du réseau est traduit, et chaque unité garde son rayon
  expect(E.fine('Softs et mixers', 'Essai Cola')).toBe('Colas')
  expect(['Colas', 'Vins sans alcool rosés', 'Sauces et condiments'].map(E.universOf)).toEqual(['Sans alcool et softs', 'Sans alcool et softs', 'Épicerie'])
})

test('Échanges proposés : même style seulement, remplaçant absent du magasin, jamais à perte', () => {
  const biere = (code: string, nom: string, pvc: number, q: number, stk: number) => ({ code, nom, pvc, q, stk })
  // Dix 75 cl vendues, dont deux faibles : une blonde et une au style inconnu ; le cœur de gamme a une blonde, une IPA et une blanche absentes
  const l = [...Array.from({ length: 8 }, (_, i) => biere(`BBO75${i}`, `Forte triple ${PRENOM[i]} 75 cl`, 7, 200 + i, 6)), biere('BBO758', 'Pré vert blonde 75 cl', 7, 20, 6), biere('BBO759', 'Mystère du moulin 75 cl', 7, 20, 6)]
  const stock = l.map((p) => ({ code: p.code, nom: p.nom, stk: p.stk, val: p.stk * 4, pr: 4, cat: 'BIERE', sc: 'CREMAILLERE' })), cave = l.map((p) => ({ code: p.code, nom: p.nom, q: p.q, v: 0, ca: (p.q * p.pvc) / 1.2, mb: p.q * (p.pvc / 1.2 - 4) }))
  const passer = (prix: number, enStock: string[] = [], volCoeur = 20) => {
    const coeur = { maj: '', l: [['BBO901', 'Colline blonde 75 cl', 'Bouteilles 75 cl', prix, 'ipa'], ['BBO902', 'Torrent IPA 75 cl', 'Bouteilles 75 cl', 7.1, 'ipa'], ['BBO903', 'Nuée blanche 75 cl', 'Bouteilles 75 cl', 7.1, 'blanche']] as [string, string, string, number, string][] }
    const plus = enStock.map((code) => ({ code, nom: 'Colline blonde 75 cl', stk: 6, val: 24, pr: 4, cat: 'BIERE', sc: 'CREMAILLERE' }))
    const f = (rows: unknown[]) => [{ nom: 'x', fam: 'x', sig: 'x', n: 1, rows }]
    const A = calculer(depart(), { stock: f([...stock, ...plus]), cave: f(cave), bar: [] } as unknown as Exports, { classement: Object.fromEntries(l.map((p) => [p.code, 'Bouteilles 75 cl'])), coeur, reglages: { volCoeur } }, jour).A!
    return A.C.L.filter((b) => ['now', 'tour', 'ecoule', 'avis'].includes(b.st)).map((b) => [b.p.nom, b.e.nom, b.autres.length])
  }
  expect(passer(7.4)).toEqual([['Pré vert blonde 75 cl', 'Colline blonde 75 cl', 0]])
  expect(passer(5.4)).toEqual([])
  // Un peu moins cher : à volume égal il perdrait 1 ou 2 € par an, mais un cœur de gamme vend plus que ce qu'il remplace
  expect(passer(6.9, [], 0)).toEqual([])
  expect(passer(6.9)).toEqual([['Pré vert blonde 75 cl', 'Colline blonde 75 cl', 0]])
  expect(passer(7.4, ['BBO901'])).toEqual([])
})

test('Références en stock par famille : tout l’export compte, le total est celui du magasin', () => {
  const ligne = (code: string, nom: string, cat: string, sc: string, stk = 3) => ({ code, nom, stk, val: 1, pr: 1, cat, sc })
  const rows = [ligne('ASE900001', 'Sauce essai 100 g', 'ALIMENTAIRE', 'AUTRES'), ligne('D9001', 'Sauce maison', 'ALIMENTAIRE', 'AUTRES'), ligne('ACC900001', 'Verre essai', 'ACCESSOIRE', 'VERRERIE'), ligne('BFU900001', 'Fut essai 20L', 'FUT', 'PRESSION BIERE'), ligne('ZSO900001', 'Cola essai', 'SOFT', 'SODA', 0)]
  const y = { ...exports, stock: [...exports.stock, { nom: 'x', fam: 'x', sig: 'x', n: rows.length, rows }] }, l = referencesParFamille(y, referentielFictif().classement)
  const n = (f: string, sous?: string) => { const x = l.find((k) => k.nom === f); return sous ? x?.sous.find((k) => k.nom === sous)?.refs : x?.refs }
  expect([n('Épicerie et snacking', 'Sauces et condiments'), n('Accessoires', 'Verrerie'), n('Fûts'), n('Sans alcool et softs', 'Colas')]).toEqual([2, 1, 1, undefined])
  expect(l.reduce((t, f) => t + f.refs, 0)).toBe(referencesEnStock(y))
})

test('Quantités de la commande : cartons entiers, et la saisie l’emporte', () => {
  const { A, etat } = passe(), B = E.besoin(A, etat.n), L = lignesCommande(B, {}), l = L.find((y) => y.x && y.g === 'sol' && y.q > 0)!
  expect(L.filter((y) => y.x && y.g === 'sol').every((y) => y.q % y.pas === 0)).toBe(true)
  expect(lignesCommande(B, { [l.k]: 5 }).find((y) => y.k === l.k)!.q).toBe(5)
})

test('Recalculer les mêmes données donne le même résultat ; la liste à déstocker tient le mois', () => {
  const a = passe(), b = passe(a.etat, new Date(2026, 10, 10))
  expect(b.etat.dest!.l.map((y) => y.k)).toEqual(a.etat.dest!.l.map((y) => y.k))
  expect(E.treso(passe().A)).toEqual(E.treso(a.A))
})

test('Liste Excel du cœur de gamme : colonnes dans tous les ordres, lignes incomplètes écartées', () => {
  const r = lireListeCoeur([['Cœur de gamme 2027'], ['Produit', 'Code', 'Prix conseillé', 'Unité de besoin'], ['Lager Essai 50 cl', 'BBO777', '2,40 €', 'Blondes légères 50 cl'], ['Sans prix', 'BBO778', '', 'Blondes légères 50 cl'], ['Double', 'BBO777', 3, 'Blondes légères 50 cl']], coeurFictif(), '27/10/2026')
  expect(r.coeur.l).toEqual([['BBO777', 'Lager Essai 50 cl', 'Blondes légères 50 cl', 2.4, '']])
  expect(r.ecartes).toBe(2)
  expect(() => lireListeCoeur([['Nom', 'Prix']], null, '')).toThrow('colonnes')
  expect(lireReferentiel(JSON.stringify(referentielFictif())).map((l) => l.cle)).toEqual(['classement', 'coeur', 'exemple'])
  expect(() => lireReferentiel('{}')).toThrow('format')
})

test('Réglages du réseau : ils passent devant ceux gardés par le magasin, qui ne choisit que son volume en rayon', () => {
  const reglages = { franco: 4000, rayons: { ...etatNeuf().rayons, sol: { ...etatNeuf().rayons.sol, t: [60, 30] as [number, number] } }, vol: 'perso' }
  const c = calculer({ ...depart(), franco: 1234 }, exports, { ...referentielFictif(), reglages }, jour).etat
  expect([c.franco, c.delai, c.rayons.sol.t[0]]).toEqual([4000, 7, 60])
  expect(calculer({ ...depart(), volMagasin: 'normal' }, exports, { ...referentielFictif(), reglages }, jour).etat.rayons.sol.t).toEqual(E.VOL.normal.sol)
})

test('Bilan : chaque produit dans une seule recommandation, et les univers font le total du magasin', () => {
  const { A } = passe(), tout = bilan(A, null), univers = Object.keys(E.UNIV).map((u) => bilan(A, u))
  const cles = [...tout.remplacer.map((b) => b.p.key), ...tout.sortir.map((p) => p.key), ...tout.decider.map((b) => b.p.key)]
  expect(new Set(cles).size).toBe(cles.length)
  // Tout ce que le plan fait sortir est montré, et un remplaçant n'est pas redemandé dans « À faire entrer »
  const arretes = Object.keys(E.UNIV).filter((u) => u !== 'Épicerie').flatMap((u) => reequilibre(A, depart(), u).arreter.flatMap((c) => c.arreter.map((p) => p.key)))
  expect(A.plan.X.map((p) => p.key).filter((k) => !cles.includes(k) && !arretes.includes(k))).toEqual([])
  expect(tout.entrer.filter((x) => tout.remplacer.some((b) => b.e.code === x.c.code))).toEqual([])
  for (const k of ['entrer', 'remplacer', 'sortir', 'decider'] as const) expect(univers.reduce((t, b) => t + b[k].length, 0), k).toBe(tout[k].length)
  expect(univers.reduce((t, b) => t + b.refs, 0)).toBe(tout.refs)
  expect(univers.reduce((t, b) => t + b.coeurTotal, 0)).toBe(tout.coeurTotal)
})

test('Fichiers par catégorie : ils s’ajoutent, et un export plus récent ne remplace que sa catégorie', () => {
  const stock = exports.stock[0].rows, ventes = exports.cave[0].rows, e = etatNeuf(), y = exportsVides()
  const S = (p: string, stk?: number) => ({ type: 'stock' as const, rows: stock.filter((l) => l.code.startsWith(p)).map((l) => (stk === undefined ? l : { ...l, stk })) })
  const V = (p: string) => ({ type: 'ventes' as const, rows: ventes.filter((l) => l.code.startsWith(p)) })
  const total = () => y.stock.reduce((t, f) => t + f.rows.length, 0)
  for (const p of ['B', 'V', 'S', 'Z']) { ranger(e, y, 'stock', p, S(p)); ranger(e, y, 'cave', p, V(p)) }
  expect(y.stock.map((f) => f.fam)).toEqual(['Bières', 'Vins', 'Spiritueux', 'Softs'])
  expect([total(), y.cave.length]).toEqual([stock.length, 4])
  expect(categoriesManquantes(y)).toEqual({ stock: [], ventes: [] })
  // Vins plus récents : les autres catégories restent
  ranger(e, y, 'stock', 'vins', S('V', 3))
  expect([total(), y.stock.length]).toEqual([stock.length, 4])
  expect(y.stock.at(-1)!.rows.every((l) => l.stk === 3)).toBe(true)
  // Un fichier complet remplace tout, puis une catégorie seule ne change que ses lignes
  ranger(e, y, 'stock', 'tout', S(''))
  expect([total(), y.stock.length]).toEqual([stock.length, 1])
  ranger(e, y, 'stock', 'vins', S('V', 5))
  expect([total(), y.stock.length]).toEqual([stock.length, 2])
  ranger(e, y, 'cave', 'tout', V(''))
  expect(y.cave).toHaveLength(1)
  // Une catégorie oubliée est signalée, dans les deux sens
  const sans = (l: typeof y.stock) => l.map((f) => ({ ...f, rows: f.rows.filter((r) => !r.code.startsWith('V')) }))
  expect(categoriesManquantes({ ...y, stock: sans(y.stock) }).stock).toEqual(['Vins'])
  expect(categoriesManquantes({ ...y, cave: y.cave.map((f) => ({ ...f, rows: f.rows.filter((r) => !r.code.startsWith('V')) })), bar: [] }).ventes).toEqual(['Vins'])
})

test('Stock du bar : son format est lu, et il s’additionne à la cave dans les deux ordres', () => {
  const bar = E.lire(lignesBar()), cave = { type: 'stock' as const, rows: exports.stock[0].rows }
  if (bar.type !== 'stock') throw new Error('stock du bar non reconnu')
  const [negatif, normal] = bar.rows, fut = bar.rows.at(-1)!
  // Une quantité négative (sorties de cave non saisies) compte pour zéro ; un fût se compte d'après ses litres
  expect([bar.lieu, bar.neg, negatif.stk, negatif.val, normal.stk]).toEqual(['bar', 1, 0, 0, 2])
  expect([fut.stk, fut.val, fut.pr, fut.cat]).toEqual([1.5, 90, 60, 'FUT'])

  const depot = (...l: (typeof cave | typeof bar)[]) => { const y = exportsVides(); for (const lu of l) ranger(etatNeuf(), y, 'stock', 'f', lu); return { ...exports, stock: y.stock } }
  const seule = calculer(depart(), exports, referentielFictif(), jour).A!, total = seule.P.reduce((t, p) => t + p.stk, 0)
  const ajout = bar.rows.slice(0, -1).reduce((t, l) => t + l.stk, 0)
  for (const y of [depot(cave, bar), depot(bar, cave), depot(cave, bar, bar, cave)]) {
    expect(y.stock.map((s) => s.rows.length).sort((a, b) => a - b)).toEqual([bar.rows.length, cave.rows.length].sort((a, b) => a - b))
    const { A } = calculer(depart(), y, referentielFictif(), jour)
    expect(A!.P.reduce((t, p) => t + p.stk, 0)).toBe(total + ajout)
    const avant = seule.P.find((p) => p.key === normal.code)!, apres = A!.P.find((p) => p.key === normal.code)!
    expect([apres.stk, apres.r, apres.univ, apres.cout]).toEqual([avant.stk + 2, avant.r, avant.univ, avant.cout])
  }
  // Un produit à la cave et au bar est une seule référence ; le bar seul ne fait pas un stock
  const deux = depot(cave, bar), codes = new Set([...cave.rows, ...bar.rows].filter((l) => l.stk > 0).map((l) => l.code))
  expect(referencesEnStock(deux)).toBe(codes.size)
  expect(manque(depart(), depot(bar))).toBe('le stock de la cave')
  // Le bar déposé avant ce format n'avait que des zéros : le nouveau dépôt le retire
  const y = exportsVides()
  ranger(etatNeuf(), y, 'stock', 'ancien', { type: 'stock', rows: bar.rows.map((l) => ({ ...l, stk: 0, val: 0 })) })
  ranger(etatNeuf(), y, 'stock', 'cave', cave)
  ranger(etatNeuf(), y, 'stock', 'bar', bar)
  expect(y.stock.map((s) => s.lieu)).toEqual([undefined, 'bar'])
})

test('Stock négatif : compté à zéro, à la lecture comme dans un fichier déjà déposé', () => {
  const lu = E.lire([['Code', 'Libellé', 'Stock', 'Valeur', 'PR DI', 'Catégorie', 'Sous catégorie'], ['BBO999001', 'BIERE ESSAI 33CL', -4, -8, 2, 'BIERE', 'SOL'], ['BBO999002', 'AUTRE ESSAI 33CL', 6, 12, 2, 'BIERE', 'SOL']])
  if (lu.type !== 'stock') throw new Error('stock non reconnu')
  expect([lu.neg, ...lu.rows.map((l) => [l.stk, l.val])]).toEqual([1, [0, 0], [6, 12]])
  const total = (rows: typeof lu.rows) => calculer(depart(), { ...exports, stock: [...exports.stock, { nom: 'x', fam: 'x', sig: 'x', n: 1, rows }] }, referentielFictif(), jour).A!.P.reduce((t, p) => t + p.stk, 0)
  const un = { ...lu.rows[0], code: exports.stock[0].rows[0].code }
  expect(total([{ ...un, stk: -4, val: -8 }])).toBe(total([un]))
})

test('Place du magasin : libre, rien ne sort ; dépassée, les invendus sortent et jamais ce qui se vend bien', () => {
  const avec = (n?: number) => calculer({ ...depart(), ...(n ? { places: { Spiritueux: n } } : {}) }, exports, referentielFictif(), jour).A!
  const spi = (A: ReturnType<typeof avec>) => ({ z: A.place.find((x) => x.z === 'Spiritueux')!, sort: A.plan.X.filter((p) => p.univ === 'Spiritueux') })
  const base = spi(avec())
  expect(base.z.cap).toBe(base.z.n)
  expect(spi(avec(base.z.n + 50)).sort.filter((p) => p.laisse || p.note?.[1] === 'Trop de références')).toEqual([])
  const petit = avec(1), P = petit.P, serre = spi(petit)
  expect(serre.sort.length).toBeGreaterThan(base.sort.length)
  expect(serre.sort.some((p) => p.note?.[1] === 'Trop de références')).toBe(true)
  // Ni une des meilleures ventes, ni la première de son unité de besoin
  expect(serre.sort.filter((p) => p.cl === 'A' || p.cl === 'B' || (p.cg > 0 && P.every((x) => x === p || x.ub !== p.ub || x.stk <= 0 || x.cg < p.cg)))).toEqual([])
})

test('Repère de 1 500 : boissons seulement, sans épicerie, accessoires ni fûts', () => {
  const f = (nom: string, refs: number) => ({ nom, refs }) as Parameters<typeof boissons>[0][number]
  expect(boissons([f('Bière', 10), f('Vin', 20), f('Spiritueux', 30), f('Sans alcool et softs', 9), f('Épicerie', 100), f('Accessoires', 100), f('Fûts', 100)])).toBe(69)
})

test('Sans alcool et softs, un seul univers : TVA à 5,5 % pour les deux', () => {
  const P = passe().A.P.filter((p) => p.univ === 'Sans alcool et softs' && p.qc > 0)
  expect(P.some((p) => p.r === 'soft')).toBe(true)
  for (const p of P) expect(p.pvc).toBeCloseTo((p.cac / p.qc) * 1.055, 5)
})

test('Meubles : leur nombre donne les références possibles, les bières sans alcool au sol s’y ajoutent', () => {
  const e = etatNeuf()
  poserMeubles(e, 'Spiritueux', { n: 7, par: 9 })
  poserMeubles(e, 'Vin', { n: 12, par: 3 })
  poserMeubles(e, 'Sans alcool et softs', { n: 3, par: 5 }, 4)
  expect(e.places).toEqual({ Spiritueux: 252, Vin: 180, 'Sans alcool et softs': 79 })
  poserMeubles(e, 'Vin', { n: 0, par: 3 })
  poserMeubles(e, 'Sans alcool et softs', { n: 0, par: 5 })
  expect([e.places, e.meubles, e.solSa]).toEqual([{ Spiritueux: 252 }, { Spiritueux: { n: 7, par: 9 } }, 0])
})

test('Rééquilibrer : les vins chers qui dorment laissent leur place au niveau de prix qui se vend, jamais à perte', () => {
  const chers = Array.from({ length: 8 }, (_, i) => ({ code: `VBO3${String(i).padStart(3, '0')}`, nom: `Cuvée essai ${PRENOM[i]} 75 cl`, stk: 2, val: 28, pr: 14, cat: 'VIN', sc: 'ROUGE' }))
  const vendu = { code: chers[0].code, nom: chers[0].nom, q: 1, v: 0, ca: 22, mb: 7 }
  const plein = { ...exports, stock: [...exports.stock, ...f('s2', chers)], cave: [...exports.cave, ...f('c2', [vendu])] } as unknown as Exports
  const { A, etat } = calculer(depart(), plein, referentielFictif(), jour), r = reequilibre(A!, etat, 'Vin')
  expect(r.arreter.length).toBeGreaterThan(0)
  expect(r.arreter.every((c) => c.tranche === 'Haut de gamme')).toBe(true) // 20 à 35 €
  const arretes = r.arreter.flatMap((c) => c.arreter)
  expect(arretes.some((p) => p.cdg || p.fort)).toBe(false)
  expect(r.renforcer.every((c) => !c.arreter.length && c.ajouter + c.doubler.length <= Math.max(2, c.avant))).toBe(true)
  // Meubles pleins : autant de places données, en référence de plus ou en double, que de références arrêtées
  expect(r.renforcer.reduce((t, c) => t + c.ajouter + c.doubler.length, 0)).toBe(arretes.length)
  expect(r.margeGagnee).toBeGreaterThan(0)
  expect(r.gagne).toBeGreaterThan(0)
  // Une signature du magasin ne s'arrête jamais
  const garde = { ...etat, destNon: { ...etat.destNon, [arretes[0].key]: { m: 'Ta signature', d: 0 } } }
  expect(reequilibre(A!, garde, 'Vin').arreter.flatMap((c) => c.arreter).map((p) => p.key)).not.toContain(arretes[0].key)
})

test('Aucune règle ne contredit les autres : un produit, un seul conseil, le même dans la gamme, le suivi et la commande', () => {
  const vin = (code: string, nom: string, pr: number, stk = 3) => ({ code, nom, stk, val: pr * stk, pr, cat: 'VIN', sc: 'ROUGE' }), vente = (p: { code: string; nom: string }, q: number) => ({ code: p.code, nom: p.nom, q, v: 0, ca: q * 7, mb: q * 2 })
  const chers = PRENOM.map((n, i) => vin(`VBO300${i}`, `Cuvée essai ${n} 75 cl`, 14)), rouges = PRENOM.slice(0, 5).map((n, i) => vin(`VLR100${i}`, `Languedoc essai ${n} 75 cl`, 4, i ? 3 : 1))
  const ref = { ...referentielFictif(), classement: { ...referentielFictif().classement, ...Object.fromEntries([...chers.map((p) => [p.code, 'Rouge Bordeaux']), ...rouges.map((p) => [p.code, 'Rouge Languedoc-Roussillon'])]) } }
  const x = { ...exports, stock: [...exports.stock, ...f('s7', [...chers, ...rouges])], cave: [...exports.cave, ...f('c7', [900, 300, 3, 2].map((q, i) => vente(rouges[i], q)))] } as unknown as Exports
  const { A, etat } = calculer(depart(), x, ref, jour), U = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs'], C = U.flatMap((u) => cartesDe(A!, etat, u))
  const partent = [...C.flatMap((c) => c.arreter), ...C.flatMap((c) => c.remplacer.map((y) => y.p))], cles = partent.map((p) => p.key), doubles = C.flatMap((c) => c.doubler)
  expect(partent.length).toBeGreaterThan(0)
  expect(new Set(cles).size).toBe(cles.length)
  expect(C.flatMap((c) => c.arreter).some((p) => p.cdg || p.fort)).toBe(false)
  // Une unité de besoin grossit ou se réduit, jamais les deux
  expect(C.filter((c) => c.arreter.length + c.ecarter.length && c.ajouter + c.doubler.length)).toEqual([])
  const commande = E.besoin(A!, 21).l.filter((l) => !l.p.neuf && !l.p.entre).map((l) => l.p.key), rupture = ruptures(A!, etat, U).map((r) => r.p)
  for (const k of cles) { expect(doubles.map((p) => p.key), k).not.toContain(k); expect(commande, k).not.toContain(k); expect(rupture.map((p) => p.key), k).not.toContain(k) }
  // Ce qui s'arrête compte partout, et n'est jamais « à garder »
  for (const p of C.flatMap((c) => c.arreter)) { expect(p.note?.[0], p.key).toBe('arreter'); expect(A!.plan.X, p.key).toContain(p) }
  expect(A!.P.filter((p) => p.lent && (p.cdg || p.cl === 'A' || p.cl === 'B'))).toEqual([])
  expect(rupture.map((p) => p.code)).toContain('VLR1000')
  expect(commande).toContain(rupture.find((p) => p.code === 'VLR1000')!.key)
})

test('Cœur de gamme visé : ce qui tient dans la place, et davantage quand le magasin a de la place libre', () => {
  const { A, etat } = passe(), codes = new Set(A.plan.aj.map((x) => x.c.code)), idees = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs'].flatMap((u) => cartesDe(A, etat, u).flatMap((c) => c.idees))
  expect(A.plan.aj.every((x) => A.plan.absents!.includes(x))).toBe(true)
  // Tout ce que « Ma gamme » conseille est dans l'objectif, et la commande ne fait entrer que lui
  for (const x of idees) expect(codes, x.c.nom).toContain(x.c.code)
  for (const p of (A as unknown as { entre: { code: string; cdg: { code: string } }[] }).entre) expect(codes, p.code).toContain(p.cdg.code)
  const zone = A.place.find((z) => z.z === 'Spiritueux')!, grand = passe({ ...depart(), places: { Spiritueux: zone.n + 200 } }).A
  const spi = (a: typeof A, k: 'aj' | 'absents') => a.plan[k]!.filter((x) => x.univ === 'Spiritueux').length
  expect(spi(grand, 'aj')).toBe(spi(grand, 'absents'))
  expect(spi(A, 'aj')).toBeLessThanOrEqual(spi(grand, 'aj'))
})

test('Mon récap : la liste dit la même chose que « Ma gamme » et le plan, et les gains tombent juste', () => {
  const { A, etat } = passe(), U = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs'].filter((u) => A.un[u]), R = recap(A, etat, U), L = R.flatMap((x) => x.lignes)
  const C = U.flatMap((u) => cartesDe(A, etat, u)), n = (g: string) => L.filter((x) => x.geste === g).length
  expect(n('arreter')).toBe(C.reduce((t, c) => t + c.arreter.length, 0))
  expect(n('remplacer')).toBe(C.reduce((t, c) => t + c.remplacer.length, 0))
  // Tout le cœur de gamme visé est écrit, une seule fois au plus par produit
  for (const x of A.plan.aj.filter((x) => U.includes(x.univ))) expect(L.some((l) => l.nom === nomRef(x.c) || l.vers === nomRef(x.c)), x.c.nom).toBe(true)
  expect(new Set(L.map((x) => x.cle.split('|').slice(1).join('|'))).size).toBe(L.length)
  for (const x of R) {
    expect(x.sort + x.trop - x.rachat).toBeCloseTo(x.tresorerie, 6)
    const reviennent = new Set(reequilibre(A, etat, x.un).retours.map((p) => p.cdg?.code)) // un épuisé qui se vend fait déjà partie de la gamme
    expect(x.coeurApres - x.coeur).toBe(A.plan.aj.filter((a) => a.univ === x.un && !reviennent.has(a.c.code)).length)
  }
  // Chaque ligne dit pourquoi, et rien de « Ma gamme » ne manque à la liste
  for (const y of L) expect(y.pourquoi, y.cle).not.toBe('')
  expect(n('ecarter')).toBe(C.reduce((t, c) => t + c.ecarter.length, 0))
  const [gains, liste] = feuillesRecap(R)
  expect(gains.lignes).toHaveLength(R.length + 2)
  expect(liste.lignes).toHaveLength(L.length + 1)
})

test('Stock maximum : le minimum en rayon et un carton entamé ne sont jamais du surplus', () => {
  const { A, etat } = passe(), lot = (p: { r: string }) => (etat.rayons as unknown as Record<string, { lot: number }>)[p.r].lot
  const trop = A.P.filter((p) => p.exces > 0)
  expect(trop.length).toBeGreaterThan(0)
  for (const p of trop) expect(p.stk, p.nom).toBeGreaterThan(p.tampon + lot(p) - 1)
  // Un magasin réglé au stock maximum d'un mois garde ses minimums
  const court = calculer(depart(), exports, { ...referentielFictif(), reglages: { stock: { biere: 1, craft: 1, vin: 1, spi: 1, sa: 1, epi: 1 } } }, jour).A!
  for (const p of court.P.filter((p) => p.stk > 0 && p.stk <= p.tampon)) expect(p.exces, p.nom).toBe(0)
  expect(E.besoin(court, 21).l.some((l) => l.q > 0)).toBe(true)
})

test('Références visées : la place saisie, rayon par rayon, dans la gamme, le récap et la commande', () => {
  const libre = passe(), U = ['Vin', 'Spiritueux'], n = (z: string) => libre.A.place.find((x) => x.z === z)!.n
  for (const delta of [-6, 1, 8, 40]) {
    const places = { Vin: n('Vin') + delta, Spiritueux: n('Spiritueux') + delta }, { A, etat } = passe({ ...depart(), places })
    for (const u of U) {
      const r = reequilibre(A, etat, u), x = r.rayons[0], places2 = x.apres - x.refsApres
      expect(x.fixe).toBe(true)
      // Trop peu de place : il ne reste de trop que du cœur de gamme, les meilleures ventes et ce qui ne se juge pas
      // Un épuisé parmi les meilleures ventes garde sa place, même si le rayon déborde (31/12/2026)
      if (delta > 0 && x.places <= x.cap) expect(x.apres, `${u} ${delta}`).toBe(places[u as 'Vin'])
      else if (delta > 0) { expect(x.apres, `${u} ${delta}`).toBeGreaterThanOrEqual(x.cap); expect(x.apres - x.cap).toBeLessThanOrEqual(r.retours.length); expect(r.retours.every((p) => p.cl === 'A' || p.cl === 'B' || !!p.cdg)).toBe(true) }
      else { expect(x.apres).toBeLessThanOrEqual(x.places + r.retours.length); expect(r.retours.every((p) => p.cl === 'A' || p.cl === 'B')).toBe(true); expect(x.apres).toBeGreaterThanOrEqual(x.cap) }
      expect(recap(A, etat, [u])[0].refsApres).toBe(x.apres - places2)
      // Un épuisé qui n'a plus de place n'est pas recommandé
      const commande = E.besoin(A, 21).l.map((l) => l.p.key)
      for (const p of r.ecartes) expect(commande).not.toContain(p.key)
    }
  }
  // Sans place saisie, à peu près le nombre d'aujourd'hui
  for (const u of U) for (const r of reequilibre(libre.A, libre.etat, u).rayons) expect(Math.abs(r.refsApres - r.refs)).toBeLessThanOrEqual(Math.max(5, r.refs * 0.1))
})

test('Un mois de ventes ou un produit récent : des propositions prudentes, et les ventes comptées depuis l’arrivée', () => {
  const court = calculer({ ...depart(), deb: iso(+deIso(depart().fin) - 29 * 864e5) }, exports, referentielFictif(), jour), U = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs']
  expect(court.A!.jours).toBe(30)
  // On propose quand même (Joseph, 31/12/2026, 9 h 32), mais seul ce qui n'a rien vendu sort, et rien n'est sûr
  const G = U.map((u) => gestesDe(court.A!, court.etat, u)), partent = G.flatMap((g) => [...g.arreter, ...g.remplacer.map((r) => r.p)])
  expect(partent.length).toBeGreaterThan(0)
  expect(partent.filter((p) => p.q > 0 || p.cdg || court.A!.sur(p)).map((p) => p.nom)).toEqual([])
  // Une semaine de ventes ne dit rien
  const semaine = calculer({ ...depart(), deb: iso(+deIso(depart().fin) - 6 * 864e5) }, exports, referentielFictif(), jour)
  for (const u of U) { const g = gestesDe(semaine.A!, semaine.etat, u); expect([...g.arreter, ...g.remplacer], u).toEqual([]) }
  // Un spiritueux demande 9 mois, une bière 3
  expect([E.aJuger('spi', etatNeuf()), E.aJuger('vin', etatNeuf()), E.aJuger('craft', etatNeuf()), E.aJuger('biere', etatNeuf())]).toEqual([270, 180, 90, 90])
  // Deux dépôts du stock à un mois d'écart : ce qui apparaît vient d'arriver
  const e = etatNeuf(), x = exportsVides(), l = (code: string) => ({ code, nom: code, stk: 6, val: 60, pr: 10, cat: 'VIN', sc: 'ROUGE' }), vieux = Array.from({ length: 10 }, (_, i) => l(`VBO90${i}`))
  ranger(e, x, 'stock', 's1', { type: 'stock', rows: vieux } as never, '2026-09-20')
  expect(e.arrives).toEqual({})
  ranger(e, x, 'stock', 's2', { type: 'stock', rows: [...vieux, l('VBO999')] } as never, '2026-10-20')
  expect(Object.keys(e.arrives)).toEqual(['VBO999'])
  // Dans un nouvel état daté, le premier dépôt se compare au stock de l'état d'avant (31/12/2026)
  const n = etatSuivant({ ...e, arrives: {}, fin: '2026-10-20', places: { Vin: 40 } }), y = exportsVides()
  expect([n.fin, n.places.Vin]).toEqual(['', 40])
  ranger(n, y, 'stock', 's3', { type: 'stock', rows: [...vieux, l('VBO999'), l('VBO998')] } as never, '2026-10-25', x)
  expect(Object.keys(n.arrives)).toEqual(['VBO998'])
  expect(y.stock).toHaveLength(1)
  // Un état d'avant tous les autres ne reprend que le magasin : place, région, classement
  expect(etatAnterieur({ ...e, region: 'Bretagne', places: { Vin: 40 }, stop: { a: 1 } })).toMatchObject({ region: 'Bretagne', places: { Vin: 40 }, stop: {}, arrives: {}, fin: '' })
  // Le même produit, connu comme récent : plus de ventes par jour, et jamais arrêté
  const { A } = passe(), p = A.P.find((y) => y.univ === 'Vin' && y.q > 20 && y.stk > 0)!, fin = +deIso(depart().fin)
  const apres = calculer({ ...depart(), arrives: Object.fromEntries(p.codes.map((c) => [c, [fin - 30 * 864e5, fin - 20 * 864e5] as [number, number]])) }, exports, referentielFictif(), jour).A!, q = apres.P.find((y) => y.key === p.key)!
  expect(q.jours).toBe(31)
  expect(q.p30).toBeGreaterThan(p.p30)
  expect(apres.juge(q)).toBe(false)
  expect(apres.plan.X.map((y) => y.key)).not.toContain(p.key)
})

test('Durée de vie : la craft 6 mois, les bières allemandes en 50 cl 1 an, rien pour le reste', () => {
  const R = passe().A.R, mois = (p: object) => Math.round(E.vieJ(p as never, R) / 30.4)
  expect(mois({ univ: 'Bière', r: 'crem', ub: 'Craft et crémaillère 33-50 cl' })).toBe(6)
  expect(mois({ univ: 'Bière', r: 'sol', ub: 'Blanches 50 cl' })).toBe(12)
  for (const p of [{ univ: 'Bière', r: 'sol', ub: 'Blondes de caractère 25-33 cl' }, { univ: 'Vin', r: 'vin', ub: 'Rosés' }, { univ: 'Sans alcool', r: 'sa', ub: 'Bières sans alcool' }]) expect(E.vieJ(p as never, R)).toBe(9999)
})

test('Avant l’analyse : ruptures des bonnes ventes, et bouteilles seules jamais vendues à pointer', () => {
  const vin = (code: string, nom: string, stk: number) => ({ code, nom, stk, val: 6 * stk, pr: 6, cat: 'VIN', sc: 'ROUGE' }), seul = vin('VBX3000', 'Bordeaux essai Alba 75 cl', 1), trois = vin('VBX3001', 'Bordeaux essai Boréal 75 cl', 3), vendu = vin('VBX3002', 'Bordeaux essai Cobalt 75 cl', 1)
  const classement = { ...referentielFictif().classement, VBX3000: 'Rouge Bordeaux', VBX3001: 'Rouge Bordeaux', VBX3002: 'Rouge Bordeaux' }, ref = { ...referentielFictif(), classement }
  const avec = (stk: number): Exports => ({ ...exports, stock: [...exports.stock, ...f('s6', [{ ...seul, stk, val: 6 * stk }, trois, vendu])], cave: [...exports.cave, ...f('c6', [{ code: vendu.code, nom: vendu.nom, q: 200, v: 0, ca: 2000, mb: 700 }])] }) as unknown as Exports
  const passer = (e: ReturnType<typeof depart>, x = avec(1)) => { const c = calculer(e, x, ref, jour); return { A: c.A!, etat: c.etat, x } }, liste = (c: ReturnType<typeof passer>) => aVerifier(c.A, c.etat, c.x, ['Vin']).map((p) => p.code)
  const c = passer(depart())
  expect(liste(c)).toContain('VBX3000')
  expect(liste(c)).not.toContain('VBX3001') // trois bouteilles
  expect(liste(c)).not.toContain('VBX3002') // il se vend
  // Une bouteille pour vingt ventes par mois : rupture, sauf si le magasin ne la reprend pas
  const r = ruptures(c.A, c.etat, ['Vin']).find((x) => x.p.code === 'VBX3002')!
  expect(r.ca).toBeCloseTo((r.p.p30 - 1) * 10, 5)
  expect(ruptures(c.A, { ...c.etat, stop: { [r.p.key]: 1 } }, ['Vin']).map((x) => x.p.code)).not.toContain('VBX3002')
  expect(ruptures(c.A, c.etat, ['Bière']).every((x) => x.p.univ === 'Bière')).toBe(true)
  // Présent : il quitte la liste et reste en stock. Absent : il ne compte plus. Un nouveau stock plus grand annule le pointage
  const p = c.A.P.find((x) => x.code === 'VBX3000')!, la = structuredClone(c.etat), pasLa = structuredClone(c.etat)
  pointer(la, p, true); pointer(pasLa, p, false)
  expect([liste(passer(la)).includes(p.code), passer(la).A.P.find((x) => x.code === p.code)!.stk]).toEqual([false, 1])
  expect([liste(passer(pasLa)).includes(p.code), passer(pasLa).A.P.find((x) => x.code === p.code)?.stk ?? 0]).toEqual([false, 0])
  expect(passer(pasLa, avec(2)).A.P.find((x) => x.code === p.code)!.stk).toBe(2)
  expect(liste(passer(pasLa, avec(2)))).toContain(p.code)
  expect(stockReel(avec(1), c.etat)).toEqual(avec(1))
})

test('Stock visé : une durée par famille au-delà du minimum ; le minimum d’une référence lente dure un an au plus', () => {
  const vin = (code: string, nom: string) => ({ code, nom, stk: 3, val: 12, pr: 4, cat: 'VIN', sc: 'ROUGE' }), l = [vin('VLR2000', 'Languedoc essai Alba 75 cl'), vin('VLR2001', 'Languedoc essai Boréal 75 cl')]
  const ventes = [900, 1].map((q, i) => ({ code: l[i].code, nom: l[i].nom, q, v: 0, ca: q * 9, mb: q * 3 })), ref = referentielFictif()
  const { A } = calculer(depart(), { ...exports, stock: [...exports.stock, ...f('s5', l)], cave: [...exports.cave, ...f('c5', ventes)] } as unknown as Exports, { ...ref, classement: { ...ref.classement, VLR2000: 'Rouge Languedoc-Roussillon', VLR2001: 'Rouge Languedoc-Roussillon' } }, jour)
  for (const p of A!.P as unknown as { key: string; r: string; tampon: number; actif: boolean; q: number; prev: (a: number, n: number) => number }[]) if (p.actif && p.q > 0 && p.tampon > 1) {
    expect(p.tampon, p.key).toBeLessThanOrEqual(Math.max(1, Math.ceil(p.prev(A!.auj, 365))))
    if (p.r === 'vin' && p.tampon > 2) expect(p.tampon, p.key).toBeLessThanOrEqual(p.prev(A!.auj, 90))
  }
  // La durée se règle par famille : un rouge à 12 mois n'est plus en surstock là où il l'était à 1
  const garde = (mois: number) => calculer(depart(), exports, { ...referentielFictif(), reglages: { stock: { vin: mois } } }, jour).A!.P.filter((p) => p.univ === 'Vin').reduce((t, p) => t + p.exces, 0)
  expect(garde(1)).toBeGreaterThan(garde(12))
  // Un spiritueux vendu au moins 2 fois par an ne rend pas sa place
  expect(reequilibre(A!, depart(), 'Spiritueux').arreter.flatMap((c) => c.arreter).every((p) => (p.q * 365) / A!.jours < 2)).toBe(true)
  // Un vin qui vend une bouteille en dix mois : 2 en rayon au plus
  expect(A!.P.find((p) => p.code === 'VLR2001')!.tampon).toBeLessThanOrEqual(2)
})

test('Deux places en linéaire : quand 1 ou 2 références font les ventes, elles passent avant une référence de plus', () => {
  const vin = (code: string, nom: string, pr: number) => ({ code, nom, stk: 3, val: pr * 3, pr, cat: 'VIN', sc: 'ROUGE' }), vente = (p: { code: string; nom: string }, q: number, prix: number) => ({ code: p.code, nom: p.nom, q, v: 0, ca: q * prix, mb: q * prix * 0.3 })
  const chers = Array.from({ length: 8 }, (_, i) => vin(`VBO3${String(i).padStart(3, '0')}`, `Cuvée essai ${PRENOM[i]} 75 cl`, 14)), rouges = ['Alba', 'Boréal', 'Cobalt', 'Delta'].map((x, i) => vin(`VLR100${i}`, `Languedoc essai ${x} 75 cl`, 4))
  const ref = { ...referentielFictif(), classement: { ...referentielFictif().classement, ...Object.fromEntries([...rouges.map((p) => [p.code, 'Rouge Languedoc-Roussillon']), ...chers.map((p) => [p.code, 'Rouge Bordeaux'])]) } }
  const avec = (q: number[], empl: Record<string, number> = {}) => {
    const { A, etat } = calculer(depart(), { ...exports, stock: [...exports.stock, ...f('s4', [...chers, ...rouges])], cave: [...exports.cave, ...f('c4', [vente(chers[0], 1, 22), ...rouges.map((p, i) => vente(p, q[i], 7))])] } as unknown as Exports, ref, jour)
    return reequilibre(A!, { ...etat, empl }, 'Vin').renforcer.find((c) => c.besoin === 'Languedoc-Roussillon')
  }
  // Une seule vend vraiment : elle seule est doublée, et rien d'autre ne s'ajoute (Joseph, 31/12/2026, 12 h 41)
  const un = avec([900, 3, 2, 1])!
  expect(un.doubler.map((p) => p.code)).toEqual(['VLR1000'])
  expect(un.ajouter).toBe(0)
  // Deux font l'essentiel : les deux ; ventes réparties : aucune, seulement des références de plus
  expect(avec([450, 400, 3, 2])!.doubler.map((p) => p.code)).toEqual(['VLR1000', 'VLR1001'])
  const partage = avec([225, 225, 225, 225])!
  expect([partage.doubler.length, partage.ajouter > 0]).toEqual([0, true])
  // Déjà sur deux places : plus rien à lui demander
  expect(avec([900, 3, 2, 1], { VLR1000: 2 })?.doubler ?? []).toEqual([])
})

test('Coffrets, caissettes, valisettes et bourriches hors gamme : repérés par leur nom, comptés à part ; une bouteille dans son coffret reste', () => {
  const classe = (nom: string, code = 'SRH999001') => E.classer({ code, nom, key: code }, { [code]: 'Rhum Traditionnel' }, {}).ub
  expect([classe('RHUM ESSAI COFFRET + 2 PIMENTO'), classe('RHUM ESSAI 40% + 2 VERRES'), classe('RHUM ESSAI + COFFRET 43%')]).toEqual(['Coffrets spiritueux', 'Coffrets spiritueux', 'Rhum Traditionnel'])
  const biere = (nom: string) => E.classer({ code: 'BBO999001', nom, key: 'BBO999001', cat: 'BIERE', sc: 'SOL' }, {}, {}).ub
  for (const x of ['CAISSETTE ESSAI PLEINE', 'VALISETTE ESSAI', 'BOURRICHE ESSAI', 'CAISSE OUTILS ESSAI', 'BOIS METRE 33']) expect(biere(x), x).toBe('Coffrets et compositions bière')
  expect(biere('ESSAI FRUITS DES BOIS 25CL')).not.toMatch(/^Coffrets/)
  const l = referencesParFamille({ ...exportsVides(), stock: f('s', [{ code: 'SRH999001', nom: 'COFFRET RHUM ESSAI', stk: 1, val: 9, pr: 9, cat: 'SPIRITUEUX', sc: 'RHUMS' }]) as unknown as Exports['stock'] }, {})
  expect([l[0].nom, boissons(l)]).toEqual(['Coffrets', 0])
})

test('Niveau de prix : les seuils des unités de besoin du réseau, tous prix hors vin en 75 cl et spiritueux', () => {
  expect([9.9, 10, 20].map((x) => niveauDe('Rouge Bordeaux', '', x))).toEqual([0, 1, 2])
  expect([niveauDe('Champagne', '', 30), niveauDe('Rhum Arrangés et punchs', '', 30), niveauDe('Rhum Traditionnel', '', 30)]).toEqual([0, 1, 0])
  expect([niveauDe('Vodka, tequila, mezcal', 'VODKA ESSAI', 32), niveauDe('Vodka, tequila, mezcal', 'MEZCAL ESSAI', 32)]).toEqual([1, 0])
  // Grands crus : les vins tranquilles à 35 € et plus, à part ; ni champagne, ni magnum, ni spiritueux
  expect([['Rouge Bordeaux', 34.9], ['Rouge Bordeaux', 35], ['Blanc Bourgogne', 60], ['Champagne', 60], ['Magnums de vin', 60], ['Whisky Écosse', 80]].map(([u, x]) => niveauDe(u as string, '', x as number))).toEqual([2, 4, 4, 2, 3, 2])
  expect([niveauDe('BIB', '', 25), niveauDe('Blondes légères 50 cl', '', 2)]).toEqual([3, 3])
})

test('Remplacements : même couleur ou même style, même niveau de prix ; sinon le produit reste', () => {
  const vin = (code: string, nom: string, pr: number, stk = 2) => ({ code, nom, stk, val: pr * stk, pr, cat: 'VIN', sc: 'ROUGE' })
  // Trois magnums et deux bordeaux jamais vendus ; un magnum rouge vendu, pour que l'univers ait un prix de vente
  const l = [vin('VMA001', 'Magnum essai rouge Alba 1,5 L', 12), vin('VMA002', 'Magnum essai blanc Boréal 1,5 L', 12), vin('VMA003', 'Magnum essai Cobalt 1,5 L', 12), vin('VBX001', 'Bordeaux essai Delta 75 cl', 4), vin('VBX002', 'Bordeaux essai Fjord 75 cl', 30)]
  const temoin = vin('VMA009', 'Magnum essai rouge Havre 1,5 L', 12, 6), ventes = [{ code: temoin.code, nom: temoin.nom, q: 60, v: 0, ca: 1000, mb: 280 }]
  const ub = (c: string) => (c.startsWith('VMA') ? 'Magnums de vin' : 'Rouge Bordeaux')
  const coeur = { maj: '', l: [['VCG1', 'Magnum choix rosé 1,5 L', 'Magnums de vin', 22, 'rose'], ['VCG2', 'Magnum choix rouge 1,5 L', 'Magnums de vin', 24, 'rouge'], ['VCG3', 'Magnum choix rosé bis 1,5 L', 'Magnums de vin', 24, 'rose'], ['VCG4', 'Bordeaux choix 75 cl', 'Rouge Bordeaux', 9, 'rouge'], ['VCG5', 'Bordeaux choix bis 75 cl', 'Rouge Bordeaux', 9.5, 'rouge']] as [string, string, string, number, string][] }
  const { A, etat } = calculer(depart(), { stock: f('s', [...l, temoin]), cave: f('c', ventes), bar: [] } as unknown as Exports, { classement: Object.fromEntries([...l, temoin].map((p) => [p.code, ub(p.code)])), coeur }, jour)
  const g = gestesDe(A!, etat, 'Vin')
  // Le blanc n'a que des rosés, le magnum sans couleur connue n'a pas d'équivalent, le bordeaux cher n'a que de l'entrée de gamme
  expect(g.remplacer.map((x) => [x.p.nom, x.par]).sort()).toEqual([['Bordeaux essai Delta 75 cl', 'Bordeaux choix 75 cl'], ['Magnum essai rouge Alba 1,5 L', 'Magnum choix rouge 1,5 L']])
})

test('Saison : une période d’hiver ne condamne pas le rosé, ni ne gonfle le whisky', () => {
  const rose = { code: 'VBO4001', nom: 'Rosé essai Provence 75 cl', stk: 6, val: 30, pr: 5, cat: 'VIN', sc: 'ROSE' }, dort = { ...rose, code: 'VBO4002', nom: 'Rosé dormeur essai 75 cl' }
  const plein = { ...exports, stock: [...exports.stock, ...f('s3', [rose, dort])], cave: [...exports.cave, ...f('c3', [{ code: rose.code, nom: rose.nom, q: 10, v: 0, ca: 80, mb: 30 }])] } as unknown as Exports
  const ref = { ...referentielFictif(), classement: { ...referentielFictif().classement, VBO4001: 'Rosé Provence et Corse', VBO4002: 'Rosé Provence et Corse' } }
  const sur = (deb: string, fin: string) => calculer({ ...depart(), deb, fin }, plein, ref, jour).A!
  const hiver = sur('2025-11-01', '2026-02-28'), an = sur('2025-10-20', '2026-10-19'), de = (A: typeof an, c: string) => A.P.find((p) => p.code === c)!
  expect(de(hiver, rose.code).cg).toBeCloseTo(160, 0) // du simple au double, pas plus
  expect(de(an, rose.code).cg).toBeCloseTo(80, 0)
  expect([hiver.juge(de(hiver, dort.code)), an.juge(de(an, dort.code))]).toEqual([false, true])
  expect(de(hiver, 'SWH1001').fs).toBeLessThan(1)
})

test('Ma gamme : chaque changement est dans une unité de besoin et une seule, famille puis région puis prix', () => {
  const { A, etat } = passe()
  for (const un of ['Vin', 'Spiritueux', 'Bière', 'Sans alcool et softs']) {
    const g = gestesDe(A, etat, un), c = cartesDe(A, etat, un)
    expect(c.flatMap((x) => x.arreter.map((p) => p.key)).sort(), un).toEqual(g.arreter.map((p) => p.key).sort())
    expect(c.flatMap((x) => x.remplacer.map((y) => y.p.key)).sort(), un).toEqual(g.remplacer.map((x) => x.p.key).sort())
    expect(c.reduce((t, x) => t + x.ajouter, 0), un).toBe(g.ajouter.reduce((t, x) => t + x.ajouter, 0))
    expect(new Set(c.map((x) => x.cle)).size, un).toBe(c.length)
    for (const x of c) for (const p of x.produits) expect(cleUb(p, A.prix(p))).toBe(x.cle)
  }
})

test('Unité de besoin : d’abord un bordeaux ou un whisky français, ensuite un prix ; dite en une phrase', () => {
  const p = (ub: string, univ = 'Vin', nom = '') => ({ ub, univ, nom, r: 'vin' })
  expect([cleUb(p('Rouge Bordeaux'), 12), cleUb(p('Rouge Bordeaux'), 60), cleUb(p('Whisky France', 'Spiritueux'), 45)]).toEqual(['Vin|Vins rouges|Bordeaux|1', 'Grands crus|Grands crus|Bordeaux, rouges|4', 'Spiritueux|Whiskies|France|1'])
  // Craft : une famille, un style par unité de besoin (référentiel des unités de besoin)
  const craft = (nom: string) => cleUb({ ub: 'Craft et crémaillère 33-50 cl', univ: 'Bière', nom, r: 'crem' }, 4)
  expect([craft('Mousse Alba IPA 33cl'), craft('Mousse Boréal Stout 33 cl'), craft('Mousse Cobalt 44cl'), craft('Mousse Delta')]).toEqual(['IPA et pale ales', 'Brunes, stouts et porters', 'Autres styles', 'Autres styles'].map((x) => `Bière en crémaillère|Craft|${x}|3`))
  expect(dire('Craft', 'IPA et pale ales')).toBe('bières craft, IPA et pale ales')
  expect([dire('Vins rouges', 'Bordeaux'), dire('Whiskies', 'Écosse'), dire('Rhums', 'Agricole'), dire('Vins blancs', 'BIB 5 L et plus'), dire('Bouteilles 75 cl', 'Blondes de caractère'), dire('Bières sans alcool', 'IPA')]).toEqual(['vins rouges de Bordeaux', 'whiskies d’Écosse', 'rhums agricoles', 'BIB 5 L de vins blancs', 'blondes de caractère en 75 cl', 'bières sans alcool IPA'])
})

test('Un même vin sous deux codes ne compte qu’une fois, rangé avec le nom qui dit la région', () => {
  const vin = (code: string, nom: string, stk: number, pr = 6) => ({ code, nom, stk, val: stk * pr, pr, cat: 'VIN', sc: 'BLANC' })
  const s = [{ ...exports.stock[0], rows: [...exports.stock[0].rows, vin('VBX1', 'Edelzwicker Blanc 2023 - Domaine Alouette', 5), vin('VBX2', 'Alsace Edelzwicker Blanc 2024 - Domaine Alouette', 7), vin('VBX3', 'Edelzwicker Blanc 2022 - Domaine Brume', 4), vin('VBX4', 'Edelzwicker Blanc 2024 Vieilles Vignes - Domaine Alouette', 3)] }] as unknown as Exports['stock']
  const l = calculer(depart(), { ...exports, stock: s }, referentielFictif(), jour).A!.P.filter((p) => /Edelzwicker/.test(p.nom))
  expect(l.map((p) => [p.ub, p.stk]).sort()).toEqual([['Blanc Alsace, Jura et Savoie', 12], ['Blanc Vin de France', 3], ['Blanc Vin de France', 4]])
})

// BBO4012 : du stock, aucune vente
test('Crémaillère : sans style lisible dans le nom, aucun remplacement ; le même style, si', () => {
  const r = referentielFictif(), renomme = (n: string, style: string) => n.replace(/^Mousse /, `Mousse ${style}`), avec = (style: string) => {
    const l = (rows: unknown[]) => (rows as { nom: string; code: string; stk?: number }[]).map((y) => ({ ...y, nom: renomme(y.nom, style), ...(y.code === 'BBO4012' && 'stk' in y ? { stk: 48 } : {}) })), y = Object.fromEntries(Object.entries(exports).map(([k, F]) => [k, (F as { rows: unknown[] }[]).map((z) => ({ ...z, rows: l(z.rows) }))])) as unknown as Exports
    const e = depart(), c = calculer(e, y, { ...r, coeur: { ...r.coeur, l: r.coeur.l.map((z) => [z[0], renomme(z[1], style), ...z.slice(2)]) } } as typeof r, jour)
    return gestesDe(c.A!, c.etat, 'Bière').remplacer.filter((z) => /^Craft/.test(z.p.ub)).length
  }
  expect(avec('')).toBe(0)
  expect(avec('IPA ')).toBeGreaterThan(0)
})

test('Un whisky rangé avec les bières par la caisse redevient un whisky ; une bière vieillie en fût reste une bière', () => {
  const ub = (nom: string) => (E as unknown as { classer: (p: object, d: object, o: object) => { ub: string } }).classer({ code: 'BCA9', key: 'BCA9', nom, cat: 'BIERE', sc: 'CREMAILLERE' }, {}, {}).ub
  expect([ub('OLD MALT CASK ALBA 12 ANS'), ub('Alba Single Malt 46%'), ub('Mousse Bourbon Barrel 11% 33cl')]).toEqual(['Whisky Écosse', 'Whisky Origine non précisée', 'Craft et crémaillère 33-50 cl'])
})

// Dix-huit références au milieu de gamme en Écosse qui se vendent bien, vingt-quatre haut de gamme qui dorment, six françaises très vendues
const whiskies = () => {
  const l = (i: number, nom: string, pr: number, q: number) => ({ code: `SWH8${String(i).padStart(3, '0')}`, nom, stk: 2, val: pr, pr: pr / 2, cat: 'SPIRITUEUX', sc: 'WHISKIES', q, ca: (q * pr) / 1.2, mb: (q * pr) / 4 })
  const L = [...Array.from({ length: 18 }, (_, i) => l(i, `Glen Essai ${i}`, 50, 14)), ...Array.from({ length: 24 }, (_, i) => l(100 + i, `Glen Dormeur ${i}`, 90, 0)), ...Array.from({ length: 6 }, (_, i) => l(200 + i, `Armorik Essai ${i}`, 50, 45))]
  const f = (rows: unknown[]) => [{ nom: 'w', fam: 'w', sig: 'w', n: rows.length, rows }]
  return { stock: f(L), cave: f(L.filter((x) => x.q).map((x) => ({ ...x, v: 0 }))), bar: [] } as unknown as Exports
}
test('Whiskies : l’origine qui a déjà trop de références n’en reçoit pas, la place va à celle qui en manque', () => {
  const x = whiskies()
  for (const place of [0, 48, 54]) {
    const c = calculer({ ...depart(), places: place ? { Spiritueux: place } : {} }, x, referentielFictif(), jour), g = cartesDe(c.A!, c.etat, 'Spiritueux').filter((k) => k.famille === 'Whiskies')
    const n = (b: string) => g.filter((k) => k.besoin === b).reduce((t, k) => t + k.ajouter + k.doubler.length, 0)
    expect(n('Écosse'), `Écosse, place ${place}`).toBe(0)
    expect(n('France'), `France, place ${place}`).toBeGreaterThanOrEqual(5)
  }
})

test('Whiskies : l’origine se lit dans le nom, et un nom inconnu ne grossit plus l’Écosse', () => {
  const noms = { 'KARUIZAWA NAVY': 'Japon', 'THE BALVENIE 30 ANS': 'Écosse', 'BOWMORE BOURBON CASK': 'Écosse', 'ARMORIK YEUN ELEZ': 'France', 'GLENDALOUGH POT STILL': 'Irlande', 'MICHTERS STRAIGHT': 'États-Unis', 'INDRI TRINI': 'Reste du monde', 'ESSAI SANS NOM': 'Origine non précisée' }
  const rows = Object.keys(noms).map((nom, i) => ({ code: `SWH7${String(i).padStart(3, '0')}`, nom, stk: 1, val: 30, pr: 30, cat: 'SPIRITUEUX', sc: 'WHISKIES' }))
  const A = calculer(depart(), { ...exports, stock: [...exports.stock, { nom: 'w', fam: 'w', sig: 'w', n: rows.length, rows }] } as unknown as Exports, referentielFictif(), jour).A!
  for (const r of rows) expect(A.P.find((p) => p.codes.includes(r.code))?.ub, r.nom).toBe(`Whisky ${noms[r.nom as keyof typeof noms]}`)
})

test('Grands crus : un meuble à part, hors de la place des meubles vin, ni arrêtés ni ajoutés faute ou excès de place', () => {
  const crus = Array.from({ length: 12 }, (_, i) => ({ code: `VBO3${String(i).padStart(3, '0')}`, nom: `Grand cru essai ${i} 75 cl`, stk: 2, val: 80, pr: 40, cat: 'VIN', sc: 'ROUGE' }))
  const x = { ...exports, stock: [...exports.stock, ...f('s9', crus)] } as unknown as Exports, vin = (A: ReturnType<typeof passe>['A']) => A.place.find((z) => z.z === 'Vin')!.n
  const sans = passe(), avant = vin(sans.A)
  for (const place of [0, avant, avant - 5]) {
    const { A, etat } = calculer({ ...depart(), places: place ? { Vin: place } : {} }, x, referentielFictif(), jour)
    // Même nombre de références en meubles, avec ou sans grands crus
    expect(vin(A!)).toBe(avant)
    const r = reequilibre(A!, etat, 'Vin'), C = cartesDe(A!, etat, 'Vin').filter((c) => c.famille === 'Grands crus')
    expect(r.rayons.map((y) => y.zone)).toEqual(['Vin'])
    expect(C.flatMap((c) => c.produits).filter((p) => p.code.startsWith('VBO3')).length).toBe(12)
    expect(C.map((c) => c.besoin)).toEqual(['Vin de France, rouges'])
    expect(C.flatMap((c) => [...c.arreter, ...c.doubler]).length + C.reduce((t, c) => t + c.ajouter, 0)).toBe(0)
  }
})

test('Bordeaux à peu près à sa part : le haut de gamme qui dort laisse sa place au milieu de gamme qui se vend', () => {
  const vin = (code: string, nom: string, pr: number, q = 0) => ({ code, nom, stk: 3, val: pr * 3, pr, cat: 'VIN', sc: 'ROUGE', q, v: 0, ca: q * pr * 1.6, mb: q * pr * 0.6 })
  const l = [...Array.from({ length: 6 }, (_, i) => vin(`VBO4${i}00`, `Château essai milieu ${i} 75 cl`, 8, 100)), ...Array.from({ length: 8 }, (_, i) => vin(`VBO5${i}00`, `Château essai haut ${i} 75 cl`, 14)), ...Array.from({ length: 12 }, (_, i) => vin(`VLO4${String(i).padStart(2, '0')}0`, `Loire essai ${i} 75 cl`, 8, 45))]
  const fich = (rows: unknown[]) => [{ nom: 'b', fam: 'b', sig: 'b', n: rows.length, rows }], x = { stock: fich(l), cave: fich(l.filter((y) => y.q)), bar: [] } as unknown as Exports
  const ref = { ...referentielFictif(), classement: Object.fromEntries(l.map((y) => [y.code, y.code.startsWith('VBO') ? 'Rouge Bordeaux' : 'Rouge Loire'])) }
  const { A, etat } = calculer(depart(), x, ref, jour), C = cartesDe(A!, etat, 'Vin').filter((c) => c.besoin === 'Bordeaux'), de = (k: number) => C.find((c) => c.niveau === k)!
  expect(de(1).ajouter + de(1).doubler.length).toBeGreaterThan(0)
  expect(de(2).arreter.length).toBeGreaterThan(0)
  // Bordeaux ne grossit pas
  expect(C.reduce((t, c) => t + c.ajouter + c.doubler.length - c.arreter.length, 0)).toBeLessThanOrEqual(0)
})

test('Un niveau de prix ou une sous-famille trop fournie rend des places à celle qui en manque, même si ses vins se vendent un peu', () => {
  const vin = (code: string, nom: string, pr: number, q: number) => ({ code, nom, stk: 6, val: pr * 6, pr, cat: 'VIN', sc: 'ROUGE', q, v: 0, ca: q * pr * 1.6, mb: q * pr * 0.6 })
  const serie = (code: string, nom: string, n: number, pr: number, q: (i: number) => number) => Array.from({ length: n }, (_, i) => vin(`${code}${String(i).padStart(3, '0')}`, `${nom} essai ${i} 75 cl`, pr, q(i)))
  const essai = (l: ReturnType<typeof vin>[]) => {
    const fich = (rows: unknown[]) => [{ nom: 'b', fam: 'b', sig: 'b', n: rows.length, rows }], x = { stock: fich(l), cave: fich(l), bar: [] } as unknown as Exports
    const ref = { ...referentielFictif(), classement: Object.fromEntries(l.map((y) => [y.code, y.code.startsWith('VBO') ? 'Rouge Bordeaux' : 'Rouge Loire'])) }, { A, etat } = calculer(depart(), x, ref, jour)
    return cartesDe(A!, etat, 'Vin').filter((c) => c.famille === 'Vins rouges')
  }
  const plus = (C: ReturnType<typeof essai>) => C.reduce((t, c) => t + c.ajouter + c.doubler.length, 0), arretes = (C: ReturnType<typeof essai>) => C.flatMap((c) => c.arreter)
  // Entre niveaux de prix d'une même région, puis entre deux régions
  const prix = essai([...serie('VBO4', 'Château entrée', 14, 4, (i) => (i < 7 ? 40 : 28)), ...serie('VBO5', 'Château milieu', 10, 8, () => 60)])
  const regions = essai([...serie('VBO4', 'Château coteau', 14, 8, (i) => (i < 7 ? 20 : 14)), ...serie('VLO4', 'Domaine rive', 10, 8, () => 60)])
  for (const [C, trop, peu] of [[prix, prix.filter((c) => c.niveau === 0), prix.filter((c) => c.niveau === 1)], [regions, regions.filter((c) => c.besoin === 'Bordeaux'), regions.filter((c) => c.besoin !== 'Bordeaux')]] as const) {
    expect(arretes(trop).filter((p) => p.q > 0).length).toBeGreaterThan(0)
    expect(arretes(trop).some((p) => p.fort || p.cdg)).toBe(false)
    expect(arretes(peu)).toEqual([])
    expect(plus(peu)).toBeGreaterThan(0)
    expect(plus(C)).toBeLessThanOrEqual(arretes(C).length)
  }
})

test('« Pas assez de références » dit toujours ce qui est fait, ou ce qui bloque', () => {
  const x = whiskiesEtRhums()
  let vus = 0
  for (const place of [0, 40, 60]) {
    const c = calculer({ ...depart(), places: place ? { Spiritueux: place } : {} }, x, referentielFictif(), jour)
    for (const un of ['Vin', 'Spiritueux']) {
      const voir = (l: Ligne[], etage: number) => { for (const r of rangsDe(l, etage, un)) { if (r.sens === 'peu') { vus++; if (r.m.apres <= r.m.places) expect(r.avis, r.nom).toMatch(/faute de place$|plus de place à rendre$|corrigé par les arrêts à côté$|se réduit$/) } if (etage < 4) voir(r.l, etage + 1) } }
      voir(cartesDe(c.A!, c.etat, un).map((k) => ({ un, c: k })), 2)
    }
  }
  expect(vus).toBeGreaterThan(0)
})

test('Le bon mix, de haut en bas : la part des références se rapproche de celle des ventes, et chaque étage est la somme du suivant', () => {
  const U = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs'], x = whiskies()
  const cas = [passe(), ...[whiskiesEtRhums(), x].map((y) => { const c = calculer(depart(), y, referentielFictif(), jour); return { A: c.A!, etat: c.etat } })]
  for (const { A, etat } of cas) for (const u of U.filter((v) => A.un[v])) {
    const C = cartesDe(A, etat, u), meubles = C.filter((c) => c.zone !== 'Grands crus' && c.ca >= 0), avant = mix(C, 'avant'), apres = mix(C, 'apres')
    if (avant !== null) expect(apres!, u).toBeGreaterThanOrEqual(avant - 0.02)
    expect(C.reduce((t, c) => t + c.marge, 0), u).toBeGreaterThanOrEqual(-0.01)
    // Trop de références pour ses ventes : ne monte pas. Pas assez : ne baisse pas. À chaque étage
    const etages: ((c: (typeof C)[number]) => string)[] = [(c) => c.zone, (c) => c.famille, (c) => c.besoin, (c) => String(c.niveau)]
    const descendre = (l: typeof C, i: number) => {
      if (i === etages.length) return
      const T = l.reduce((t, c) => t + c.avant, 0), V = l.reduce((t, c) => t + c.ca, 0)
      for (const k of new Set(l.map(etages[i]))) {
        const g = l.filter((c) => etages[i](c) === k), a = g.reduce((t, c) => t + c.avant, 0), b = g.reduce((t, c) => t + c.apres, 0), sens = i && V ? penche(a, T, g.reduce((t, c) => t + c.ca, 0) / V) : null
        if (sens === 'trop') { expect(b, `${u} ${k}`).toBeLessThanOrEqual(a); if (i > 1) expect(g.reduce((t, c) => t + c.ajouter + c.doubler.length, 0), `${u} ${k}`).toBe(0) }
        if (sens === 'peu') expect(b, `${u} ${k}`).toBeGreaterThanOrEqual(a)
        descendre(g, i + 1)
      }
    }
    descendre(meubles, 0)
    // Les places suivent les gestes, produit par produit
    for (const c of C) expect(c.apres, c.cle).toBe(c.avant - c.arreter.length - c.ecarter.length + c.ajouter + c.doubler.length)
  }
})
// Autant de rhums que de whiskies en rayon, trois fois moins de ventes, et la moitié des rhums qui dorment
const whiskiesEtRhums = () => {
  const x = whiskies() as unknown as Record<'stock' | 'cave', { rows: Record<string, unknown>[] }[]>
  const l = Array.from({ length: 40 }, (_, i) => ({ code: `SRH8${String(i).padStart(3, '0')}`, nom: `Rhum essai ${i}`, stk: 2, val: 40, pr: 20, cat: 'SPIRITUEUX', sc: 'RHUMS', q: i % 2 ? 0 : 8, v: 0, ca: i % 2 ? 0 : 260, mb: i % 2 ? 0 : 90 }))
  x.stock[0].rows.push(...l); x.cave[0].rows.push(...l.filter((y) => y.q))
  return x as unknown as Exports
}
test('Whiskies contre rhums : la famille se décide avant l’origine', () => {
  const c = calculer(depart(), whiskiesEtRhums(), referentielFictif(), jour), C = cartesDe(c.A!, c.etat, 'Spiritueux'), d = (f: string) => C.filter((k) => k.famille === f).reduce((t, k) => t + k.apres - k.avant, 0)
  expect(d('Rhums')).toBeLessThan(0)
  expect(d('Whiskies')).toBeGreaterThanOrEqual(0)
})

test('Unités de besoin du réseau : sans nom qui le dise, le code de la centrale et l’appellation rangent le produit', () => {
  const ou = (nom: string, code: string, ub: string, univ = 'Spiritueux', r = 'spi') => cleUb({ nom, code, ub, univ, r }, 25).split('|').slice(1, 3).join(' > ')
  expect([ou('Maison Essai VS', 'SCO1', 'Cognac, armagnac, calvados'), ou('Maison Essai 8 ans', 'SAR1', 'Cognac, armagnac, calvados'), ou('Essai Quebranta', 'SEA1', 'Cognac, armagnac, calvados'), ou('Essai Elemental', 'SME1', 'Vodka, tequila, mezcal'), ou('Gin essai pêche', 'SGI1', 'Gin')])
    .toEqual(['Cognac, armagnac et brandies > Cognac', 'Cognac, armagnac et brandies > Armagnac', 'Cognac, armagnac et brandies > Eaux-de-vie de fruits', 'Tequila et mezcal > Mezcal', 'Gin > Aromatisé et contemporain'])
  expect([ou('Magnum Saint Emilion essai', 'VBO1', 'Magnums de vin', 'Vin', 'vinf'), ou('BIB 5L Cabernet d’Anjou essai', 'VBB1', 'BIB', 'Vin', 'vinf'), ou('BIB 3L Chablis essai', 'VBB2', 'BIB', 'Vin', 'vinf')]).toEqual(['Vins rouges > Magnums et grands formats', 'Vins rosés > BIB 5 L et plus', 'Vins blancs > BIB 3 L'])
  // Un porto va avec les liqueurs et les crèmes ; une bière en 75 cl sans style lisible, une craft
  expect((E as unknown as { fine: (u: string, n: string, c?: string) => string }).fine('Anisés, vermouths, portos', 'Essai Tawny 10 ans')).toBe('Portos et vins doux')
  expect([ou('Essai Tawny 10 ans', 'SPO1', 'Portos et vins doux'), E.universOf('Portos et vins doux')]).toEqual(['Liqueurs, crèmes et portos > Portos et vins doux', 'Spiritueux'])
  expect(ou('Mousse Delta 75 cl', 'BBO1', 'Bouteilles 75 cl', 'Bière', 'b75')).toBe('Craft > Bouteilles 75 cl')
})

test('Le gain suit le mix : 0,5 % du CA du rayon par point gagné, partagé entre les unités de besoin mieux représentées', () => {
  const U = ['Bière', 'Vin', 'Spiritueux', 'Sans alcool et softs'], pour = (gainMix: number, places = {}) => { const c = calculer({ ...depart(), places }, whiskiesEtRhums(), { ...referentielFictif(), reglages: { gainMix } }, jour); return U.map((u) => reequilibre(c.A!, c.etat, u)) }
  const libre = pour(0.5), places = Object.fromEntries(libre.flatMap((r) => r.rayons.map((x) => [x.zone, Math.round(x.places / 2)])))
  let gains = 0
  // Avec la place d'aujourd'hui, puis la moitié : un arrêt ne fait jamais perdre de ventes
  for (const R of [libre, pour(0.5, places)]) for (const r of R) for (const { zone } of r.rayons) {
    const Z = r.cases.filter((c) => c.zone === zone), t = (f: (c: (typeof Z)[number]) => number) => Z.reduce((s, c) => s + f(c), 0), n = t((c) => c.avant), m = t((c) => c.apres), v = t((c) => c.ca)
    if (!n || !m || !v) continue
    const points = t((c) => Math.abs(c.avant / n - c.ca / v) - Math.abs(c.apres / m - c.ca / v)) / 2
    expect(Math.min(0, ...Z.map((c) => c.gca), ...Z.map((c) => c.gm)), zone).toBe(0)
    expect(t((c) => c.gca), zone).toBeCloseTo(Math.max(0, 0.5 * points * v), 4)
    if (points > 0) gains++
  }
  expect(gains).toBeGreaterThan(1)
  for (const r of pour(0)) expect(r.gagne).toBeCloseTo(0, 6)
})

test('Vendu au bar, jamais à la cave : hors des rayons de la cave, jamais arrêté, même quand la place manque', () => {
  const bar = [{ code: 'SOFX001', nom: 'Essai cola 33 cl', q: 3000, v: 990, ca: 9000, mb: 7000 }, { code: 'SOFX002', nom: 'Essai limonade 33 cl', q: 2500, v: 800, ca: 7000, mb: 5300 }]
  const softs = Array.from({ length: 12 }, (_, i) => ({ code: `SOFY${String(i).padStart(3, '0')}`, nom: `Essai jus de pomme ${i} 1L`, stk: 6, val: 12, pr: 2, cat: 'SOFTS', sc: 'SOFTS' }))
  // Le premier est épuisé, le second est en stock
  const x = { ...exports, stock: [...exports.stock, ...f('s8', [...softs, { code: 'SOFX002', nom: 'Essai limonade 33 cl', stk: 24, val: 24, pr: 1, cat: 'SOFTS', sc: 'SOFTS' }])], cave: [...exports.cave, ...f('c8', softs.slice(0, 8).map((y, i) => ({ code: y.code, nom: y.nom, q: 10 + i, v: 0, ca: 40 + i, mb: 15 })))], bar: [...exports.bar, ...f('b8', bar)] } as unknown as Exports
  for (const place of [0, 6]) {
    const { A, etat } = calculer({ ...depart(), places: place ? { 'Sans alcool et softs': place } : {} }, x, referentielFictif(), jour), C = cartesDe(A!, etat, 'Sans alcool et softs')
    const gestes = C.flatMap((c) => [...c.arreter, ...c.ecarter]).map((p) => p.code)
    expect(gestes.filter((c) => c.startsWith('SOFX')), `place ${place}`).toEqual([])
    expect(C.filter((c) => c.famille === 'Au bar').flatMap((c) => c.produits.map((p) => p.code))).toEqual(['SOFX002'])
    // La marge du bar n'est jamais perdue
    expect(C.reduce((t, c) => t + c.marge, 0)).toBeGreaterThan(-100)
  }
})
