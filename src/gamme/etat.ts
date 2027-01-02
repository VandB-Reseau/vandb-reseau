import E from './moteur/moteur'
import { reequilibre } from './reequilibre'
import type { Analyse, Coeur, Destock, Entree, LigneBesoin, Lecture, LigneStock, LigneVente, Mesure, NiveauVolume, Photo, Produit, Rayons, RefCoeur, Suivi, Bascule, Verdict, Besoin } from './moteur/moteur'

// État de l'outil pour un magasin et calcul de l'analyse. Repris de l'outil HTML, mêmes noms. Les exports de la caisse sont rangés à part (lourds, changés seulement au dépôt d'un fichier).

export interface Fichier<L> { nom: string; fam: string; sig: string; n: number; le?: string; lieu?: 'bar'; neg?: number; rows: L[] }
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
  maxBasc: number; report: number; tolPrix: number; maxEntre: number; gainMix: number; volCoeur: number; objMx: number; destN: number
  places: Record<string, number> // place par zone fixée par le magasin (absente : celle d'aujourd'hui)
  meubles: Record<string, Meubles>; solSa: number // meubles du magasin par univers, bières sans alcool posées au sol
  volMagasin?: NiveauVolume // volume en rayon choisi par le magasin ; sinon, celui du réseau
  vol: string; rayons: Rayons; saisons: Record<string, number[]> | null; vie: Record<string, number>; stock: Record<string, number>
  promo: Record<string, number>; sans: Record<string, boolean>; stop: Record<string, number>; over: Record<string, string>; lots: Record<string, number>
  fait: Record<string, string>; cdg: Record<string, number>; garde: Record<string, string>; empl: Record<string, number>
  arrives: Record<string, [depuis: number, vu: number]> // produits arrivés entre deux dépôts du stock
  suivi: Record<string, Suivi>; photos: Record<string, Photo>; refus: Record<string, { d: number; n: string; ub: string; eq: string; m: string }>
  cmds: { d: number; ph: string; n: number }[]
  dest: { d: number; n: number; l: ProduitDestock[] } | null
  destH: { d: number; fin: number; n: number; cible: number; lib: number }[]
  destNon: Record<string, { m: string; d: number }>
  rayon: Record<string, Verifie>; plan: { d: number; n0: number | null; tout?: boolean } | null
  traj: { k: string; d: number; mix: number; refs: number; x: number }[]
}
// Un produit pointé en rayon (Joseph, 31/12/2026) : là ou pas, pour le stock que donnait la caisse ce jour-là
export interface Verifie { la: boolean; s: number; codes: string[]; n: string; v: number; u: string }
// Un meuble, ses niveaux et ce qu'on y range (Joseph, 30/12/2026) : le nombre de meubles donne le nombre de références possibles.
// Vin : 2 à 4 par niveau, plutôt 2 ou 3 dans les anciens meubles ; sans alcool et softs : 5 ; spiritueux : 8 à 10.
export interface Meubles { n: number; par: number }
export const MEUBLES: Record<string, { niveaux: number; choix: number[]; par: number }> = {
  Vin: { niveaux: 5, choix: [2, 3, 4], par: 3 }, Spiritueux: { niveaux: 4, choix: [8, 9, 10], par: 9 }, 'Sans alcool et softs': { niveaux: 5, choix: [5], par: 5 },
}
export const capaciteMeubles = (z: string, m: Meubles) => m.n * MEUBLES[z].niveaux * m.par
export function poserMeubles(e: Etat, z: string, m: Meubles, solSa = e.solSa) {
  if (z === 'Sans alcool et softs') e.solSa = m.n > 0 ? solSa : 0
  if (m.n > 0) { e.meubles[z] = m; e.places[z] = capaciteMeubles(z, m) + (z === 'Sans alcool et softs' ? e.solSa : 0) }
  else { delete e.meubles[z]; delete e.places[z] }
}
export interface Referentiel { classement: Record<string, string>; coeur: Coeur; reglages?: Partial<ReglagesReseau> | null }
export type Calcul = { A: Analyse | null; etat: Etat }

