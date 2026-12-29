import E from './moteur/moteur'
import type { Analyse, Coeur, Destock, Entree, LigneBesoin, Lecture, LigneStock, LigneVente, Mesure, NiveauVolume, Photo, Produit, Rayons, RefCoeur, Suivi, Bascule, Verdict, Besoin } from './moteur/moteur'

// État de l'outil pour un magasin et calcul de l'analyse. Repris de l'outil HTML : mêmes noms, pour qu'une de ses sauvegardes
// se relise ici telle quelle. Les exports de la caisse sont rangés à part (lourds, changés seulement au dépôt d'un fichier).

export interface Fichier<L> { nom: string; fam: string; sig: string; n: number; rows: L[] }
export interface Exports { stock: Fichier<LigneStock>[]; cave: Fichier<LigneVente>[]; bar: Fichier<LigneVente>[] }
export type ZoneExport = keyof Exports

export interface ProduitDestock {
  k: string; n: string; s0: number; q: number; c: number; a: string; prix: number | null; pl: number; x: number; pvc: number
  jam: boolean; mois: number | null; u: string; sort: boolean; tard: boolean
}
export interface Etat {
  region: string; deb: string; fin: string; finVu?: string
  n: number; franco: number; delai: number; seuil: number; perte: number; tamponFut: number; sec: { A: number; B: number }; promoTx: number
  dry: boolean; lentSansTampon: boolean; toutTampon: boolean; bascule: boolean
  maxBasc: number; report: number; tolPrix: number; cible: number; maxEntre: number; elast: number; objMx: number; destN: number; solTot: number
  vol: string; rayons: Rayons; saisons: Record<string, number[]> | null; vie: Record<string, number>
  promo: Record<string, number>; sans: Record<string, boolean>; stop: Record<string, number>; over: Record<string, string>; lots: Record<string, number>
  fait: Record<string, string>; cdg: Record<string, number>; garde: Record<string, string>; empl: Record<string, number>
  suivi: Record<string, Suivi>; photos: Record<string, Photo>; refus: Record<string, { d: number; n: string; ub: string; eq: string; m: string }>
  cmds: { d: number; ph: string; n: number }[]
  dest: { d: number; n: number; l: ProduitDestock[] } | null
  destH: { d: number; fin: number; n: number; cible: number; lib: number }[]
  destNon: Record<string, { m: string; d: number }>
  plan: { d: number; n0: number | null } | null
  traj: { k: string; d: number; mix: number; refs: number; x: number }[]
}
export interface Referentiel { classement: Record<string, string>; coeur: Coeur }
export type Calcul = { A: Analyse | null; etat: Etat }

const JOUR = 864e5
export const iso = (d: Date | number) => { const t = new Date(d); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
export const deIso = (s: string) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c) }

export const exportsVides = (): Exports => ({ stock: [], cave: [], bar: [] })
export function etatNeuf(): Etat {
  const e: Etat = {
    region: '', deb: `${new Date().getFullYear()}-01-01`, fin: '', n: 21, franco: 3000, delai: 7, seuil: 5, perte: 7, tamponFut: 20, sec: { A: 30, B: 15 }, promoTx: 20,
    dry: true, lentSansTampon: false, toutTampon: false, bascule: true, maxBasc: 10, report: 100, tolPrix: 15, cible: 0, maxEntre: 10, elast: 17, objMx: 90, destN: 0, solTot: 0,
    vol: 'fort', rayons: structuredClone(E.RAYONS), saisons: null, vie: Object.fromEntries(Object.entries(E.VIE).map(([k, v]) => [k, v[1]])),
    promo: {}, sans: {}, stop: {}, over: {}, lots: {}, fait: {}, cdg: {}, garde: {}, empl: {}, suivi: {}, photos: {}, refus: {}, cmds: [], dest: null, destH: [], destNon: {}, plan: null, traj: [],
  }
  appliquerVolume(e, 'fort')
  return e
}
export const REGLAGES = ['franco', 'delai', 'seuil', 'perte', 'tamponFut', 'sec', 'promoTx', 'rayons', 'saisons', 'lentSansTampon', 'maxBasc', 'tolPrix', 'report', 'cible', 'maxEntre', 'destN', 'objMx', 'elast', 'vie', 'vol'] as const
export function reglagesDeDepart(e: Etat) {
  const n = etatNeuf()
  for (const k of REGLAGES) (e as unknown as Record<string, unknown>)[k] = n[k]
}

