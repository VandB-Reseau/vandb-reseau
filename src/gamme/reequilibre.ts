// Le bon mix, de haut en bas (Joseph, 31/12/2026, 12 h 41) : dans chaque rayon, la part des références suit la part des ventes, d'abord entre
// familles (whiskies, rhums, reste), puis entre origines (France, Écosse, Irlande), puis entre niveaux de prix. La cible d'un étage se partage à
// l'étage d'en dessous : la somme des lignes fait toujours la ligne du dessus. Une référence sur deux places compte pour deux.
import { estSignature, type Analyse, type Entree, type Etat, type Produit } from './etat'
import { NIVEAUX, TOUS_PRIX, cleUb, enRayon, horsRayon, inconnue, prixDe, zoneDe } from './ub'

// Une unité de besoin : places d'aujourd'hui (épuisés qui reviennent compris) et d'après, et ce qui y mène
export interface Case {
  cle: string; zone: string; groupe: string; besoin: string; tranche: string; produits: Produit[]; avant: number; apres: number; ca: number; marge: number
  arreter: Produit[]; ecarter: Produit[]; doubler: Produit[]; ajouter: number; idees: Entree[]; quand: string; gca: number; gm: number
}
export interface Rayon { zone: string; places: number; apres: number; refs: number; refsApres: number; cap: number; fixe: boolean }
export interface Reequilibre { cases: Case[]; rayons: Rayon[]; retours: Produit[]; ecartes: Produit[]; arreter: Case[]; renforcer: Case[]; gagne: number; margeGagnee: number; stock: number }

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

// Des ventes tenues par un ou deux produits : ce sont eux qu'on met sur deux places, sans rien ajouter d'autre (Joseph, 31/12/2026, 8 h 06 et
// 12 h 41). Les 2 premiers font 65 % des ventes, et le produit part au moins 3 fois par mois.
export const DOUBLER = { part: 0.65, parMois: 3, refs: 3 }
// Un spiritueux vendu 2 fois par an est normal (Joseph, 31/12/2026) : il ne s'arrête pas pour rendre sa place
const SPI_LENT = 2
export const surDeux = (e: Etat, p: Produit) => (e.empl[p.key] ?? 1) >= 2
function meilleures(P: Produit[]): Produit[] {
  const t = P.reduce((s, p) => s + p.cg, 0), l = [...P].sort((a, b) => b.cg - a.cg).slice(0, 2)
  return P.length >= DOUBLER.refs && t > 0 && l.reduce((s, p) => s + p.cg, 0) >= DOUBLER.part * t ? l.filter((p) => p.p30g >= DOUBLER.parMois) : []
}

const placesDe = (e: Etat, p: Produit) => (p.r === 'sol' ? Math.max(0, e.empl[p.key] ?? 1) : surDeux(e, p) ? 2 : 1)
// Épuisés que la commande reprendrait : ils font partie de la gamme d'aujourd'hui, leur place les attend
const retoursDe = (A: Analyse, e: Etat, un: string) => {
  const arrivent = new Set(A.C.L.filter((b) => ['now', 'tour', 'ecoule', 'fait'].includes(b.st) && b.e).map((b) => b.e.code))
  return A.P.filter((p) => p.univ === un && p.r !== 'cof' && p.r !== 'mini' && !p.gc && !p.auBar && p.stk <= 0 && p.q > 0 && !e.stop[p.key] && (p.cdg ? p.actif || p.p30 >= 3 : p.actif && !/^Craft/.test(p.ub)) && !(p.cdg && arrivent.has(p.cdg.code)) && !['now', 'tour', 'ecoule', 'fait'].includes(p.bas?.st ?? ''))
}

// Un écart se corrige au-delà d'un dixième de la cible, et d'une référence et demie : en dessous, la part est bonne
export const tolerance = (cible: number) => Math.max(1.5, cible * 0.1)
export const penche = (places: number, total: number, part: number): 'trop' | 'peu' | null => { const d = places - total * part, t = tolerance(total * part); return d > t ? 'trop' : -d > t ? 'peu' : null }

