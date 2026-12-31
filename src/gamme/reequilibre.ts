// Rééquilibrer un univers (Joseph, 30/12/2026) : arrêter des références là où l'on est surreprésenté (trop de vins haut de gamme),
// en ajouter là où les clients achètent (pas assez en entrée de gamme). Ce n'est pas un échange un pour un dans la même unité de besoin,
// mais un transfert de places entre unités de besoin (région ou type, niveau de prix), dans le même rayon : le sol avec le sol, un meuble avec son meuble.
import { estSignature, type Analyse, type Entree, type Etat, type Produit } from './etat'
import { NIVEAUX, TOUS_PRIX, cleUb, enRayon, inconnue, niveauDe, placeUb, prixDe, zoneDe } from './ub'

export interface Case { cle: string; zone: string; groupe: string; besoin: string; tranche: string; n: number; ca: number; marge: number; pr: number; pc: number; sans: number; produits: Produit[]; arreter: Produit[]; doubler: Produit[]; ajouter: number; idees: Entree[]; quand: string; gca: number; gm: number }
export interface Reequilibre { arreter: Case[]; renforcer: Case[]; libre: number; perdu: number; gagne: number; margePerdue: number; margeGagnee: number; stock: number }

// Saison d'un ensemble de produits (Joseph, 30/12/2026) : 12 indices, 1 = un mois moyen, pesés par leurs ventes
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export function saison(A: Analyse, P: Produit[]): number[] {
  const t = P.reduce((s, p) => s + p.cg, 0)
  return MOIS.map((_, m) => P.reduce((s, p) => s + (t ? p.cg : 1) * (A.sais[p.g]?.[m] ?? 1), 0) / (t || P.length || 1))
}
// Ajouter un mois avant que ça reparte, si les 3 prochains mois sont creux
function moment(A: Analyse, x: number[]): string {
  const m = new Date(A.auj).getMonth()
  if ((x[m] + x[(m + 1) % 12] + x[(m + 2) % 12]) / 3 >= 0.8) return ''
  for (let k = 2; k < 12; k++) if (x[(m + k) % 12] >= 1) return MOIS[(m + k - 1) % 12]
  return ''
}

// Deux places en linéaire (Joseph, 31/12/2026 : « peut-être mettre 2 des meilleures références en linéaire ») : quand les 2 premières font
// l'essentiel des ventes de l'unité de besoin, elles passent avant une référence de plus. Jamais en spiritueux, où une bouteille suffit.
export const DOUBLER = { part: 0.65, parMois: 3, refs: 3 }
// Un spiritueux vendu 2 fois par an est normal (Joseph, 31/12/2026) : il ne s'arrête pas pour rendre sa place
const SPI_LENT = 2
export const surDeux = (e: Etat, p: Produit) => (e.empl[p.key] ?? 1) >= 2
function meilleures(P: Produit[]): Produit[] {
  const t = P.reduce((s, p) => s + p.cg, 0), l = [...P].sort((a, b) => b.cg - a.cg).slice(0, 2)
  return P.length >= DOUBLER.refs && t > 0 && l.reduce((s, p) => s + p.cg, 0) >= DOUBLER.part * t ? l.filter((p) => p.p30g >= DOUBLER.parMois) : []
}

