import { expect, test } from '@playwright/test'
import { bilan, calculer, categoriesManquantes, etatNeuf, exportsVides, lignesCommande, manque, moteur as E, passerCommande, ranger, referencesEnStock, type Exports } from '../../../src/gamme/etat'
import { lireListeCoeur, lireReferentiel } from '../../../src/gamme/referentielFichier'
import { MANQUANT, coeurFictif, exempleFictif, lignesBar, referentielFictif } from '../gamme-fictive'

// Règles de « Gamme », sur un magasin inventé
const x = exempleFictif()
const ligne = (cles: string[]) => (l: unknown[]) => Object.fromEntries(cles.map((k, i) => [k, l[i]]))
const f = (sig: string, rows: unknown[]) => [{ nom: sig, fam: sig, sig, n: rows.length, rows }]
const v = ['code', 'nom', 'q', 'v', 'ca', 'mb']
const exports = { stock: f('s', x.stock.map(ligne(['code', 'nom', 'stk', 'val', 'pr', 'cat', 'sc']))), cave: f('c', x.cave.map(ligne(v))), bar: f('b', x.bar.map(ligne(v))) } as unknown as Exports
const jour = new Date(2026, 9, 27), depart = () => ({ ...etatNeuf(), region: 'Bretagne', deb: x.deb, fin: x.fin })
const passe = (etat = depart(), j = jour) => { const c = calculer(etat, exports, referentielFictif(), j); return { A: c.A!, etat: c.etat } }

test('Minimums et maximums de Joseph : bière au sol 24, crémaillère 6, vin 6 ou 2, bière à 3 mois au plus', () => {
  const e = etatNeuf()
  expect(e.rayons.sol.t[1]).toBe(24)
  expect(e.rayons.crem.t).toEqual([6, 6])
  expect(e.rayons.vin.t).toEqual([6, 2])
  expect([e.rayons.sol.max, e.rayons.crem.max]).toEqual([90, 90])
})

test('Il manque un fichier : pas de calcul, pas d’erreur', () => {
  expect(calculer(depart(), { stock: [], cave: [], bar: [] }, referentielFictif(), jour).A).toBeNull()
})

test('Le cœur de gamme absent du magasin est à faire entrer ; aucun produit du cœur de gamme n’est à sortir', () => {
  const { A } = passe()
  expect(A.plan.aj.map((a) => a.c.nom)).toContain(MANQUANT)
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
  expect(A.plan.X.filter((p) => !cles.includes(p.key))).toEqual([])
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