interface Noeud { avant: number; ca: number; bas: number; haut: number; x: number; enfants: Noeud[]; feuille?: Case }
const cumul = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)
// Une ligne qui a trop de références ne grossit pas. Une sous-famille (l'Écosse) ne reçoit alors rien, dans aucun de ses niveaux de prix ; une
// famille (les vins rouges) peut encore passer des places d'une région à l'autre
function fermer(n: Noeud) {
  if (n.enfants.every((c) => c.feuille)) n.enfants.forEach(fermer)
  n.haut = Math.max(n.bas, Math.min(n.haut, n.avant, n.enfants.length ? cumul(n.enfants, (c) => c.haut) : Infinity))
}
// Une ligne au-dessus de sa part ne monte pas, une ligne en dessous ne baisse pas : vrai dès le calcul des bornes de l'étage du dessus
function noeud(enfants: Noeud[], borner: { haut: boolean; bas: boolean }): Noeud {
  const total = cumul(enfants, (n) => n.avant), ventes = cumul(enfants, (n) => n.ca)
  if (ventes > 0) for (const n of enfants) { const sens = penche(n.avant, total, n.ca / ventes); if (sens === 'trop' && borner.haut) fermer(n); if (sens === 'peu' && borner.bas) n.bas = Math.max(n.bas, n.avant) }
  return { avant: cumul(enfants, (n) => n.avant), ca: cumul(enfants, (n) => n.ca), bas: cumul(enfants, (n) => n.bas), haut: cumul(enfants, (n) => n.haut), x: 0, enfants }
}
// Partager une cible entre les lignes d'un étage, selon leurs ventes, puis recommencer dans chacune. Une ligne à sa part garde son nombre ; une
// ligne au-dessus de sa part ne reçoit rien, une ligne en dessous ne perd rien, sauf si l'étage du dessus l'impose. `exact` : la cible du
// dessus se tient à l'unité près ; sinon (rayon sans place saisie) on n'ajoute pas pour remplir.
function partager(n: Noeud, exact: boolean) {
  const L = n.enfants, ventes = cumul(L, (c) => c.ca), base = cumul(L, (c) => c.avant)
  if (!L.length) return
  const M = L.map((c) => {
    const t = ventes > 0 ? (n.x * c.ca) / ventes : base ? (n.x * c.avant) / base : 0, sens = ventes > 0 ? penche(c.avant, base, c.ca / ventes) : null
    const bas = sens === 'peu' ? Math.max(c.bas, Math.min(c.avant, c.haut)) : c.bas, haut = sens === 'trop' ? Math.min(c.haut, c.avant) : c.haut
    c.x = Math.min(haut, Math.max(bas, Math.abs(c.avant - t) <= tolerance(t) ? c.avant : Math.round(t)))
    return { c, t, bas, haut, peu: sens === 'peu' || n.x > base }
  })
  const bouger = (sens: 1 | -1, peut: (m: (typeof M)[number]) => boolean) => {
    for (let d = sens * (n.x - cumul(L, (c) => c.x)); d > 0; d--) {
      const m = M.filter(peut).sort((a, b) => sens * (b.t - b.c.x - (a.t - a.c.x)) || b.c.ca - a.c.ca)[0]
      if (!m) return
      m.c.x += sens
    }
  }
  // Trop : d'abord ce qui dépasse sa part, puis moins d'ajouts, puis le reste (les ajouts d'une ligne qui en manque passent avant un arrêt évité
  // chez sa voisine trop fournie ; Joseph, 01/01/2027). Pas assez : ce qui manque, puis moins
  // d'arrêts, puis le reste. Une ligne à sa part ne reçoit rien tant que son étage ne grossit pas (Joseph, 31/12/2026, 12 h 41)
  bouger(-1, (m) => m.c.x > m.c.avant && m.c.x > m.bas && m.c.x - m.t > 0.5)
  bouger(-1, (m) => m.c.x > m.bas && m.c.x - m.t > 0.5)
  bouger(-1, (m) => m.c.x > m.c.avant && m.c.x > m.bas)
  bouger(-1, (m) => m.c.x > m.bas)
  bouger(-1, (m) => m.c.x > m.c.bas)
  bouger(1, (m) => m.peu && m.c.x < m.haut && m.t - m.c.x > 0.5)
  if (exact) { bouger(1, (m) => m.c.x < m.haut && m.c.x < m.c.avant); bouger(1, (m) => m.c.x < m.haut && m.t - m.c.x > 0.5); bouger(1, (m) => m.c.x < m.haut); bouger(1, (m) => m.c.x < m.c.haut) }
  for (const c of L) partager(c, true)
}