export function reequilibre(A: Analyse, e: Etat, un: string): Reequilibre {
  const an = 365 / A.jours, el = e.elast / 100, sortants = new Set((A.plan.places ?? A.plan.X).map((p) => p.key))
  const P = enRayon(A, un)
  const prix = prixDe(P), rang = (p: Produit) => niveauDe(p.ub, p.nom, prix(p))
  const cases = new Map<string, Case>(), zones: Record<string, { n: number; ca: number }> = {}
  const caseDe = (zone: string, p: Produit, t: number) => {
    const [groupe, besoin] = placeUb(p), cle = cleUb(p, prix(p))
    if (!cases.has(cle)) cases.set(cle, { cle, zone, groupe, besoin, tranche: t !== TOUS_PRIX ? NIVEAUX[t] : '', n: 0, ca: 0, marge: 0, pr: 0, pc: 0, sans: 0, produits: [], arreter: [], doubler: [], ajouter: 0, idees: [], quand: '', gca: 0, gm: 0 })
    return cases.get(cle)!
  }
  for (const p of P) {
    const zone = zoneDe(p), t = rang(p), c = caseDe(zone, p, t), z = (zones[zone] ??= { n: 0, ca: 0 })
    if (p.trop && sortants.has(p.key)) continue // déjà à sortir, faute de place
    c.n++; z.n++; c.produits.push(p)
    if (p.q <= 0) c.sans++
    c.ca += p.cg * an; z.ca += p.cg * an
    c.marge += p.ca > 0 ? (p.marge * p.cg * an) / p.ca : 0
  }
  for (const c of cases.values()) { const z = zones[c.zone]; c.pr = z?.n ? c.n / z.n : 0; c.pc = z?.ca ? c.ca / z.ca : 0 }
  let perdu = 0, gagne = 0, margePerdue = 0, margeGagnee = 0, stock = 0, libre = 0
  for (const zone of Object.keys(zones)) {
    const Z = [...cases.values()].filter((c) => c.zone === zone), place = A.place.find((x) => x.z === zone), cap = Math.max(place?.cap ?? 0, zones[zone].n)
    // Une référence déjà sur deux places compte pour deux
    const vise = new Map(Z.map((c) => [c.cle, Math.round(cap * c.pc) - c.produits.filter((p) => surDeux(e, p)).length]))
    // Surreprésentée, sous-représentée : un quart d'écart et au moins 2 références de trop ou de moins que sa part des ventes
    const S = Z.filter((c) => !inconnue(c.groupe) && !inconnue(c.besoin)), trop = S.filter((c) => c.pr >= 1.25 * c.pc && c.n - vise.get(c.cle)! >= 2), peu = S.filter((c) => c.n > 0 && c.ca > 0 && c.pr <= 0.8 * c.pc && vise.get(c.cle)! - c.n >= 2)
    // Ce qui peut s'arrêter : jamais le cœur de gamme, ce qui se vend bien, une signature, un produit gardé ou qui a déjà son échange
    const gain = (p: Produit) => Math.max(0, p.marge) * p.fs * an
    // Grands crus : chaque région garde au moins le sien, celui qui rapporte le plus
    const garde = new Map<string, Produit>()
    for (const p of P) if (rang(p) === 4) { const x = garde.get(p.ub); if (!x || gain(p) > gain(x) || (gain(p) === gain(x) && p.val < x.val)) garde.set(p.ub, p) }
    const partant = (p: Produit) => !p.cdg && !p.fort && garde.get(p.ub) !== p && !p.trop && !sortants.has(p.key) && A.juge(p) && !(p.r === 'spi' && p.q * an >= SPI_LENT) && !estSignature(e, p.key) && !e.destNon[p.key] && !['garde', 'now', 'tour', 'ecoule', 'avis', 'saison'].includes(p.bas?.st ?? '')
    const quitte = trop.flatMap((c) => P.filter((p) => cleUb(p, prix(p)) === c.cle && partant(p))
      .sort((a, b) => gain(a) - gain(b) || b.val - a.val).slice(0, Math.max(0, c.n - Math.max(1, vise.get(c.cle)!))).map((p) => ({ c, p }))).sort((a, b) => gain(a.p) - gain(b.p) || b.p.val - a.p.val)
    // La part des ventes gagnée par une place de plus : prudente, elle décroît à chaque ajout ; moitié plus de références au plus
    const plus = (c: Case, x: number) => x * (Math.pow((c.n + c.ajouter + 1) / c.n, el) - Math.pow((c.n + c.ajouter) / c.n, el))
    let vides = Math.max(0, cap - zones[zone].n)
    while (peu.length) {
      const c = peu.filter((x) => x.ajouter < Math.max(2, Math.ceil(x.n / 2)) && x.n + x.ajouter - x.arreter.length < vise.get(x.cle)!).sort((a, b) => plus(b, b.marge) - plus(a, a.marge))[0]
      if (!c) break
      // D'abord ce qui dort dans la même unité de besoin : une référence jamais vendue y laisse sa place
      const dort = c.produits.find((p) => p.q <= 0 && partant(p) && !c.arreter.includes(p))
      if (dort) { c.arreter.push(dort); stock += dort.val } else if (vides > 0) { vides--; libre++ } else {
        const s = quitte[0]
        if (!s || plus(c, c.marge) <= gain(s.p)) break // jamais à perte, même en comptant perdues toutes les ventes du produit arrêté
        quitte.shift(); s.c.arreter.push(s.p); s.c.gca -= s.p.ca * s.p.fs * an; s.c.gm -= gain(s.p)
        perdu += s.p.ca * s.p.fs * an; margePerdue += gain(s.p); stock += s.p.val
      }
      const ca = plus(c, c.ca), m = plus(c, c.marge)
      gagne += ca; margeGagnee += m; c.gca += ca; c.gm += m; c.ajouter++
    }
  }
  // Les places gagnées vont d'abord aux meilleures, quand elles font l'essentiel des ventes ; le reste en références de plus
  for (const c of cases.values()) if (c.ajouter && un !== 'Spiritueux') {
    c.doubler = meilleures(c.produits).filter((p) => !surDeux(e, p) && !sortants.has(p.key) && !['now', 'tour', 'ecoule'].includes(p.bas?.st ?? '')).slice(0, c.ajouter)
    c.ajouter -= c.doubler.length
  }
  // Idées pour les places gagnées : le cœur de gamme absent, dans la même unité de besoin, au même niveau de prix
  const pris = new Set(P.filter((p) => sortants.has(p.key)).map((p) => (p.laisse ?? p.bas?.e)?.code))
  for (const x of A.plan.absents ?? A.plan.aj) if (x.univ === un && !pris.has(x.c.code)) cases.get(cleUb({ ub: x.ub, nom: x.c.nom, univ: x.univ, r: x.r }, x.c.pvc))?.idees.push(x)
  const L = [...cases.values()]
  for (const c of L) if (c.ajouter) c.quand = moment(A, saison(A, c.produits))
  return {
    arreter: L.filter((c) => c.arreter.length).sort((a, b) => b.arreter.length - a.arreter.length), renforcer: L.filter((c) => c.ajouter || c.doubler.length).sort((a, b) => b.ajouter + b.doubler.length - a.ajouter - a.doubler.length),
    libre, perdu, gagne, margePerdue, margeGagnee, stock,
  }
}