export function appliquerVolume(e: Etat, niveau: NiveauVolume) {
  e.vol = niveau
  for (const [z, t] of Object.entries(E.VOL[niveau])) e.rayons[z as keyof Rayons].t = [...t]
}
export const volumeActuel = (e: Etat) => (Object.keys(E.VOL) as NiveauVolume[])
  .find((k) => Object.entries(E.VOL[k]).every(([z, t]) => e.rayons[z as keyof Rayons].t.join() === t.join())) ?? null

// Sauvegarde téléchargée depuis l'outil HTML : reprise une fois, pour ne pas perdre le suivi commencé là-bas
export function lireSauvegarde(texte: string): { etat: Etat; exports: Exports } {
  const x = JSON.parse(texte) as Partial<Etat> & { F?: Exports; r101?: number; [k: string]: unknown }
  if (!x?.F || !Array.isArray(x.F.stock) || !Array.isArray(x.F.cave) || !Array.isArray(x.F.bar) || !x.photos || !x.suivi) throw new Error('format')
  const neuf = etatNeuf(), etat = { ...neuf }
  // Seuls les champs connus passent : ni le nom du magasin, ni les marqueurs propres à l'outil HTML
  for (const k of [...Object.keys(neuf), 'finVu']) if (x[k] !== undefined) (etat as unknown as Record<string, unknown>)[k] = x[k]
  // Sauvegarde d'avant le 29/12/2026 : bière à 3 mois au plus et minimums du niveau « Plein », comme dans l'outil HTML
  if (!x.r101) {
    for (const z of ['sol', 'crem', 'b75', 'mini'] as const) if (etat.rayons[z]?.max === 60) etat.rayons[z].max = 90
    if (etat.vol !== 'perso') appliquerVolume(etat, etat.vol in E.VOL ? etat.vol as NiveauVolume : 'fort')
    if (etat.report === 70) etat.report = 100
  }
  return { etat, exports: x.F }
}

