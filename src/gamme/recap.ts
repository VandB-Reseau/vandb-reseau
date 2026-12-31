// Le récap (Joseph, 31/12/2026 : « plutôt un récap qu'un suivi ») : ce que la gamme conseillée change, univers par univers, et la liste de
// ce qu'il y a à faire. Une seule source, les cartes de « Ma gamme » : mêmes produits, mêmes chiffres. Rien à cocher dans l'app.
import { cartesDe, type CarteBesoin } from './detail'
import { bilan, moteur as E, nomRef, type Analyse, type Etat, type Produit } from './etat'
import { dureeVentes, eur, n0, pc, rythmeVentes } from './format'
import { reequilibre } from './reequilibre'

export const GESTES = { arreter: 'À arrêter', ecarter: 'À ne pas recommander', remplacer: 'À remplacer', doubler: 'À doubler', ajouter: 'À ajouter', recommander: 'À recommander, épuisés', baisser: 'Stock à faire baisser' } as const
export type GesteRecap = keyof typeof GESTES
export interface LigneRecap { cle: string; geste: GesteRecap; nom: string; vers?: string; rayon: string; stock?: number; valeur?: number; pourquoi: string; carte?: string }
export interface RecapUnivers {
  un: string; refs: number; refsApres: number; coeur: number; coeurApres: number; ca: number; marge: number
  // Trésorerie, une fois : le stock qui sort, celui au-dessus du maximum, et ce qu'il faut racheter
  sort: number; trop: number; rachat: number; tresorerie: number; lignes: LigneRecap[]; cartes: CarteBesoin[]
}

// Un surplus de quelques bouteilles ne mérite pas une ligne : 50 € au moins, les 10 plus gros par univers
export const SURPLUS = { euros: 50, lignes: 10 }
const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)
// Pourquoi, en quelques mots, ligne par ligne (Joseph, 31/12/2026, 14 h 03) : la fiche imprimée se lit sans ouvrir l'app
const ventes = (p: Produit) => (p.q > 0 ? rythmeVentes(p.q, p.jours) : `Aucune vente en ${dureeVentes(p.jours)}`)
const enStock = (p: Produit) => `${n0(p.stk)} en stock, ${eur(p.val)}`
const lieu = (c: CarteBesoin) => (c.famille === c.besoin ? c.famille : `${c.famille}, ${c.besoin}`)

