import { expect, test } from '@playwright/test'
import { calculer, etatNeuf, lignesCommande, lireSauvegarde, moteur as E, passerCommande, type Exports } from '../../../src/gamme/etat'
import { lireListeCoeur, lireReferentiel } from '../../../src/gamme/referentielFichier'
import { MANQUANT, coeurFictif, exempleFictif, referentielFictif } from '../gamme-fictive'

// Règles de « Gamme et commande », sur un magasin inventé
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

test('Sauvegarde de l’outil HTML : reprise sans le nom du magasin ; un autre fichier est refusé', () => {
  const { etat } = passe(), r = lireSauvegarde(JSON.stringify({ ...etat, nom: 'Magasin inventé', r101: 1, F: exports }))
  expect(r.etat).not.toHaveProperty('nom')
  expect(r.etat.fin).toBe(x.fin)
  expect(r.exports.stock[0].rows).toHaveLength(x.stock.length)
  expect(() => lireSauvegarde('{"a":1}')).toThrow()
})

test('Liste Excel du cœur de gamme : colonnes dans tous les ordres, lignes incomplètes écartées', () => {
  const r = lireListeCoeur([['Cœur de gamme 2027'], ['Produit', 'Code', 'Prix conseillé', 'Unité de besoin'], ['Lager Essai 50 cl', 'BBO777', '2,40 €', 'Blondes légères 50 cl'], ['Sans prix', 'BBO778', '', 'Blondes légères 50 cl'], ['Double', 'BBO777', 3, 'Blondes légères 50 cl']], coeurFictif(), '27/10/2026')
  expect(r.coeur.l).toEqual([['BBO777', 'Lager Essai 50 cl', 'Blondes légères 50 cl', 2.4, '']])
  expect(r.ecartes).toBe(2)
  expect(() => lireListeCoeur([['Nom', 'Prix']], null, '')).toThrow('colonnes')
  expect(lireReferentiel(JSON.stringify(referentielFictif())).map((l) => l.cle)).toEqual(['classement', 'coeur', 'exemple'])
  expect(() => lireReferentiel('{}')).toThrow('format')
})