// ── Dépôt d'un export
const FAMILLES: Record<string, string> = {
  BFU: 'Fûts', BBO: 'Bières', BCA: 'Bières', BMI: 'Bières', VBO: 'Vins', SWH: 'Spiritueux', SRH: 'Spiritueux', SPA: 'Spiritueux', ZBI: 'Sans alcool', ZSO: 'Softs', ZPE: 'Softs', ZJU: 'Softs',
  ASE: 'Épicerie', ALI: 'Snacking et épicerie', ACC: 'Accessoires', ECA: 'Accessoires', AVI: 'Accessoires', VSP: 'Accessoires',
}
function famille(rows: { code: string }[]) {
  const c: Record<string, number> = {}
  for (const r of rows) { const f = FAMILLES[r.code.slice(0, 3)]; if (f) c[f] = (c[f] ?? 0) + 1 }
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Ventes'
}
// Range le fichier dans la bonne case ; renvoie ce qu'il faut dire à la personne, ou rien
export function ranger(etat: Etat, exports: Exports, zone: ZoneExport, nom: string, lu: Lecture): string | null {
  if (!lu.type || !lu.rows.length) return `« ${nom} » n’est pas un export reconnu. Il faut l’export du stock ou celui du chiffre d’affaires des produits.`
  const signature = (rows: { code: string }[], total: number) => `${rows.length}|${total.toFixed(2)}|${rows[0].code}`
  if (lu.type === 'stock') {
    exports.stock = [{ nom, fam: 'Stock', sig: signature(lu.rows, lu.rows.reduce((s, x) => s + x.val, 0)), n: lu.rows.length, rows: lu.rows }]
    return zone === 'stock' ? null : 'Le fichier du stock a été rangé dans le stock.'
  }
  const fam = famille(lu.rows)
  let z: 'cave' | 'bar' = zone === 'stock' ? 'cave' : zone, message: string | null = null
  if (fam === 'Fûts' && z === 'cave') { z = 'bar'; message = 'Le fichier des fûts a été rangé dans les ventes du bar.' }
  const sig = signature(lu.rows, lu.rows.reduce((s, x) => s + x.ca, 0))
  if ([...exports.cave, ...exports.bar].some((x) => x.sig === sig)) return `« ${nom} » est identique à un fichier déjà déposé (${fam}). Il n’est pas compté deux fois.`
  const fichier = { nom, fam, sig, n: lu.rows.length, rows: lu.rows }
  // Au moins 60 % des mêmes produits : ce sont les mêmes ventes, plus récentes
  const codes = new Set(lu.rows.map((x) => x.code))
  const i = exports[z].findIndex((x) => x.rows.filter((y) => codes.has(y.code)).length >= 0.6 * Math.min(x.rows.length, lu.rows.length))
  if (i < 0) { exports[z].push(fichier); return message }
  exports[z][i] = fichier
  if (etat.fin && etat.fin === etat.finVu) {
    etat.fin = ''
    return 'Nouvelles ventes reçues, les anciennes sont remplacées. Indique la nouvelle date de fin, et garde la même date de début.'
  }
  return message
}

export function manque(e: Etat, x: Exports): string | null {
  return !x.stock.length ? 'le stock' : !x.cave.length && !x.bar.length ? 'les ventes' : !e.region ? 'la région du magasin' : !e.fin ? 'la date de fin des ventes' : e.deb > e.fin ? 'des dates dans le bon ordre' : null
}

// ── Calcul complet : l'analyse et l'état mis à jour (photos des ventes, plan, liste de déstockage du mois)
// Toutes les lignes en stock de l'export comptent dans la taille du magasin, accessoires et snacking compris
export const referencesEnStock = (x: Exports) => x.stock.flatMap((f) => f.rows).filter((l) => l.stk > 0).length
const cible = (e: Etat, refs: number) => (e.cible > 0 ? e.cible : Math.min(1300, Math.max(1000, refs)))

export function calculer(depart: Etat, exports: Exports, ref: Referentiel, jour: Date, nouvelleListe = false): Calcul {
  const e = structuredClone(depart)
  if (manque({ ...e, region: e.region || '-' }, exports)) return { A: null, etat: e }
  const auj = new Date(jour)
  auj.setHours(0, 0, 0, 0)
  const refs = referencesEnStock(exports)
  const A = E.analyser({ stock: exports.stock.flatMap((f) => f.rows), cave: exports.cave.flatMap((f) => f.rows), bar: exports.bar.flatMap((f) => f.rows), dico: ref.classement },
    { ...e, deb: deIso(e.deb), fin: deIso(e.fin), auj, phk: periode(e), cibleD: cible(e, refs) - refs })
  E.coeur(A, ref.coeur)
  memoriser(A, e, nouvelleListe)
  return { A, etat: e }
}
export const periode = (e: Etat) => `${e.deb}|${e.fin}`