const JOUR = 864e5
export const iso = (d: Date | number) => { const t = new Date(d); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
export const deIso = (s: string) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c) }

// Un nouvel état daté (Joseph, 31/12/2026, 16 h 04) : place, réglages et choix de l'état d'avant, fichiers à déposer. Avant le premier état
// connu, seul ce qui ne dépend pas du moment est repris
export function etatSuivant(avant: Etat): Etat { return { ...structuredClone(avant), fin: '', finVu: undefined } }
export function etatAnterieur(apres: Etat): Etat {
  const { region, places, meubles, solSa, volMagasin, empl, over, cdg } = structuredClone(apres)
  return { ...etatNeuf(), region, places, meubles, solSa, empl, over, cdg, ...(volMagasin ? { volMagasin } : {}) }
}

export const exportsVides = (): Exports => ({ stock: [], cave: [], bar: [] })
export function etatNeuf(): Etat {
  const e: Etat = {
    region: '', deb: `${new Date().getFullYear()}-01-01`, fin: '', n: 21, franco: 3000, delai: 7, seuil: 5, perte: 7, tamponFut: 20, sec: { A: 30, B: 15 }, promoTx: 20,
    dry: true, lentSansTampon: false, toutTampon: false, bascule: true, maxBasc: 10, report: 100, tolPrix: 15, maxEntre: 10, gainMix: 0.5, volCoeur: 20, objMx: 90, destN: 0, places: {}, meubles: {}, solSa: 0,
    vol: 'fort', rayons: structuredClone(E.RAYONS), saisons: null, vie: Object.fromEntries(Object.entries(E.VIE).map(([k, v]) => [k, v[1]])), stock: { ...E.STOCK },
    promo: {}, sans: {}, stop: {}, over: {}, lots: {}, fait: {}, cdg: {}, garde: {}, empl: {}, suivi: {}, photos: {}, refus: {}, cmds: [], dest: null, destH: [], destNon: {}, rayon: {}, arrives: {}, plan: null, traj: [],
  }
  appliquerVolume(e, 'fort')
  return e
}
export const REGLAGES = ['franco', 'delai', 'seuil', 'perte', 'tamponFut', 'sec', 'promoTx', 'rayons', 'saisons', 'lentSansTampon', 'maxBasc', 'tolPrix', 'report', 'maxEntre', 'destN', 'objMx', 'gainMix', 'volCoeur', 'vie', 'stock', 'vol'] as const
// Réglages communs à tous les magasins (Joseph, 29/12/2026) : tenus par le Directeur dans les Réglages de l'app
export type ReglagesReseau = Pick<Etat, (typeof REGLAGES)[number]>
export function reglagesDuReseau(poses?: Partial<ReglagesReseau> | null): ReglagesReseau {
  const n = etatNeuf(), r = Object.fromEntries(REGLAGES.map((k) => [k, structuredClone(poses?.[k] ?? n[k])])) as unknown as ReglagesReseau
  return { ...r, rayons: { ...n.rayons, ...r.rayons }, vie: { ...n.vie, ...r.vie }, stock: { ...n.stock, ...r.stock } }
}

export function appliquerVolume(e: Pick<Etat, 'vol' | 'rayons'>, niveau: NiveauVolume) {
  e.vol = niveau
  for (const [z, t] of Object.entries(E.VOL[niveau])) e.rayons[z as keyof Rayons].t = [...t]
}
export const volumeActuel = (e: Etat) => (Object.keys(E.VOL) as NiveauVolume[])
  .find((k) => Object.entries(E.VOL[k]).every(([z, t]) => e.rayons[z as keyof Rayons].t.join() === t.join())) ?? null

