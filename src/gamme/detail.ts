// La gamme rangée comme Joseph construit ses unités de besoin (30/12/2026) : univers, famille, région ou type, niveau de prix, produits.
// Chaque étage dit ce qui change et la part des références, du stock et des ventes dans ce qui est ouvert.
import { bilan, moteur as E, nomRef, type Analyse, type Etat, type Produit } from './etat'
import { reequilibre, type Case } from './reequilibre'
import { bornes, cleUb, enRayon, placeUb, prixDe } from './ub'

// Sans alcool et softs : ses références se comparent aux ventes de la cave, le même stock servant aussi le bar
export const MIXTE = 'Sans alcool et softs'


// Ce qui change dans un univers. Un ajout vaut pour une unité de besoin, tous les autres gestes pour un produit.
export interface Gestes { arreter: Produit[]; remplacer: { p: Produit; par: string }[]; ajouter: Case[] }
export function gestesDe(A: Analyse, e: Etat, un: string): Gestes {
  const b = bilan(A, un), r = reequilibre(A, e, un), par = (p: Produit) => p.laisse ?? (p.trop ? null : p.bas?.e ?? null)
  const sortir = b.sortir.map((p) => ({ p, c: par(p) }))
  return {
    arreter: [...sortir.filter((x) => !x.c).map((x) => x.p), ...r.arreter.flatMap((c) => c.arreter)],
    remplacer: [...b.remplacer.map((x) => ({ p: x.p, par: nomRef(x.e) })), ...sortir.filter((x) => x.c).map((x) => ({ p: x.p, par: nomRef(x.c!) }))], ajouter: r.renforcer,
  }
}

// Une unité de besoin : un bordeaux rouge d'entrée de gamme. Toutes y sont, même quand rien ne change.
export interface CarteBesoin {
  cle: string; zone: string; famille: string; besoin: string; niveau: number; prix: string; produits: Produit[]
  arreter: Produit[]; remplacer: { p: Produit; par: string }[]; ajouter: number; idees: Case['idees']; quand: string; gain: number; empl: number
}
export function cartesDe(A: Analyse, e: Etat, un: string): CarteBesoin[] {
  const g = gestesDe(A, e, un), P = enRayon(A, un), prix = prixDe(P), cleDe = (p: Produit) => cleUb(p, prix(p))
  // Au sol, une bière occupe un emplacement ou plusieurs : un besoin en gagne ou en rend
  const sol = un === 'Bière' ? (E.sol(A, e.places['Bière au sol'] ?? 0)?.l ?? []).filter((u) => Math.abs(u.d) >= 2) : []
  const cles = new Set([...P.map(cleDe), ...g.arreter.map(cleDe), ...g.remplacer.map((x) => cleDe(x.p)), ...g.ajouter.map((c) => c.cle)])
  return [...cles].map((cle): CarteBesoin => {
    const [zone, famille, besoin, k] = cle.split('|'), l = P.filter((p) => cleDe(p) === cle), c = g.ajouter.find((x) => x.cle === cle), arreter = g.arreter.filter((p) => cleDe(p) === cle), remplacer = g.remplacer.filter((x) => cleDe(x.p) === cle), ajouter = c?.ajouter ?? 0
    const empl = zone === 'Bière au sol' ? sol.filter((u) => placeUb({ ub: u.ub, nom: '', univ: un }).join() === [famille, besoin].join()).reduce((x, u) => x + u.d, 0) : 0
    return { cle, zone, famille, besoin, niveau: Number(k), prix: bornes(l.length ? l : [...arreter, ...remplacer.map((x) => x.p)], Number(k)), produits: l, arreter, remplacer, ajouter, idees: c?.idees.slice(0, ajouter) ?? [], quand: c?.quand ?? '', gain: c?.gca ?? 0, empl }
  }).sort((a, b) => enjeu(b) - enjeu(a))
}
const enjeu = (c: CarteBesoin) => c.gain + [...c.arreter, ...c.remplacer.map((x) => x.p)].reduce((t, p) => t + p.val, 0)