function memoriser(A: Analyse, e: Etat, nouvelleListe: boolean) {
  const k = periode(e)
  e.photos[k] = E.photo(A)
  // Gardées : la période en cours, celles des remplacements suivis, et les 8 dernières
  const utiles = new Set([k, ...Object.values(e.suivi).map((x) => x.ph)])
  const autres = Object.keys(e.photos).filter((x) => !utiles.has(x)).sort((a, b) => e.photos[a].fin - e.photos[b].fin)
  while (autres.length > 8) delete e.photos[autres.shift()!]
  e.finVu = e.fin
  const plan = e.plan ?? { d: A.auj, n0: null }
  e.plan = plan
  E.plan(A, gardes(A, e))
  if (e.dest?.d === A.auj) e.dest = null
  if (plan.n0 === null || plan.d === A.auj) plan.n0 = A.plan.X.length
  const point = { k, d: A.auj, mix: Math.round(A.plan.mix), refs: A.plan.V.length, x: A.plan.X.length }
  e.traj = e.traj.filter((z) => z.k !== k && z.d !== point.d).concat(point).slice(-60)
  listeDuMois(A, e, nouvelleListe)
}

const gardes = (A: Analyse, e: Etat) => Object.fromEntries(Object.entries(e.destNon).filter(([, v]) => v.m !== 'Vient d’arriver' || A.auj - v.d < 90 * JOUR))
export const moisRestants = (A: Analyse, e: Etat, jours: number) => Math.max(1, Math.ceil((e.plan!.d + jours * JOUR - A.auj) / (30.4 * JOUR)))
// Le plus petit nombre de produits par mois qui solde les sorties en un an
function rythme(A: Analyse, e: Etat) {
  if (e.destN > 0) return e.destN
  const m = moisRestants(A, e, 365)
  return [4, 8, 12, 16, 20, 24, 32, 40].find((n) => E.projette(A, n, [m])[m].reste <= A.plan.X.length * 0.03) ?? 48
}
export const parCle = (A: Analyse) => Object.fromEntries(A.P.map((p) => [p.key, p])) as Record<string, Produit | undefined>
export const vendu = (x: ProduitDestock, P: Record<string, Produit | undefined>) => Math.min(x.q, Math.max(0, x.s0 - Math.max(0, P[x.k]?.stk ?? 0)))

function listeDuMois(A: Analyse, e: Etat, neuve: boolean) {
  const P = parCle(A)
  if (e.dest && (neuve || A.auj - e.dest.d >= 30 * JOUR)) {
    e.destH.push({ d: e.dest.d, fin: A.auj, n: e.dest.l.length, cible: e.dest.l.reduce((s, x) => s + x.q * x.c, 0), lib: e.dest.l.reduce((s, x) => s + vendu(x, P) * x.c, 0) })
    e.dest = null
  }
  const non = gardes(A, e), tout = E.destock(A).filter((x) => !non[x.p.key])
  const dest = e.dest ?? { d: A.auj, n: rythme(A, e), l: [] }
  e.dest = dest
  const N = e.destN > 0 ? e.destN : dest.n
  dest.l = dest.l.filter((x) => !e.destNon[x.k])
  if (dest.l.length < N) {
    const pris = new Set(dest.l.map((x) => x.k))
    for (const x of [...E.choixD(tout, N), ...tout]) {
      if (dest.l.length >= N) break
      if (pris.has(x.p.key)) continue
      pris.add(x.p.key)
      dest.l.push(produitDestock(x))
    }
  }
  dest.l = dest.l.slice(0, N)
  A.dst = new Set(dest.l.map((x) => x.k))
  A.dest = dest.l.slice(0, parSemaine(e) * (semaine(A, e) + 1))
    .map((x) => { const reste = x.q - vendu(x, P); return { p: P[x.k] ?? { nom: x.n, key: x.k }, q: reste, lib: Math.max(0, reste) * x.c, a: x.a } })
    .filter((x) => x.q > 0).slice(0, 12)
}
const produitDestock = (x: Destock): ProduitDestock => ({
  k: x.p.key, n: x.p.nom, s0: x.p.stk, q: x.q, c: x.p.cout, a: x.a, prix: x.prix, pl: x.plancher, x: x.x, pvc: x.p.pvc, jam: x.jam, mois: x.mois, u: x.p.univ, sort: x.sort, tard: x.tard,
})
export const parSemaine = (e: Etat) => Math.max(1, Math.ceil((e.dest?.l.length ?? 0) / 4))
export const semaine = (A: Analyse, e: Etat) => Math.min(3, Math.floor((A.auj - e.dest!.d) / (7 * JOUR)))
export const libere = (A: Analyse, e: Etat) => { const P = parCle(A); return e.destH.reduce((s, x) => s + x.lib, 0) + (e.dest?.l ?? []).reduce((s, x) => s + vendu(x, P) * x.c, 0) }