// ── Dépôt d'un export
const FAMILLES: Record<string, string> = {
  BFU: 'Fûts', BBO: 'Bières', BCA: 'Bières', BMI: 'Bières', VBO: 'Vins', SWH: 'Spiritueux', SRH: 'Spiritueux', SPA: 'Spiritueux', ZBI: 'Sans alcool', ZSO: 'Softs', ZPE: 'Softs', ZJU: 'Softs',
  ASE: 'Épicerie', ALI: 'Snacking et épicerie', ACC: 'Accessoires', ECA: 'Accessoires', AVI: 'Accessoires', VSP: 'Accessoires',
}
const familleDe = (code: string) => FAMILLES[code.slice(0, 3)] ?? (/^FUT/.test(code) ? 'Fûts' : /^B/.test(code) ? 'Bières' : /^V/.test(code) ? 'Vins' : /^SOF/.test(code) ? 'Softs' : /^S/.test(code) ? 'Spiritueux' : /^Z(VI|SP)/.test(code) ? 'Sans alcool' : /^Z/.test(code) ? 'Softs' : null)
function compter(rows: { code: string }[]) {
  const c: Record<string, number> = {}
  for (const r of rows) { const f = familleDe(r.code); if (f) c[f] = (c[f] ?? 0) + 1 }
  return Object.entries(c).sort((a, b) => b[1] - a[1])
}
const famille = (rows: { code: string }[], defaut: string) => compter(rows)[0]?.[0] ?? defaut

// La caisse n'extrait que par catégorie (Joseph, 29/12/2026) : chaque zone reçoit plusieurs fichiers, qui s'ajoutent.
// Un fichier plus récent remplace l'ancien de la même catégorie ; une catégorie seule ne remplace, dans un fichier complet,
// que ses propres lignes. Renvoie les fichiers gardés, et si des lignes ont été remplacées.
function remplacer<L extends { code: string }>(anciens: Fichier<L>[], rows: L[], groupe: (l: L) => string): { gardes: Fichier<L>[]; remplace: boolean } {
  const codes = new Set(rows.map((x) => x.code)), groupes = new Set(rows.map(groupe))
  let remplace = false
  const gardes = anciens.flatMap((f) => {
    const communs = f.rows.filter((y) => codes.has(y.code)).length
    if (communs < 0.6 * Math.min(f.rows.length, rows.length)) return [f]
    remplace = true
    if (f.rows.length <= 1.7 * rows.length) return []
    const reste = f.rows.filter((y) => !codes.has(y.code) && !groupes.has(groupe(y)))
    return reste.length ? [{ ...f, rows: reste, n: reste.length }] : []
  })
  return { gardes, remplace }
}

// Un produit en stock absent du stock et des ventes d'avant vient d'arriver : entre le dépôt précédent et celui-ci
function arrivees(e: Etat, x: Exports, avant: { le?: string; rows: { code: string }[] }[], rows: LigneStock[], le: string) {
  const codes = new Set(rows.map((l) => l.code)), memes = avant.filter((f) => f.le && f.le < le && f.rows.filter((l) => codes.has(l.code)).length >= 0.6 * Math.min(f.rows.length, rows.length))
  if (!memes.length) return
  const connus = new Set([...x.stock, ...[...x.cave, ...x.bar].filter((f) => !f.le || f.le < le)].flatMap((f) => f.rows.map((l) => l.code))), jour = +deIso(le), depuis = Math.max(...memes.map((f) => +deIso(f.le!)))
  e.arrives = Object.fromEntries(Object.entries(e.arrives ?? {}).filter(([, a]) => jour - a[1] < 400 * JOUR))
  for (const l of rows) if (l.stk > 0 && !connus.has(l.code)) e.arrives[l.code] = [depuis, jour]
}

