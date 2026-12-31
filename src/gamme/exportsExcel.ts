import { classeur, nomFichier, telecharger, type Cellule, type Feuille } from '../pilotage/lib/xlsx'
import { RAYONS_COMMANDE, iso, nomRef, type Analyse, type Etat, type LigneCommande } from './etat'
import { GESTES, type RecapUnivers } from './recap'

// Classeurs Excel de l'outil : la commande à envoyer, et le récap à garder ou à partager
const r2 = (x: number) => Math.round(x * 100) / 100
const entetes = (l: string[]): Cellule[] => l.map((v) => ({ v, s: 'entete' }))
const feuille = (nom: string, titres: string[], lignes: Cellule[][], largeurs: number[]): Feuille => ({ nom, lignes: [entetes(titres), ...lignes], largeurs, figer: { lignes: 1, colonnes: 0 } })

export function feuillesCommande(A: Analyse, e: Etat, L: LigneCommande[]): Feuille[] {
  const l = L.filter((x) => x.q > 0)
  const f = [feuille('Commande', ['Rayon', 'Code', 'Produit', 'Quantité', 'Unité', 'Prix de revient', 'Montant', 'Circuit', 'Cœur de gamme', 'Code du référentiel', 'Remplace'],
    l.map((x, i) => [x.g === 'fut' ? 'Fûts' : RAYONS_COMMANDE.find(([k]) => k === x.g)?.[1] ?? '', x.x?.p.code ?? '', x.n, x.q, x.g === 'fut' ? 'fûts de 20 L' : 'unités', { v: r2(x.cu), s: 'euros2' },
      { v: r2(x.q * r2(x.cu)), f: `D${i + 2}*F${i + 2}`, s: 'euros2' }, x.direct ? 'Achat direct' : 'Centrale', x.x?.p.cdg ? 'Oui' : '', x.x?.p.cdg?.code ?? '', e.bascule ? (x.x?.p.rep ?? []).filter((o) => o.bas?.nv).map((o) => o.nom).join(', ') : '']),
    [22, 18, 52, 10, 14, 14, 12, 14, 14, 18, 50])]
  if (!e.bascule) return f
  const decisions = { now: '1. Remplacer maintenant', tour: '2. Au tour suivant', ecoule: '3. Laisser s’écouler, ne pas recommander', avis: '4. À valider par toi', top: '5. Meilleure vente, à garder' }
  f.push(feuille('Remplacements', ['Décision', 'Produit actuel', 'Unité de besoin', 'Stock', 'Prix de vente', 'Équivalent cœur de gamme', 'Code du référentiel', 'Prix conseillé', 'À savoir'],
    Object.entries(decisions).flatMap(([k, t]) => A.C.L.filter((b) => b.st === k && b.e).map((b): Cellule[] => [t, b.p.nom, b.p.ub, b.p.stk, b.p.pvc ? { v: r2(b.p.pvc), s: 'euros2' } : '', nomRef(b.e), b.e.code, { v: b.e.pvc, s: 'euros2' }, b.why])),
    [38, 50, 30, 8, 12, 50, 18, 14, 30]))
  return f
}
export const telechargerCommande = (A: Analyse, e: Etat, L: LigneCommande[], magasin: string) => telecharger(nomFichier(`Commande ${magasin} ${iso(A.auj)}`), classeur(feuillesCommande(A, e, L)))

// Le récap : les gains par univers, puis la liste de ce qu'il y a à faire
export function feuillesRecap(l: RecapUnivers[]): Feuille[] {
  const euros = (v: number): Cellule => ({ v: r2(v), s: 'euros' }), n = l.length + 1, total = (c: string, v: number, s?: 'euros'): Cellule => ({ v: r2(v), f: `SUM(${c}2:${c}${n})`, ...(s ? { s } : {}) }), T = (k: 'tresorerie' | 'marge' | 'ca' | 'refs' | 'refsApres' | 'coeur' | 'coeurApres') => l.reduce((t, x) => t + x[k], 0)
  return [
    feuille('Gains', ['Univers', 'Trésorerie, une fois', 'Marge par an', 'CA par an', 'Références', 'Références après', 'Cœur de gamme', 'Cœur de gamme après'], [
      ...l.map((x): Cellule[] => [x.un, euros(x.tresorerie), euros(x.marge), euros(x.ca), x.refs, x.refsApres, x.coeur, x.coeurApres]),
      ['Total', total('B', T('tresorerie'), 'euros'), total('C', T('marge'), 'euros'), total('D', T('ca'), 'euros'), total('E', T('refs')), total('F', T('refsApres')), total('G', T('coeur')), total('H', T('coeurApres'))],
    ], [26, 20, 16, 14, 14, 18, 16, 22]),
    feuille('À faire', ['Univers', 'À faire', 'Rayon', 'Produit', 'Par, ou objectif', 'Pourquoi', 'Stock', 'Valeur du stock (HT)', 'Fait'],
      l.flatMap((x) => x.lignes.map((y): Cellule[] => [x.un, GESTES[y.geste], y.rayon, y.nom, y.vers ?? '', y.pourquoi, y.stock ?? '', y.valeur === undefined ? '' : euros(y.valeur), ''])), [22, 22, 34, 52, 46, 52, 10, 20, 10]),
  ]
}
export const telechargerRecap = (A: Analyse, l: RecapUnivers[], magasin: string) => telecharger(nomFichier(`Récap gamme ${magasin} ${iso(A.auj)}`), classeur(feuillesRecap(l)))
