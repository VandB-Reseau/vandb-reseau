import { classeur, nomFichier, telecharger, type Cellule, type Feuille } from '../pilotage/lib/xlsx'
import { RAYONS_COMMANDE, iso, libere, moteur as E, nomRef, parCle, vendu, type Analyse, type Etat, type LigneCommande, type Mesure } from './etat'

// Classeurs Excel de l'outil : la commande à envoyer, et le suivi à garder ou à partager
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

export function telechargerSuivi(A: Analyse, e: Etat, M: Mesure, magasin: string) {
  const t = E.treso(A), P = parCle(A), part = (v: number): Cellule => ({ v, s: 'pct' }), euros = (v: number): Cellule => ({ v: r2(v), s: 'euros' })
  telecharger(nomFichier(`Suivi gamme ${magasin} ${iso(A.auj)}`), classeur([
    { nom: 'Synthèse', largeurs: [60, 24], lignes: [
      [{ v: 'Magasin', s: 'gras' }, magasin], ['Ventes du', e.deb], ['au', e.fin], ['Part du cœur de gamme dans le CA', part(A.C.caC / Math.max(1, A.C.ca))], ['Part du cœur de gamme dans les références en stock', part(A.C.refsC / Math.max(1, A.C.refs))],
      ['Remplacements faits', Object.keys(e.suivi).length], ['Remplacements refusés', Object.keys(e.refus).length], ['Ventes perdues par les anciens produits (HT)', euros(M.pe)], ['Ventes gagnées par les remplaçants (HT)', euros(M.re)], ['Jours mesurés', M.j],
      ['Stock libéré par le déstockage', euros(libere(A, e))], ['Équilibre du mix (sur 100)', Math.round(A.plan.mix)], ['Références gardées (hors fûts, coffrets, accessoires)', A.plan.G.length], ['Références cœur de gamme à faire entrer', A.plan.aj.length],
      ['Références à sortir', A.plan.X.length], ['Stock actuel (HT, hors coffrets et fûts)', euros(t.st)], ['Stock utile (HT)', euros(t.ut)], ['Gain de marge estimé sur un an (HT)', euros(E.simule(A, e.report / 100, e.elast / 100).tot.m)],
    ] },
    feuille('Remplacements', ['Remplacé le', 'Anciens produits', 'Remplaçant', 'Unité de besoin', 'Jours mesurés', 'Ventes perdues (HT)', 'Ventes gagnées (HT)', 'Unité de besoin attendue (HT)', 'Unité de besoin réelle (HT)'],
      M.G.map((x) => [iso(x.d), x.ks.map((k) => e.suivi[k].nom).join(', '), x.eq, x.ub, x.j, euros(x.perdu), euros(x.repris), euros(x.ubA), euros(x.ubR)]), [12, 50, 40, 30, 14, 18, 18, 28, 26]),
    feuille('Refus', ['Date', 'Produit gardé', 'Unité de besoin', 'Équivalent refusé', 'Motif'], Object.values(e.refus).map((r) => [iso(r.d), r.n, r.ub, r.eq, r.m]), [12, 50, 30, 40, 34]),
    feuille('Déstockage', ['Produit', 'Stock au départ', 'À vendre', 'Vendu', 'Stock libéré', 'Prix de sortie', 'Prix plancher'],
      (e.dest?.l ?? []).map((x) => { const v = vendu(x, P); return [x.n, x.s0, x.q, v, euros(v * x.c), x.prix ? { v: x.prix, s: 'euros2' as const } : '', { v: x.pl, s: 'euros2' as const }] }), [50, 16, 10, 10, 14, 14, 14]),
  ]))
}
