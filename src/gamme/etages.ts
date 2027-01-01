import { MIXTE, type CarteBesoin } from './detail'
import { n0, s } from './format'
import { penche } from './reequilibre'
import { AU_BAR, NIVEAUX, horsRayon } from './ub'

export type Geste = 'arreter' | 'ecarter' | 'remplacer' | 'doubler' | 'ajouter'
export const ORDRE: Geste[] = ['arreter', 'ecarter', 'remplacer', 'doubler', 'ajouter'], TITRES: Record<Geste, string> = { arreter: 'À arrêter', ecarter: 'À ne pas recommander', remplacer: 'À remplacer', doubler: 'À doubler', ajouter: 'À ajouter' }
export interface Ligne { un: string; c: CarteBesoin }
export const nombre = (c: CarteBesoin, k: Geste) => (k === 'ajouter' ? c.ajouter : c[k].length)
export const accorde = (n: number, un: string) => `${n0(n)} ${un}${s(n)}`
// Les changements s'écrivent, en une ligne
export const phrase = (C: CarteBesoin[]) => ORDRE.map((k) => [k, somme(C, (c) => nombre(c, k))] as const).filter(([, n]) => n).map(([k, n]) => `${n0(n)} ${TITRES[k].toLowerCase()}`).join(', ')
export const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)

