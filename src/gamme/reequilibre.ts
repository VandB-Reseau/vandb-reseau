// Rééquilibrer un univers (Joseph, 30/12/2026) : arrêter des références là où l'on est surreprésenté (trop de vins haut de gamme),
// en ajouter là où les clients achètent (pas assez en entrée de gamme). Ce n'est pas un échange un pour un dans la même unité de besoin,
// mais un transfert de places entre unités de besoin (région ou type, niveau de prix), dans le même rayon : le sol avec le sol, un meuble avec son meuble.
import { estSignature, type Analyse, type Entree, type Etat, type Produit } from './etat'
import { GRANDS_CRUS, NIVEAUX, TOUS_PRIX, cleUb, enRayon, inconnue, niveauDe, placeUb, prixDe, zoneDe } from './ub'

export interface Case { cle: string; zone: string; groupe: string; besoin: string; tranche: string; n: number; ca: number; marge: number; pr: number; pc: number; sans: number; produits: Produit[]; arreter: Produit[]; doubler: Produit[]; ajouter: number; idees: Entree[]; quand: string; gca: number; gm: number }
// Un rayon : les places prises aujourd'hui, celles d'après, et les références (une référence peut tenir deux places)
export interface Rayon { zone: string; places: number; apres: number; refs: number; refsApres: number; cap: number; fixe: boolean }
export interface Reequilibre { rayons: Rayon[]; retours: Produit[]; ecartes: Produit[]; arreter: Case[]; renforcer: Case[]; libre: number; perdu: number; gagne: number; margePerdue: number; margeGagnee: number; stock: number }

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

const placesDe = (e: Etat, p: Produit) => (p.r === 'sol' ? Math.max(0, e.empl[p.key] ?? 1) : surDeux(e, p) ? 2 : 1)
// Épuisés qui se vendent : ils reprennent leur place. Dans un rayon dont le magasin a saisi la place, tous ceux que la commande reprendrait comptent.
const retoursDe = (A: Analyse, e: Etat, un: string, fixe: (zone: string) => boolean) => {
  const arrivent = new Set(A.C.L.filter((b) => ['now', 'tour', 'ecoule', 'fait'].includes(b.st) && b.e).map((b) => b.e.code))
  return A.P.filter((p) => p.univ === un && p.r !== 'cof' && p.r !== 'mini' && !p.gc && p.stk <= 0 && p.q > 0 && !e.stop[p.key] && (p.cdg ? p.actif || p.p30 >= 3 : p.actif && !/^Craft/.test(p.ub) && (p.p30 >= 3 || fixe(zoneDe(p)))) && !(p.cdg && arrivent.has(p.cdg.code)) && !['now', 'tour', 'ecoule', 'fait'].includes(p.bas?.st ?? ''))
}