// Les unités de besoin qui ont des places à rendre : à un étage de l'arbre, leur ligne a trop de références et une voisine en manque
function aLiberer(Z: Case[], etages: ((c: Case) => string)[]) {
  const l = new Set<Case>(), lots = (C: Case[], f: (c: Case) => string) => [...new Set(C.map(f))].map((k) => C.filter((c) => f(c) === k))
  for (let i = 1; i < etages.length; i++) for (const H of lots(Z, etages[i - 1])) {
    const n = cumul(H, (c) => c.avant), v = cumul(H, (c) => c.ca), G = lots(H, etages[i]).map((C) => ({ C, sens: v > 0 ? penche(cumul(C, (c) => c.avant), n, cumul(C, (c) => c.ca) / v) : null }))
    if (G.some((g) => g.sens === 'peu')) for (const g of G) if (g.sens === 'trop') g.C.forEach((c) => l.add(c))
  }
  return l
}

// Le gain vient du mix (Joseph, 31/12/2026, 18 h 39) : « plus tu es proche de ton mix client, plus ton chiffre d'affaires va augmenter ». Un point de
// mix gagné dans un rayon rapporte `parPoint` % de son CA. Un arrêt ne perd rien, ses UVC passent aux voisines. Le gain se lit là où la part des
// références se rapproche de celle des ventes en montant ; ce que l'une gagne en part, les autres l'ont rendu : la somme fait le gain du rayon
export function partagerGain(Z: Case[], parPoint: number) {
  const n = cumul(Z, (c) => c.avant), m = cumul(Z, (c) => c.apres), v = cumul(Z, (c) => c.ca)
  if (!n || !m || !v) return
  const mieux = (c: Case) => Math.abs(c.avant / n - c.ca / v) - Math.abs(c.apres / m - c.ca / v), points = cumul(Z, mieux) / 2
  const monte = Z.filter((c) => c.ca > 0 && c.apres / m > c.avant / n && mieux(c) > 0), poids = cumul(monte, mieux)
  if (points <= 0 || !poids) return
  for (const c of monte) { c.gca = (parPoint * points * v * mieux(c)) / poids; c.gm = (c.gca * Math.max(0, c.marge)) / c.ca }
}