// Range le fichier dans la bonne case ; renvoie ce qu'il faut dire à la personne, ou rien
export function ranger(etat: Etat, exports: Exports, zone: ZoneExport, nom: string, lu: Lecture, le = iso(new Date()), precedent?: Exports): string | null {
  if (!lu.type || !lu.rows.length) return `« ${nom} » n’est pas un export reconnu. Il faut l’export du stock ou celui du chiffre d’affaires des produits.`
  const signature = (rows: { code: string }[], total: number) => `${rows.length}|${total.toFixed(2)}|${rows[0].code}`
  if (lu.type === 'stock') {
    // Le stock du bar s'ajoute à celui de la cave : les deux fichiers ont les mêmes codes, l'un ne remplace pas l'autre.
    // Un fichier du bar déposé avant que son format soit reconnu n'a que des zéros : il s'en va.
    const autres = exports.stock.filter((f) => f.lieu !== lu.lieu && f.rows.some((l) => l.stk || l.val)), memes = exports.stock.filter((f) => f.lieu === lu.lieu)
    if (lu.lieu === 'bar') {
      const { gardes } = remplacer(memes, lu.rows, (l) => familleDe(l.code) ?? l.code)
      exports.stock = [...autres, ...gardes, { nom, fam: 'Bar', sig: `bar|${signature(lu.rows, lu.rows.reduce((s, x) => s + x.val, 0))}`, n: lu.rows.length, le, lieu: 'bar', ...(lu.neg ? { neg: lu.neg } : {}), rows: lu.rows }]
      return zone === 'stock' ? null : 'Le stock du bar a été rangé dans le stock.'
    }
    // Premier dépôt d'un nouvel état : ce qui vient d'arriver se lit face au stock de l'état d'avant
    const x = precedent ? { stock: [...exports.stock, ...precedent.stock], cave: [...exports.cave, ...precedent.cave], bar: [...exports.bar, ...precedent.bar] } : exports
    arrivees(etat, x, stockCave(x), lu.rows, le)
    const c = compter(lu.rows), fam = c.length && c[0][1] >= 0.8 * lu.rows.length ? c[0][0] : 'Tout le stock'
    exports.stock = [...autres, ...remplacer(memes, lu.rows, (l) => `${l.cat}|${l.sc}`).gardes, { nom, fam, sig: signature(lu.rows, lu.rows.reduce((s, x) => s + x.val, 0)), n: lu.rows.length, le, ...(lu.neg ? { neg: lu.neg } : {}), rows: lu.rows }]
    return zone === 'stock' ? null : 'Le fichier du stock a été rangé dans le stock.'
  }
  const fam = famille(lu.rows, 'Ventes')
  let z: 'cave' | 'bar' = zone === 'stock' ? 'cave' : zone, message: string | null = null
  if (fam === 'Fûts' && z === 'cave') { z = 'bar'; message = 'Le fichier des fûts a été rangé dans les ventes du bar.' }
  const sig = signature(lu.rows, lu.rows.reduce((s, x) => s + x.ca, 0))
  if ([...exports.cave, ...exports.bar].some((x) => x.sig === sig)) return `« ${nom} » est identique à un fichier déjà déposé (${fam}). Il n’est pas compté deux fois.`
  const { gardes, remplace } = remplacer(exports[z], lu.rows, (l) => familleDe(l.code) ?? l.code)
  exports[z] = [...gardes, { nom, fam, sig, n: lu.rows.length, le, rows: lu.rows }]
  if (remplace && etat.fin && etat.fin === etat.finVu) {
    etat.fin = ''
    return 'Nouvelles ventes reçues, les anciennes sont remplacées. Indique la nouvelle date de fin, et garde la même date de début.'
  }
  return message
}

// Fichiers par catégorie : une famille vendue sans son stock passerait pour épuisée, une famille en stock sans ses ventes
// pour invendue. On le dit au lieu de donner de faux conseils.
export function categoriesManquantes(x: Exports): { stock: string[]; ventes: string[] } {
  const n = (rows: { code: string }[]) => Object.fromEntries(compter(rows)) as Record<string, number | undefined>
  const cave = stockCave(x).flatMap((f) => f.rows) // le bar a de tout en petite quantité : il ne remplace pas une catégorie
  const stock = n(cave), enStock = n(cave.filter((l) => l.stk > 0)), ventes = n([...x.cave, ...x.bar].flatMap((f) => f.rows))
  const l = ['Fûts', 'Bières', 'Vins', 'Spiritueux', 'Sans alcool', 'Softs']
  if (!x.stock.length || !(x.cave.length + x.bar.length)) return { stock: [], ventes: [] }
  return { stock: l.filter((f) => (ventes[f] ?? 0) >= 5 && !stock[f]), ventes: l.filter((f) => (enStock[f] ?? 0) >= 5 && !ventes[f]) }
}