// L'analyse : un étage à la fois, dans l'arbre des unités de besoin (Joseph, 31/12/2026, 12 h 41 et 12 h 49) : univers, rayon, famille,
// sous-famille, format ou niveau de prix, produits. À chaque étage la part des références se compare à celle des ventes, et une ligne montre
// d'avance les lignes que l'on trouve en l'ouvrant, avec les mêmes chiffres. Un étage où il n'y a qu'un choix se passe.
export interface Total { places: number; apres: number; refs: number; refsApres: number; stock: number; ca: number; marge: number; gca: number; rendu: number; coeur: number; coeurApres: number }
export const total = (l: Ligne[]): Total => { const t = (f: (c: CarteBesoin) => number) => somme(l, (x) => f(x.c)); return { places: t((c) => c.avant), apres: t((c) => c.apres), refs: t((c) => c.refs), refsApres: t((c) => c.refsApres), stock: t((c) => somme(c.produits, (p) => p.val)), ca: t((c) => c.ca), marge: t((c) => c.marge), gca: t((c) => c.gca), rendu: t((c) => c.stock), coeur: t((c) => c.coeur), coeurApres: t((c) => c.coeurApres) } }
export interface Rang { cle: string; nom: string; detail: string; m: Total; C: CarteBesoin[]; l: Ligne[]; part: { pr: number; pa: number; ps: number; pc: number } | null; sens: 'trop' | 'peu' | null; avis: string; suite: string; cave: boolean }
export type Chemin = (string | null)[]
export const ETAGES: ((x: Ligne) => string)[] = [(x) => x.un, (x) => (x.un === 'Bière' ? x.c.zone : ''), (x) => x.c.famille, (x) => x.c.besoin, (x) => String(x.c.niveau)]
export const FEUILLE = ETAGES.length, nomEtage = (i: number, cle: string) => (i === 4 ? NIVEAUX[Number(cle)] : cle)
const ORDRE_PRIX = [0, 1, 2, 4, 3] // de l'entrée de gamme aux grands crus
// Descendre tant qu'il n'y a qu'un choix ; un choix qui n'existe plus (produit gardé, fichier remplacé) ramène à l'étage d'au-dessus
export function suivre(l: Ligne[], de: number, voulu: Chemin): [number, Ligne[], [number, string][]] {
  const pas: [number, string][] = []
  let ici = l, i = de
  for (; i < FEUILLE; i++) {
    const v = voulu[i], cles = new Set(ici.map(ETAGES[i]))
    if (v != null && cles.has(v)) { ici = ici.filter((x) => ETAGES[i](x) === v); pas.push([i, v]) } else if (cles.size > 1 || v != null) break
  }
  return [i, ici, pas]
}
const entre = (nom: string) => `«\u00a0${nom}\u00a0»`
// Les lignes d'un étage. Les univers et les rayons de la bière ne se prennent pas de place entre eux : ni trop, ni pas assez
export function rangsDe(ici: Ligne[], etage: number, dessus: string): Rang[] {
  const meubles = ici.filter((x) => !horsRayon(x.c.zone)), T = total(meubles.length ? meubles : ici)
  const l = [...new Set(ici.map(ETAGES[etage]))].map((cle): Rang => {
    const G = ici.filter((x) => ETAGES[etage](x) === cle), C = G.map((x) => x.c), m = total(G), un = G[0].un, cru = etage === 2 && horsRayon(cle), compare = etage > 1 && !cru && T.ca > 0
    const sens = compare && !horsRayon(C[0].zone) ? penche(m.places, T.places, m.ca / T.ca) : null, d = m.apres - m.places, D = T.apres - T.places
    const avis = !compare || horsRayon(C[0].zone) ? '' : sens === 'trop' ? `Trop de références pour ses ventes${phrase(C) ? '' : ', toutes à garder'}` : d && Math.sign(d) === Math.sign(D) ? `Bonne part, suit « ${dessus} »` : 'Bonne part'
    return {
      cle, nom: nomEtage(etage, cle), m, C, l: G, sens, avis, suite: '', cave: un === MIXTE, detail: [cru && (cle === AU_BAR ? 'Jamais vendu à la cave' : 'Hors meubles vin'), etage === 4 && C[0].prix].filter(Boolean).join(', '),
      part: cru ? null : { pr: m.places / (T.places || 1), pa: m.apres / (T.apres || 1), ps: m.stock / (T.stock || 1), pc: m.ca / (T.ca || 1) },
    }
  })
  // Ce qui reste à corriger, et pourquoi : jamais « il en manque » sans dire ce qui bloque (Joseph, 01/01/2027)
  const apres = (r: Rang) => (r.sens && r.part ? penche(r.m.apres, T.apres, r.part.pc) : null), pleines = l.filter((r) => r.sens === 'trop' && apres(r) === 'trop').map((r) => entre(r.nom)), moins = T.apres < T.places && dessus ? `${entre(dessus)} se réduit` : ''
  for (const r of l) {
    if (r.sens === 'trop' && apres(r) === 'trop' && phrase(r.C)) r.suite = `, le reste est à garder${r.C.some((c) => c.remplacer.length) ? ' ou à remplacer' : ''}`
    r.avis += r.suite
    if (r.sens !== 'peu') continue
    const n = Math.round(T.apres * r.part!.pc - r.m.apres), bouge = r.m.apres > r.m.places
    r.suite = apres(r) !== 'peu' ? (bouge ? '' : ', corrigé par les arrêts à côté') : `, il en manque${bouge ? ' encore' : ''} ${n}${pleines.length ? ` : ${moins && `${moins} et `}${pleines.slice(0, 2).join(' et ')} n’${pleines.length > 1 ? 'ont' : 'a'} plus de place à rendre` : moins ? ` : ${moins}` : bouge ? '' : ', faute de place'}`
    r.avis = `Pas assez de références pour ses ventes${r.suite}`
  }
  if (etage === 4) return l.sort((a, b) => ORDRE_PRIX.indexOf(Number(a.cle)) - ORDRE_PRIX.indexOf(Number(b.cle)))
  // Ce qui change le plus d'abord ; les grands crus, à part, après les meubles
  return etage ? l.sort((a, b) => Number(horsRayon(a.cle)) - Number(horsRayon(b.cle)) || Math.abs(b.m.apres - b.m.places) - Math.abs(a.m.apres - a.m.places) || gestes(b.C) - gestes(a.C) || b.m.ca - a.m.ca) : l
}
// Ce qu'on trouve en ouvrant une ligne : les 5 premières lignes qui changent, telles quelles ; au dernier étage, les produits
export const gestes = (C: CarteBesoin[]) => somme(ORDRE, (k) => somme(C, (c) => nombre(c, k)))
export const court = (C: CarteBesoin[]) => { const n = gestes(C); return ORDRE.some((k) => somme(C, (c) => nombre(c, k)) === n) ? phrase(C) : accorde(n, 'changement') }