export function reequilibre(A: Analyse, e: Etat, un: string): Reequilibre {
  const an = 365 / A.jours, sortants = new Set((A.plan.places ?? A.plan.X).map((p) => p.key)), P = enRayon(A, un), prix = prixDe(P), retours = retoursDe(A, e, un), ecartes: Produit[] = []
  const cases = new Map<string, Case>(), caseDe = (cle: string, zone: string) => {
    const [, groupe, besoin, k] = cle.split('|')
    if (!cases.has(cle)) cases.set(cle, { cle, zone, groupe, besoin, tranche: Number(k) !== TOUS_PRIX ? NIVEAUX[Number(k)] : '', produits: [], avant: 0, apres: 0, ca: 0, marge: 0, arreter: [], ecarter: [], doubler: [], ajouter: 0, idees: [], quand: '', gca: 0, gm: 0 })
    return cases.get(cle)!
  }
  for (const p of [...P, ...retours]) { const c = caseDe(cleUb(p, prix(p)), zoneDe(p)); c.produits.push(p); c.avant += placesDe(e, p) }
  // Les ventes d'une unité de besoin sont toutes ses ventes à la cave, celles des épuisés comprises
  const zones = new Set([...cases.values()].map((c) => c.zone))
  for (const p of A.P) if (p.univ === un && p.r !== 'cof' && p.cg > 0 && zones.has(zoneDe(p))) { const c = caseDe(cleUb(p, prix(p)), zoneDe(p)); c.ca += p.cg * an; c.marge += p.ca > 0 ? (p.marge * p.cg * an) / p.ca : 0 }
  // Le cœur de gamme absent, dans la même unité de besoin et au même prix : ce qu'un ajout prend d'abord. Un épuisé qui se vend revient déjà
  const pris = new Set([...P.filter((p) => sortants.has(p.key)).map((p) => (p.laisse ?? p.bas?.e)?.code), ...retours.map((p) => p.cdg?.code)])
  for (const x of A.plan.absents ?? A.plan.aj) if (x.univ === un && !pris.has(x.c.code)) { const q = { ub: x.ub, nom: x.c.nom, univ: x.univ, r: x.r, gc: x.gc, code: x.c.code }, zone = zoneDe(q); if (zones.has(zone)) caseDe(cleUb(q, x.c.pvc), zone).idees.push(x) }

  const gain = (p: Produit) => Math.max(0, p.marge) * p.fs * an
  // Ce qu'apporterait une référence de plus, vendue comme ses voisines : 20 % de ses ventes en plus (Joseph, 31/12/2026, 16 h 12). Ne sert qu'à
  // ne pas arrêter un produit vendu qui rapporte davantage
  const uneDePlus = (c: Case) => (c.marge * 0.2) / Math.max(1, c.avant)
  // Ce qui peut s'arrêter : jamais le cœur de gamme, ce qui se vend bien, une signature, un produit gardé, récent ou qui a déjà son échange
  const arretable = (p: Produit) => p.stk > 0 && !p.cdg && !sortants.has(p.key) && A.juge(p) && !estSignature(e, p.key) && !e.destNon[p.key] && !['garde', 'now', 'tour', 'ecoule', 'avis', 'saison'].includes(p.bas?.st ?? '')
  const partant = (p: Produit) => arretable(p) && !p.fort && (p.q <= 0 || A.sur(p)) && !(p.r === 'spi' && p.q * an >= SPI_LENT)
  const moyen = (p: Produit) => arretable(p) && p.cl !== 'A' && p.cl !== 'B' && !A.P.every((x) => x === p || x.ub !== p.ub || x.stk <= 0 || x.cg < p.cg)
  const rayons: Rayon[] = []
  for (const zone of zones) if (!horsRayon(zone) && zone !== 'Mini-fûts') {
    const Z = [...cases.values()].filter((c) => c.zone === zone), avant = cumul(Z, (c) => c.avant), saisie = Math.round(e.places[zone] ?? 0), cap = saisie > 0 ? saisie : avant, ventes = cumul(Z, (c) => c.ca)
    const muet = (c: Case) => inconnue(c.groupe) || inconnue(c.besoin)
    // Jamais à perte : un produit vendu ne sort que s'il rapporte moins qu'une référence de plus là où il en manque
    const manques = Z.filter((c) => c.ca > 0 && !muet(c) && (cap * c.ca) / ventes - c.avant > 1.5).map((c) => uneDePlus(c)).sort((a, b) => a - b), seuil = manques[Math.floor(manques.length / 2)] ?? 0
    // De la place saisie trop petite : on descend d'un cran seulement s'il le faut
    const CRANS: ((p: Produit) => boolean)[] = [(p) => partant(p) && (p.q <= 0 || gain(p) < seuil), (p) => partant(p) || (p.stk <= 0 && !p.cdg && p.cl !== 'A' && p.cl !== 'B'), (p) => moyen(p) || (p.stk <= 0 && p.cl !== 'A' && p.cl !== 'B')]
    const cran = (c: Case, p: Produit) => { const k = CRANS.findIndex((f) => f(p)); return k > 0 && muet(c) && cap >= avant ? -1 : k }
    const sorties = new Map(Z.map((c) => [c, c.produits.map((p) => ({ p, k: cran(c, p) })).filter((x) => x.k >= 0).sort((a, b) => a.k - b.k || Number(a.p.q > 0) - Number(b.p.q > 0) || gain(a.p) - gain(b.p) || b.p.val - a.p.val)]))
    // Une ligne qui a trop de références libère des places pour sa voisine qui en manque, à chaque étage de l'univers : famille, sous-famille, niveau de prix
    // (Joseph, 01/01/2027, 23 h 40). Ses moins vendues s'arrêtent alors, même vendues : leurs ventes passent aux voisines
    const libere = aLiberer(Z, [() => '', (c) => c.groupe, (c) => `${c.groupe}|${c.besoin}`, (c) => c.cle])
    const sort = (c: Case, x: { p: Produit; k: number }, max: number) => x.k <= max || (libere.has(c) && A.sur(x.p) && !x.p.fort && !(x.p.r === 'spi' && x.p.q * an >= SPI_LENT))
    const partants = (c: Case, max: number) => sorties.get(c)!.filter((x) => sort(c, x, max)).map((x) => x.p), minimum = (max: number) => avant - cumul(Z, (c) => cumul(sorties.get(c)!.filter((x) => x.k <= max), (x) => placesDe(e, x.p)))
    const max = cap >= avant || minimum(0) <= cap ? 0 : minimum(1) <= cap ? 1 : 2
    const doublables = (c: Case) => meilleures(c.produits).filter((p) => !surDeux(e, p) && !sortants.has(p.key) && !['now', 'tour', 'ecoule'].includes(p.bas?.st ?? ''))
    const feuille = (c: Case, large: boolean): Noeud => {
      const tenue = meilleures(c.produits).length > 0, bas = Math.max(c.ca > 0 && max < 2 ? Math.min(1, c.avant) : 0, c.avant - cumul(partants(c, max), (p) => placesDe(e, p))) // une unité de besoin qui se vend n'est jamais vidée
      const haut = muet(c) || A.jours < 28 ? c.avant : large && c.ca > 0 ? c.avant + cap : tenue ? c.avant + doublables(c).length : c.ca > 0 ? Math.max(c.avant + 2, 2 * c.avant) : c.avant + (cap > avant ? c.idees.length : 0)
      return { avant: c.avant, ca: c.ca, bas, haut, x: 0, enfants: [], feuille: c }
    }
    const par = (l: Case[], f: (c: Case) => string) => [...new Set(l.map(f))].map((k) => l.filter((c) => f(c) === k))
    const arbre = (borner: { haut: boolean; bas: boolean }) => noeud(par(Z, (c) => c.groupe).map((G) => noeud(par(G, (c) => c.besoin).map((B) => noeud(B.map((c) => feuille(c, !borner.haut)), borner)), borner)), borner)
    // Une place saisie hors de portée des bornes : elle prime
    let racine = arbre({ haut: true, bas: true })
    if (saisie > 0 && cap < racine.bas) racine = arbre({ haut: true, bas: false })
    else if (saisie > 0 && cap > racine.haut) racine = arbre({ haut: false, bas: true })
    racine.x = ventes > 0 && A.jours >= 28 ? Math.min(racine.haut, Math.max(racine.bas, cap)) : avant
    partager(racine, saisie > 0)
    const poser = (n: Noeud) => {
      n.enfants.forEach(poser)
      const c = n.feuille
      if (!c) return
      let d = c.avant - n.x
      for (const p of partants(c, max)) { if (d <= 0) break; d -= placesDe(e, p); (p.stk > 0 ? c.arreter : c.ecarter).push(p) }
      if (d < 0) { c.doubler = doublables(c).slice(0, -d); c.ajouter = Math.max(0, -d - c.doubler.length) }
      const k = c.doubler.length + c.ajouter, sort = [...c.arreter, ...c.ecarter]
      c.apres = c.avant - cumul(sort, (p) => placesDe(e, p)) + k
      ecartes.push(...c.ecarter)
      if (c.ajouter) c.quand = moment(A, saison(A, c.produits))
    }
    poser(racine)
    partagerGain(Z, e.gainMix)
    rayons.push({ zone, cap, fixe: saisie > 0, places: avant, apres: cumul(Z, (c) => c.apres), refs: cumul(Z, (c) => c.produits.length), refsApres: cumul(Z, (c) => c.produits.length - c.arreter.length - c.ecarter.length + c.ajouter) })
  } else for (const c of cases.values()) if (c.zone === zone) c.apres = c.avant
  const L = [...cases.values()].filter((c) => c.produits.length || c.ajouter), part = new Set(ecartes.map((p) => p.key))
  return {
    cases: L, rayons, ecartes, retours: retours.filter((p) => !part.has(p.key)), arreter: L.filter((c) => c.arreter.length), renforcer: L.filter((c) => c.ajouter || c.doubler.length),
    gagne: cumul(L, (c) => c.gca), margeGagnee: cumul(L, (c) => c.gm), stock: cumul(L, (c) => cumul(c.arreter, (p) => p.val)),
  }
}