// ── Gestes
export const nomRef = (c: RefCoeur) => c.p?.nom ?? c.nom
export const dejaPassee = (e: Etat) => e.cmds.some((c) => c.ph === periode(e))
export function passerCommande(A: Analyse, e: Etat) {
  const l = e.bascule ? A.C.L.filter((b) => b.st === 'now') : []
  for (const b of l) {
    e.suivi[b.p.key] = { d: A.auj, ph: periode(e), nom: b.p.nom, ub: b.p.ub, univ: b.p.univ, eq: b.e.code, eqN: nomRef(b.e) }
    delete e.refus[b.p.key]
  }
  e.cmds.push({ d: A.auj, ph: periode(e), n: l.length })
}
export function garderAncien(A: Analyse, e: Etat, b: Bascule, motif: string) {
  e.refus[b.p.key] = { d: A.auj, n: b.p.nom, ub: b.p.ub, eq: b.e ? nomRef(b.e) : '', m: motif }
  e.garde[b.p.key] = 'garde'
}
export function remettreAncien(A: Analyse, e: Etat, cle: string) {
  const s = e.suivi[cle]
  e.refus[cle] = { d: A.auj, n: s.nom, ub: s.ub, eq: s.eqN, m: 'Remis après essai' }
  e.garde[cle] = 'garde'
  delete e.suivi[cle]
}

// ── Lignes de la commande : fûts par style, craft en un bloc, puis produit par produit
export const RAYONS_COMMANDE: [string, string][] = [['sol', 'Bière au sol'], ['crem', 'Bière en crémaillère'], ['b75', 'Bière 75 cl'], ['mini', 'Mini-fûts'], ['vin', 'Vin'], ['vinf', 'BIB et magnums'],
  ['spi', 'Spiritueux'], ['sa', 'Sans alcool'], ['soft', 'Softs'], ['epi', 'Épicerie et saucissons']]
export interface LigneCommande {
  k: string; g: string; n: string; q: number; cu: number; pas: number; direct: boolean; plusTard: boolean
  x?: LigneBesoin; fut?: Besoin['fu'][number]; pool?: Besoin['pool'][number]
}
export type Quantites = Record<string, number>
export function lignesCommande(B: Besoin, saisies: Quantites): LigneCommande[] {
  const L: LigneCommande[] = [
    ...B.fu.map((x) => ({ k: `F_${x.o.s}`, g: 'fut', n: x.o.n, q: x.q, cu: x.cu, pas: 1, direct: false, plusTard: false, fut: x })),
    ...B.pool.map((x) => ({ k: 'P_craft', g: 'crem', n: `${x.n}, à ton choix`, q: x.q, cu: x.cu, pas: 12, direct: false, plusTard: false, pool: x })),
    ...B.l.map((x) => ({ k: x.p.key, g: x.p.r, n: x.p.nom, q: x.q, cu: x.cout, pas: x.lot, direct: !!x.direct, plusTard: false, x })),
  ]
  const deja = new Set(L.map((l) => l.k))
  for (const x of B.plus) if (!deja.has(x.p.key)) L.push({ k: x.p.key, g: x.p.r, n: x.p.nom, q: 0, cu: x.cout, pas: x.lot, direct: !!x.direct, plusTard: true, x })
  return L.map((l) => ({ ...l, q: saisies[l.k] ?? l.q }))
}

export type { Analyse, Bascule, Entree, Mesure, Produit, Verdict }
export { E as moteur }