const stockCave = (x: Exports) => x.stock.filter((f) => f.lieu !== 'bar')
export function manque(e: Etat, x: Exports): string | null {
  return !x.stock.length ? 'le stock' : !stockCave(x).length ? 'le stock de la cave' : !x.cave.length && !x.bar.length ? 'les ventes' : !e.region ? 'la région du magasin' : !e.fin ? 'la date de fin des ventes' : e.deb > e.fin ? 'des dates dans le bon ordre' : null
}

// ── Calcul complet : l'analyse et l'état mis à jour (photos des ventes, plan, liste de déstockage du mois)
// Toutes les lignes en stock de l'export comptent dans la taille du magasin, accessoires et snacking compris
// (un produit à la cave et au bar compte une fois)
export const referencesEnStock = (x: Exports) => new Set(x.stock.flatMap((f) => f.rows).filter((l) => l.stk > 0).map((l) => l.code)).size

// Combien de références en stock, par famille puis par unité de besoin (Joseph, 30/12/2026), dès que le stock est déposé.
// Tout l'export compte, même ce que l'analyse laisse de côté : accessoires, snacking, fûts.
export interface FamilleStock { nom: string; refs: number; sous: { nom: string; refs: number }[] }
export function referencesParFamille(x: Exports, classement: Record<string, string>, over: Record<string, string> = {}): FamilleStock[] {
  const P = new Map<string, LigneStock>()
  for (const f of [...x.stock].sort((a, b) => Number(b.lieu === 'bar') - Number(a.lieu === 'bar'))) for (const l of f.rows) if (l.stk > 0) P.set(l.code, { ...l, cat: l.cat || (P.get(l.code)?.cat ?? ''), sc: l.sc || (P.get(l.code)?.sc ?? '') })
  const T: Record<string, Record<string, number>> = {}
  const mot = (s: string) => (s ? s[0] + s.slice(1).toLowerCase() : 'Autres')
  for (const l of P.values()) {
    const ub = E.classer({ ...l, key: l.code }, classement, over).ub, univ = ub && ub !== 'Fût' ? E.universOf(ub) : null
    const [f, sf] = ub && /^Coffrets/.test(ub) ? ['Coffrets', ub] : ub === 'Fût' ? ['Fûts', 'Fûts'] : univ === 'Épicerie' || (!ub && l.cat === 'ALIMENTAIRE') ? ['Épicerie et snacking', /^SNACKING/.test(l.sc) ? 'Snacking' : univ ? ub! : E.fine('Épicerie', l.nom)]
      : univ ? [univ, ub!] : l.cat === 'ACCESSOIRE' || familleDe(l.code) === 'Accessoires' ? ['Accessoires', mot(l.sc)] : ['Autres', mot(l.cat)]
    T[f] = T[f] ?? {}
    T[f][sf] = (T[f][sf] ?? 0) + 1
  }
  return Object.entries(T).map(([nom, o]) => ({ nom, refs: Object.values(o).reduce((a, b) => a + b, 0), sous: Object.entries(o).map(([n, refs]) => ({ nom: n, refs })).sort((a, b) => b.refs - a.refs) }))
    .sort((a, b) => Number(a.nom === 'Autres') - Number(b.nom === 'Autres') || b.refs - a.refs)
}

// Repère de taille (Joseph, 30/12/2026) : 1 500 boissons, bière, vin, spiritueux, sans alcool et softs. Accessoires,
// alimentaire, fûts et coffrets n'y comptent pas. Un plafond à surveiller, jamais un nombre à atteindre ni une raison de sortir un produit.
export const REPERE_BOISSONS = 1500
export const boissons = (l: FamilleStock[]) => l.filter((f) => f.nom !== 'Épicerie' && f.nom in E.UNIV).reduce((t, f) => t + f.refs, 0)

