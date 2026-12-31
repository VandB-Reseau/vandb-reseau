// La gamme rangée comme Joseph construit ses unités de besoin (30/12/2026) : univers, famille, région ou type, niveau de prix, produits.
// Chaque étage dit ce qui change et la part des références, du stock et des ventes dans ce qui est ouvert.
import { bilan, nomRef, type Analyse, type Etat, type Produit } from './etat'
import { reequilibre, type Case } from './reequilibre'
import { bornes, cleUb, enRayon, prixDe } from './ub'

// Sans alcool et softs : ses références se comparent aux ventes de la cave, le même stock servant aussi le bar
export const MIXTE = 'Sans alcool et softs'

// Ce qui change dans un univers. Un ajout vaut pour une unité de besoin, tous les autres gestes pour un produit.
export interface Gestes { arreter: Produit[]; remplacer: { p: Produit; par: string }[]; ajouter: Case[] }
export function gestesDe(A: Analyse, e: Etat, un: string): Gestes {
  const b = bilan(A, un), r = reequilibre(A, e, un), par = (p: Produit) => p.laisse ?? p.bas?.e ?? null
  const sortir = b.sortir.map((p) => ({ p, c: par(p) }))
  return {
    arreter: [...sortir.filter((x) => !x.c).map((x) => x.p), ...r.arreter.flatMap((c) => c.arreter)],
    remplacer: [...b.remplacer.map((x) => ({ p: x.p, par: nomRef(x.e) })), ...sortir.filter((x) => x.c).map((x) => ({ p: x.p, par: nomRef(x.c!) }))], ajouter: r.renforcer,
  }
}

// Une unité de besoin : un bordeaux rouge d'entrée de gamme. Toutes y sont, même quand rien ne change. `avant` et `apres` : les places, une
// référence sur deux places comptant pour deux ; `marge` par an et `stock` rendu, échanges compris : les gains de tous les étages s'en déduisent.
export interface CarteBesoin {
  cle: string; zone: string; famille: string; besoin: string; niveau: number; prix: string; produits: Produit[]
  arreter: Produit[]; ecarter: Produit[]; remplacer: { p: Produit; par: string }[]; doubler: Produit[]; ajouter: number; idees: Case['idees']; quand: string
  avant: number; apres: number; refs: number; refsApres: number; ca: number; gca: number; marge: number; stock: number; coeur: number; coeurApres: number
}
export function cartesDe(A: Analyse, e: Etat, un: string): CarteBesoin[] {
  const g = gestesDe(A, e, un), prix = prixDe(enRayon(A, un)), cleDe = (p: Produit) => cleUb(p, prix(p)), somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)
  return reequilibre(A, e, un).cases.map((c): CarteBesoin => {
    const [zone, famille, besoin, k] = c.cle.split('|'), remplacer = g.remplacer.filter((x) => cleDe(x.p) === c.cle), sortent = [...c.arreter, ...remplacer.map((x) => x.p)], idees = c.idees.slice(0, c.ajouter)
    const echanges = remplacer.filter((x) => x.p.q > 0 && !x.p.laisse && x.p.bas?.g).map((x) => x.p.bas!.g!), coeur = c.produits.filter((p) => p.cdg).length
    return {
      cle: c.cle, zone, famille, besoin, niveau: Number(k), prix: bornes(c.produits, Number(k)), produits: c.produits, arreter: c.arreter, ecarter: c.ecarter, remplacer, doubler: c.doubler, ajouter: c.ajouter, idees, quand: c.quand,
      avant: c.avant, apres: c.apres, refs: c.produits.length, refsApres: c.produits.length - c.arreter.length - c.ecarter.length + c.ajouter, ca: c.ca,
      gca: c.gca + somme(echanges, (x) => x.ca), marge: c.gm + somme(echanges, (x) => x.m), stock: somme(sortent, (p) => p.val), coeur, coeurApres: coeur - c.ecarter.filter((p) => p.cdg).length + remplacer.length + idees.length,
    }
  })
}
// Le bon mix d'un ensemble, de 0 à 1 : la part des places qui suit déjà les ventes, rayon par rayon
export function mix(C: CarteBesoin[], quand: 'avant' | 'apres'): number | null {
  const ventes = C.reduce((t, c) => t + c.ca, 0)
  if (!ventes) return null
  return [...new Set(C.map((c) => c.zone))].reduce((t, z) => {
    const l = C.filter((c) => c.zone === z), n = l.reduce((u, c) => u + c[quand], 0), v = l.reduce((u, c) => u + c.ca, 0)
    return v && n ? t + (v / ventes) * (1 - l.reduce((u, c) => u + Math.abs(c[quand] / n - c.ca / v), 0) / 2) : t
  }, 0)
}