export function recap(A: Analyse, e: Etat, univers: string[]): RecapUnivers[] {
  const T = E.treso(A)
  return univers.map((un) => {
    const C = [...cartesDe(A, e, un)].sort((a, b) => a.zone.localeCompare(b.zone, 'fr') || a.famille.localeCompare(b.famille, 'fr') || a.besoin.localeCompare(b.besoin, 'fr') || a.niveau - b.niveau), b = bilan(A, un), r = reequilibre(A, e, un)
    const partent = C.flatMap((c) => [...c.arreter, ...c.remplacer.map((x) => x.p)]), pris = new Set([...partent, ...C.flatMap((c) => c.doubler)].map((p) => p.key))
    const ouP = new Map(C.flatMap((c) => c.produits.map((p) => [p.key, lieu(c)] as const)))
    const restent = A.P.filter((p) => p.univ === un && p.r !== 'cof' && p.stk > 0 && !partent.some((x) => x.key === p.key))
    const surplus = restent.filter((p) => !pris.has(p.key) && p.exces >= SURPLUS.euros).sort((a, z) => z.exces - a.exces).slice(0, SURPLUS.lignes)
    // Une référence au choix du magasin coûte ce que coûtent ses voisines
    const libres = somme(C, (c) => { const n = c.ajouter - c.idees.length; return n > 0 && c.produits.length ? (n * somme(c.produits, (p) => p.val)) / c.produits.length : 0 })
    const sort = somme(partent, (p) => p.val), trop = somme(restent, (p) => p.exces), tresorerie = (T.l.find((x) => x.u === un)?.d ?? 0) - libres
    // Le reste du cœur de gamme qui a sa place : épuisé alors qu'il se vend, ou qui remplit la place libre
    const nommes = new Set([...C.flatMap((c) => c.idees.map((x) => x.c.code)), ...A.C.L.filter((x) => ['now', 'tour', 'ecoule', 'fait'].includes(x.st) && x.e).map((x) => x.e.code), ...partent.flatMap((p) => (p.laisse ? [p.laisse.code] : []))])
    const retours = new Set(r.retours.map((p) => p.cdg?.code)), autres = A.plan.aj.filter((x) => x.univ === un && !nommes.has(x.c.code) && !retours.has(x.c.code)).sort((a, z) => a.ub.localeCompare(z.ub, 'fr'))
    const produit = (c: CarteBesoin, geste: GesteRecap, p: Produit, pourquoi: string, vers?: string): LigneRecap => ({ cle: `${geste}|${p.key}`, geste, nom: p.nom, vers, rayon: lieu(c), stock: p.stk, valeur: p.val, pourquoi, carte: c.cle })
    const part = (c: CarteBesoin, p: Produit) => `${pc(p.cg / Math.max(1, somme(c.produits, (x) => x.cg)))} des ventes ici, mérite 2 places`
    // Un épuisé qui se vend fait toujours partie de la gamme
    const epuises = r.retours.length + r.ecartes.length, coeurs = [...r.retours, ...r.ecartes].filter((p) => p.cdg).length
    const lignes = [
      ...C.flatMap((c) => c.arreter.map((p) => produit(c, 'arreter', p, `${ventes(p)}. ${enStock(p)}`))), ...C.flatMap((c) => c.ecarter.map((p) => produit(c, 'ecarter', p, `Épuisé. ${ventes(p)}`))), ...C.flatMap((c) => c.remplacer.map((x) => produit(c, 'remplacer', x.p, `Équivalent cœur de gamme. ${ventes(x.p)}`, x.par))), ...C.flatMap((c) => c.doubler.map((p) => produit(c, 'doubler', p, part(c, p), '2 places en linéaire'))),
      ...C.flatMap((c): LigneRecap[] => [...c.idees.map((x): LigneRecap => ({ cle: `ajouter|${x.c.code}`, geste: 'ajouter', nom: nomRef(x.c), rayon: lieu(c), pourquoi: `Cœur de gamme absent, ${eur(x.c.pvc)}`, carte: c.cle })),
        ...(c.ajouter > c.idees.length ? [{ cle: `ajouter|${c.cle}`, geste: 'ajouter' as const, nom: `${c.ajouter - c.idees.length} référence${c.ajouter - c.idees.length > 1 ? 's' : ''} à ton choix`, rayon: [lieu(c), c.prix].filter(Boolean).join(', '), pourquoi: 'Ça se vend, et il en manque ici', carte: c.cle }] : [])]),
      ...autres.map((x): LigneRecap => ({ cle: `ajouter|${x.c.code}`, geste: 'ajouter', nom: nomRef(x.c), rayon: x.ub, pourquoi: x.c.p && x.c.p.q > 0 ? `Cœur de gamme épuisé. ${ventes(x.c.p)}` : 'Cœur de gamme absent, sa place est libre' })),
      ...r.retours.map((p): LigneRecap => ({ cle: `recommander|${p.key}`, geste: 'recommander', nom: p.nom, rayon: p.ub, pourquoi: ventes(p) })),
      ...surplus.map((p): LigneRecap => ({ cle: `baisser|${p.key}`, geste: 'baisser', nom: p.nom, vers: Math.round(p.stk - p.exces / p.cout) > 0 ? `${n0(p.stk - p.exces / p.cout)} au plus` : 'à écouler', rayon: ouP.get(p.key) ?? p.ub, stock: p.stk, valeur: p.exces, pourquoi: `${n0(p.stk)} en stock pour ${p.p30 > 0 ? `${p.p30 < 1 ? 'moins d’une vente' : `${n0(p.p30)} vente${p.p30 >= 1.5 ? 's' : ''}`} par mois` : 'aucune vente'}` })),
    ]
    return {
      un, refs: b.refs + epuises, refsApres: b.refs + epuises + somme(C, (c) => c.refsApres - c.refs) + autres.length, coeur: b.coeur + coeurs, coeurApres: b.coeur + coeurs + somme(C, (c) => c.coeurApres - c.coeur) + autres.length,
      ca: somme(C, (c) => c.gca), marge: somme(C, (c) => c.marge), sort, trop, rachat: sort + trop - tresorerie, tresorerie, lignes, cartes: C,
    }
  })
}