// Le stock tel qu'il est en rayon : un produit pointé absent ne compte plus, tant que la caisse n'en annonce pas davantage
export function verifies(e: Pick<Etat, 'rayon'>, x: Exports): [string, Verifie][] {
  const L = Object.entries(e.rayon ?? {})
  if (!L.length) return []
  const q: Record<string, number> = {}
  for (const f of stockCave(x)) for (const l of f.rows) q[l.code] = (q[l.code] ?? 0) + Math.max(0, l.stk)
  return L.filter(([, v]) => { const n = v.codes.reduce((t, c) => t + (q[c] ?? 0), 0); return n > 0 && n <= v.s })
}
export function stockReel(x: Exports, e: Pick<Etat, 'rayon'>): Exports {
  const absents = new Set(verifies(e, x).flatMap(([, v]) => (v.la ? [] : v.codes)))
  return absents.size ? { ...x, stock: x.stock.map((f) => (f.lieu === 'bar' ? f : { ...f, rows: f.rows.map((l) => (absents.has(l.code) ? { ...l, stk: 0, val: 0 } : l)) })) } : x
}

export function calculer(depart: Etat, fichiers: Exports, ref: Referentiel, jour: Date, nouvelleListe = false): Calcul {
  const e = { ...structuredClone(depart), ...reglagesDuReseau(ref.reglages) }
  const ancien = (depart as { solTot?: number }).solTot
  if (ancien && !e.places['Bière au sol']) e.places['Bière au sol'] = ancien // nombre d'emplacements au sol saisi avant le 30/12/2026
  if (e.volMagasin) appliquerVolume(e, e.volMagasin)
  const exports = stockReel(fichiers, e)
  if (manque({ ...e, region: e.region || '-' }, exports)) return { A: null, etat: e }
  const auj = new Date(jour)
  auj.setHours(0, 0, 0, 0)
  // La cave passe après le bar : ses prix et ses catégories l'emportent, les quantités s'additionnent
  const A = E.analyser({ stock: [...exports.stock].sort((a, b) => Number(b.lieu === 'bar') - Number(a.lieu === 'bar')).flatMap((f) => (f.lieu === 'bar' ? f.rows.map((l) => ({ ...l, bar: true })) : f.rows)), cave: exports.cave.flatMap((f) => f.rows), bar: exports.bar.flatMap((f) => f.rows), dico: ref.classement },
    { ...e, deb: deIso(e.deb), fin: deIso(e.fin), auj, phk: periode(e) })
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
  // Un état ne sait rien de ce qui est venu après sa date
  if (e.dest && e.dest.d > A.auj) e.dest = null
  if (e.plan && e.plan.d > A.auj) e.plan = null
  const plan = e.plan ?? { d: A.auj, n0: null }
  e.plan = plan
  E.plan(A, gardes(A, e))
  // Une seule liste de ce qui part (Joseph, 31/12/2026 : « aucune règle ne contredit les autres ») : les arrêts de « Ma gamme » valent aussi
  // pour le suivi, le déstockage, le stock visé et la commande
  A.plan.places = A.plan.X
  const R = Object.keys(E.UNIV).filter((u) => u !== 'Épicerie').map((u) => reequilibre(A, e, u)), arrets = R.flatMap((r) => r.arreter.flatMap((c) => c.arreter)), ajouts = R.flatMap((r) => r.renforcer)
  for (const p of arrets) p.note = ['arreter', 'Trop de références']
  for (const p of R.flatMap((r) => r.ecartes)) p.note = ['arreter', 'Épuisé, pas de place'] // la commande ne le reprend pas
  A.plan.X = [...A.plan.X, ...arrets]
  // Le cœur de gamme visé est celui qui tient dans la place (Joseph, 31/12/2026) : ce qui remplace un produit, ce que « Ma gamme » ajoute, ce
  // qui se vend et manque, et les mini-fûts. « Ma gamme » remplit déjà la place que le magasin a saisie
  const venus = new Set([...A.C.L.filter((b) => ['now', 'tour', 'ecoule', 'fait'].includes(b.st) && b.e).map((b) => b.e.code), ...A.plan.X.flatMap((p) => (p.laisse ? [p.laisse.code] : [])), ...ajouts.flatMap((c) => c.idees.slice(0, c.ajouter).map((x) => x.c.code))])
  A.plan.absents = A.plan.aj
  A.plan.libres = ajouts.reduce((t, c) => t + c.ajouter - Math.min(c.ajouter, c.idees.length), 0)
  const vise = A.plan.aj.filter((x) => venus.has(x.c.code) || x.r === 'mini' || x.univ === 'Épicerie' || (x.c.p && (x.c.p.actif || x.c.p.p30 >= 3) && x.c.p.note?.[0] !== 'arreter'))
  E.entrees(A, vise)
  A.plan.aj = vise
  if (e.dest?.d === A.auj) e.dest = null
  if (plan.n0 === null || plan.d === A.auj || !plan.tout) { plan.n0 = A.plan.X.length; plan.tout = true }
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

// ── Bilan d'un univers (null : tout le magasin). Un produit n'est que dans une liste : remplacer, puis sortir, puis décider
export interface Bilan { refs: number; coeur: number; coeurTotal: number; partCoeur: number; entrer: Entree[]; remplacer: Bascule[]; sortir: Produit[]; decider: Bascule[]; valeurSortir: number }
export function bilan(A: Analyse, un: string | null): Bilan {
  const ici = (u: string) => un === null || u === un, P = A.P.filter((p) => ici(p.univ) && p.r !== 'cof'), L = A.C.L.filter((b) => ici(b.p.univ))
  const remplacer = L.filter((b) => b.st === 'now' || b.st === 'tour').sort((a, b) => Number(a.st === 'tour') - Number(b.st === 'tour'))
  const pris = new Set(remplacer.map((b) => b.p.key)), arrivent = new Set(remplacer.map((b) => b.e.code)), aSortir = new Set((A.plan.places ?? A.plan.X).map((p) => p.key))
  const sortir = P.filter((p) => p.stk > 0 && !pris.has(p.key) && (aSortir.has(p.key) || p.bas?.st === 'ecoule')).sort((a, b) => Number(!!A.dst?.has(b.key)) - Number(!!A.dst?.has(a.key)) || b.val - a.val)
  const sort = new Set(sortir.map((p) => p.key)), manquants = A.plan.aj.filter((x) => ici(x.univ))
  const coeur = A.C.liste.filter((c) => !c.hors && c.p && c.p.stk > 0 && ici(c.p.univ)).length, ca = P.reduce((t, p) => t + p.cg, 0)
  return {
    refs: P.filter((p) => p.stk > 0).length, coeur, coeurTotal: coeur + manquants.length, partCoeur: ca ? P.filter((p) => p.cdg).reduce((t, p) => t + p.cg, 0) / ca : 0,
    entrer: manquants.filter((x) => !arrivent.has(x.c.code)), remplacer, sortir, decider: L.filter((b) => b.st === 'avis' && !sort.has(b.p.key)), valeurSortir: sortir.reduce((t, p) => t + p.val, 0),
  }
}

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
// « Ta signature » (Joseph, 30/12/2026) : un produit local qui fait l'identité du magasin. L'outil n'y touche plus : ni sortie, ni
// remplacement, ni déstockage, jusqu'à ce que le magasin la retire. Le motif « Produit local » vaut signature.
const SIGNATURES = ['Ta signature', 'Produit local']
export const estSignature = (e: Etat, cle: string) => SIGNATURES.includes(e.destNon[cle]?.m) || SIGNATURES.includes(e.refus[cle]?.m)
export function signer(A: Analyse, e: Etat, p: { key: string }) {
  e.destNon[p.key] = { m: SIGNATURES[0], d: A.auj }
  e.garde[p.key] = 'garde'
}
export function retirerSignature(e: Etat, cle: string) {
  delete e.destNon[cle]
  delete e.garde[cle]
  delete e.refus[cle]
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