export function reequilibre(A: Analyse, e: Etat, un: string): Reequilibre {
  const an = 365 / A.jours, el = e.elast / 100, sortants = new Set((A.plan.places ?? A.plan.X).map((p) => p.key))
  const P = enRayon(A, un)
  const prix = prixDe(P), rang = (p: Produit) => niveauDe(p.ub, p.nom, prix(p))
  const cases = new Map<string, Case>(), zones: Record<string, { n: number; ca: number }> = {}
  const caseDe = (zone: string, p: Produit, t: number) => {
    const cle = cleUb(p, prix(p)), [, groupe, besoin] = cle.split('|')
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
  const fixe = (zone: string) => zone !== 'Mini-fûts' && (e.places[zone] ?? 0) > 0, retours = retoursDe(A, e, un, fixe), ecartes: Produit[] = [], rayons: Rayon[] = [], partants = new Set<string>(), moyens = new Set<string>(), etats = new Map<string, { pleine: (c: Case) => boolean; enPlus: (c: Case) => boolean }>()
  let perdu = 0, gagne = 0, margePerdue = 0, margeGagnee = 0, stock = 0, libre = 0
  // Les grands crus ont leur meuble : ni place à remplir, ni place à rendre
  const comptees = Object.keys(zones).filter((z) => z !== GRANDS_CRUS)
  for (const zone of comptees) {
    const Z = [...cases.values()].filter((c) => c.zone === zone), place = A.place.find((x) => x.z === zone), cap = Math.max(place?.cap ?? 0, zones[zone].n)
    // Une référence déjà sur deux places compte pour deux
    const vise = new Map(Z.map((c) => [c.cle, Math.round(cap * c.pc) - c.produits.filter((p) => surDeux(e, p)).length]))
    // « C'est d'abord un whisky français avant d'être haut ou bas de gamme » : l'origine (région, type, format) passe avant le niveau de prix.
    // Une origine qui tient un quart de places de plus que sa part des ventes (orange à l'écran) n'en reçoit aucune, même si un de ses niveaux
    // de prix se vend bien : la place va aux origines qui en manquent (Joseph, 31/12/2026, 10 h 55). À peu près à sa part, elle échange en
    // interne : ce qui dort en haut de gamme laisse sa place au milieu de gamme qui se vend (Joseph, 11 h 23). Ce qui s'arrête se déduit.
    const origine = (c: Case) => `${c.groupe}|${c.besoin}`, tenues = new Map<string, number>(), parts = new Map<string, number>()
    for (const c of Z) { tenues.set(origine(c), (tenues.get(origine(c)) ?? 0) + c.produits.reduce((t, p) => t + placesDe(e, p), 0)); parts.set(origine(c), (parts.get(origine(c)) ?? 0) + c.pc) }
    for (const p of retours) if (zoneDe(p) === zone) { const o = placeUb(p).join('|'); tenues.set(o, (tenues.get(o) ?? 0) + 1) }
    const cible = (c: Case) => cap * parts.get(origine(c))!, net = (c: Case) => Z.reduce((t, x) => (origine(x) === origine(c) ? t + x.ajouter + x.doubler.length - x.arreter.reduce((u, p) => u + placesDe(e, p), 0) : t), tenues.get(origine(c))!)
    const enPlus = (c: Case) => net(c) + 0.5 > cible(c), pleine = (c: Case) => enPlus(c) && net(c) + 1 > 1.25 * cible(c)
    etats.set(zone, { pleine, enPlus })
    // Surreprésentée, sous-représentée : un quart d'écart et au moins 2 références de trop ou de moins que sa part des ventes
    // Un whisky dont le nom ne dit pas l'origine : on n'en conclut rien, sauf s'il ne s'est jamais vendu
    const muet = (c: Case) => c.groupe === 'Whiskies' && inconnue(c.besoin)
    const S = Z.filter((c) => !inconnue(c.groupe) && !inconnue(c.besoin)), trop = Z.filter((c) => (S.includes(c) || muet(c)) && c.pr >= 1.25 * c.pc && c.n - vise.get(c.cle)! >= 2), peu = A.jours < 28 ? [] : S.filter((c) => c.n > 0 && c.ca > 0 && c.pr <= 0.8 * c.pc && vise.get(c.cle)! - c.n >= 2)
    // Ce qui peut s'arrêter : jamais le cœur de gamme, ce qui se vend bien, une signature, un produit gardé ou qui a déjà son échange
    const gain = (p: Produit) => Math.max(0, p.marge) * p.fs * an
    // Période courte (Joseph, 31/12/2026) : on propose quand même, mais seulement ce qui n'a rien vendu
    const partant = (p: Produit) => arretable(p) && !p.fort && (p.q <= 0 || A.sur(p)) && !(p.r === 'spi' && p.q * an >= SPI_LENT)
    const arretable = (p: Produit) => !p.cdg && !p.trop && !sortants.has(p.key) && A.juge(p) && !estSignature(e, p.key) && !e.destNon[p.key] && !['garde', 'now', 'tour', 'ecoule', 'avis', 'saison'].includes(p.bas?.st ?? '')
    for (const p of P) if (zoneDe(p) === zone && arretable(p)) { if (partant(p)) partants.add(p.key); else if (p.cl !== 'A' && p.cl !== 'B' && !P.every((x) => x === p || x.ub !== p.ub || x.cg < p.cg)) moyens.add(p.key) }
    const quitte = trop.flatMap((c) => P.filter((p) => cleUb(p, prix(p)) === c.cle && partant(p) && (!muet(c) || p.q <= 0))
      .sort((a, b) => gain(a) - gain(b) || b.val - a.val).slice(0, Math.max(0, c.n - Math.max(1, vise.get(c.cle)!))).map((p) => ({ c, p }))).sort((a, b) => gain(a.p) - gain(b.p) || b.p.val - a.p.val)
    // La part des ventes gagnée par une place de plus : prudente, elle décroît à chaque ajout ; deux fois plus de références au plus
    const plus = (c: Case, x: number) => x * (Math.pow((c.n + c.ajouter + 1) / c.n, el) - Math.pow((c.n + c.ajouter) / c.n, el))
    const prises = Z.reduce((t, c) => t + c.produits.reduce((u, p) => u + placesDe(e, p), 0), 0), reviennent = retours.filter((p) => zoneDe(p) === zone)
    let vides = Math.max(0, cap - prises - (fixe(zone) ? reviennent.length : 0))
    // Une origine déjà à sa part ne prend que la place d'un de ses propres produits
    const cede = (c: Case) => quitte.find((s) => !enPlus(c) || origine(s.c) === origine(c)), prend = (c: Case) => !enPlus(c) || !!dortDe(c) || (cede(c) && plus(c, c.marge) > gain(cede(c)!.p))
    const dortDe = (c: Case) => c.produits.find((p) => p.q <= 0 && partant(p) && !c.arreter.includes(p))
    while (peu.length) {
      const c = peu.filter((x) => !pleine(x) && prend(x) && x.ajouter < Math.max(2, x.n) && x.n + x.ajouter - x.arreter.length < vise.get(x.cle)!).sort((a, b) => Number(enPlus(a)) - Number(enPlus(b)) || plus(b, b.marge) - plus(a, a.marge))[0]
      if (!c) break
      // D'abord ce qui dort dans la même unité de besoin : une référence jamais vendue y laisse sa place
      const dort = dortDe(c)
      if (dort) { c.arreter.push(dort); stock += dort.val } else if (vides > 0 && !enPlus(c)) { vides--; libre++ } else {
        const s = cede(c)
        if (!s || plus(c, c.marge) <= gain(s.p)) break // jamais à perte, même en comptant perdues toutes les ventes du produit arrêté
        quitte.splice(quitte.indexOf(s), 1); s.c.arreter.push(s.p); s.c.gca -= s.p.ca * s.p.fs * an; s.c.gm -= gain(s.p)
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
  // Idées pour les places gagnées : le cœur de gamme absent, dans la même unité de besoin, au même niveau de prix. Un épuisé qui se vend revient déjà.
  const pris = new Set([...P.filter((p) => sortants.has(p.key)).map((p) => (p.laisse ?? p.bas?.e)?.code), ...retours.map((p) => p.cdg?.code)])
  for (const x of A.plan.absents ?? A.plan.aj) if (x.univ === un && !pris.has(x.c.code)) {
    const q = { ub: x.ub, nom: x.c.nom, univ: x.univ, r: x.r, gc: x.gc }, cle = cleUb(q, x.c.pvc), zone = zoneDe(q)
    if (!cases.has(cle) && fixe(zone) && zones[zone]) {
      const [, groupe, besoin] = cle.split('|'), t = Number(cle.split('|').at(-1))
      cases.set(cle, { cle, zone, groupe, besoin, tranche: t !== TOUS_PRIX ? NIVEAUX[t] : '', n: 0, ca: 0, marge: 0, pr: 0, pc: 0, sans: 0, produits: [], arreter: [], doubler: [], ajouter: 0, idees: [], quand: '', gca: 0, gm: 0 })
    }
    cases.get(cle)?.idees.push(x)
  }
  for (const zone of comptees) {
    const Z = [...cases.values()].filter((c) => c.zone === zone), cap = A.place.find((x) => x.z === zone)?.cap ?? zones[zone].n, gain = (p: Produit) => Math.max(0, p.marge) * p.fs * an, somme = (f: (c: Case) => number) => Z.reduce((t, c) => t + f(c), 0)
    const prises = somme((c) => c.produits.reduce((t, p) => t + placesDe(e, p), 0)), reviennent = () => retours.filter((p) => zoneDe(p) === zone).length
    const apres = () => prises + reviennent() - somme((c) => c.arreter.reduce((t, p) => t + placesDe(e, p), 0)) + somme((c) => c.ajouter + c.doubler.length)
    // Le nombre visé est la place saisie par le magasin (Joseph, 31/12/2026, 9 h 18) : ni plus, ni moins
    if (fixe(zone)) {
      const manque = (c: Case) => cap * c.pc - (c.n + c.ajouter - c.arreter.length), effet = (c: Case, x: number, de: number) => (c.n && c.ca ? x * (Math.pow((c.n + de + 1) / c.n, el) - Math.pow((c.n + de) / c.n, el)) : 0)
      const compter = (c: Case, de: number, sens: 1 | -1) => { const ca = sens * effet(c, c.ca, de), m = sens * effet(c, c.marge, de); gagne += ca; margeGagnee += m; c.gca += ca; c.gm += m }
      // De la place : le cœur de gamme absent d'abord, puis ce que les clients achètent, dans les origines qui en manquent
      const { pleine, enPlus } = etats.get(zone)!, premier = (f: (c: Case) => boolean) => Z.filter(f).sort((a, b) => Number(enPlus(a)) - Number(enPlus(b)) || manque(b) - manque(a))[0], vend = (c: Case) => c.ca > 0 && !inconnue(c.groupe) && !inconnue(c.besoin)
      for (let d = cap - apres(); d > 0; d--) {
        const c = premier((x) => x.idees.length > x.ajouter && !pleine(x)) ?? premier((x) => vend(x) && !pleine(x) && manque(x) > 0 && x.ajouter < Math.max(2, x.n)) ?? premier((x) => vend(x) && !pleine(x)) ?? premier((x) => x.idees.length > x.ajouter) ?? premier(vend)
        if (!c) break
        compter(c, c.ajouter + c.doubler.length, 1); c.ajouter++
      }
      // Pas assez : ce qui rapporte le moins s'arrête ou ne revient pas ; puis on ajoute moins ; en dernier, les ventes moyennes et le cœur de
      // gamme épuisé. Jamais un cœur de gamme en rayon, une des meilleures ventes ni un produit que le magasin garde : le rayon reste alors trop plein.
      const reduire = (enRayon: (p: Produit) => boolean, epuise: (p: Produit) => boolean) => {
        const l = [...Z.flatMap((c) => c.produits.filter((p) => enRayon(p) && !c.arreter.includes(p)).map((p) => ({ c, p }))), ...retours.filter((p) => zoneDe(p) === zone && epuise(p)).map((p) => ({ c: null, p }))]
        for (const { c, p } of l.sort((a, b) => gain(a.p) - gain(b.p) || b.p.val - a.p.val)) {
          if (apres() <= cap) return
          if (!c) { retours.splice(retours.indexOf(p), 1); ecartes.push(p); continue }
          c.arreter.push(p); c.gca -= p.ca * p.fs * an; c.gm -= gain(p); perdu += p.ca * p.fs * an; margePerdue += gain(p); stock += p.val
        }
      }
      reduire((p) => partants.has(p.key), (p) => !p.cdg)
      while (apres() > cap) {
        const c = Z.filter((x) => x.ajouter + x.doubler.length > 0).sort((a, b) => manque(a) - manque(b))[0]
        if (!c) break
        if (c.ajouter) c.ajouter--
        else c.doubler.pop()
        compter(c, c.ajouter + c.doubler.length, -1)
      }
      reduire((p) => moyens.has(p.key), (p) => !!p.cdg && p.cl !== 'A' && p.cl !== 'B')
    }
    const refs = somme((c) => c.produits.length)
    const enTrop = P.filter((p) => p.trop && sortants.has(p.key) && zoneDe(p) === zone)
    rayons.push({ zone, cap, fixe: fixe(zone), places: prises + enTrop.reduce((t, p) => t + placesDe(e, p), 0), apres: apres(), refs: refs + enTrop.length, refsApres: refs + reviennent() - somme((c) => c.arreter.length) + somme((c) => c.ajouter) })
  }
  const L = [...cases.values()]
  for (const c of L) if (c.ajouter) c.quand = moment(A, saison(A, c.produits))
  return {
    arreter: L.filter((c) => c.arreter.length).sort((a, b) => b.arreter.length - a.arreter.length), renforcer: L.filter((c) => c.ajouter || c.doubler.length).sort((a, b) => b.ajouter + b.doubler.length - a.ajouter - a.doubler.length),
    rayons, retours, ecartes, libre, perdu, gagne, margePerdue, margeGagnee, stock,
  }
}
