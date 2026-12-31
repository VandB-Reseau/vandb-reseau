// Avant de juger la gamme (Joseph, 31/12/2026) : ce qui manque alors que ça se vend, et ce que la caisse compte sans doute à tort.
import { verifies, type Analyse, type Etat, type Exports, type Produit } from './etat'

// En rupture ou presque : au moins 3 ventes par mois et moins de 15 jours devant soi, cave et bar ensemble. Ni les craft, qui tournent
// par nouveautés, ni ce qui sort de la gamme, ni ce que le magasin ne reprend pas, ni une petite vente
// épuisée hors cœur de gamme : la commande ne la reprend pas non plus.
export interface Rupture { p: Produit; ca: number }
export function ruptures(A: Analyse, e: Etat, univers: string[]): Rupture[] {
  return A.P.filter((p) => univers.includes(p.univ) && p.r !== 'cof' && !/^Craft/.test(p.ub) && p.q > 0 && (p.actif || !!p.cdg) && p.p30 >= 3 && p.stk < p.p30 / 2 && !e.stop[p.key] && (!p.note || p.note[0] === 'garder'))
    .map((p) => ({ p, ca: Math.max(0, p.p30 - p.stk) * (p.ca / p.q) })).sort((a, b) => b.ca - a.ca)
}

// À vérifier en rayon : 1 ou 2 bouteilles à la cave et aucune vente sur la période, souvent un reste d'inventaire. Dans l'ordre du rayon.
export function aVerifier(A: Analyse, e: Etat, x: Exports, univers: string[]): Produit[] {
  const faits = new Set(verifies(e, x).map(([k]) => k)), cave = (p: Produit) => p.stk - p.stb
  return A.P.filter((p) => univers.includes(p.univ) && p.univ !== 'Épicerie' && p.r !== 'cof' && cave(p) > 0 && cave(p) <= 2 && p.q <= 0 && A.juge(p) && !faits.has(p.key))
    .sort((a, b) => univers.indexOf(a.univ) - univers.indexOf(b.univ) || a.ub.localeCompare(b.ub, 'fr') || a.nom.localeCompare(b.nom, 'fr'))
}
export function pointer(e: Etat, p: Produit, la: boolean) {
  e.rayon = { ...e.rayon, [p.key]: { la, s: p.stk - p.stb, codes: p.codes, n: p.nom, v: p.val, u: p.univ } }
}
