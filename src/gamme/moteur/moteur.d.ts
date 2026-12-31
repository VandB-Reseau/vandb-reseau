// Types publics du moteur « Gamme » (moteur.js)
export interface LigneStock { code: string; nom: string; stk: number; val: number; pr: number; cat: string; sc: string; bar?: boolean }
export interface LigneVente { code: string; nom: string; q: number; v: number; ca: number; mb: number }
export type Lecture = { type: 'stock'; rows: LigneStock[]; lieu?: 'bar'; neg?: number } | { type: 'ventes'; rows: LigneVente[] } | { type: null }

export type Rayon = 'sol' | 'crem' | 'b75' | 'mini' | 'vin' | 'vinf' | 'spi' | 'sa' | 'soft' | 'epi' | 'cof'
export interface RegleRayon { n: string; t: [number, number]; lot: number }
export type Rayons = Record<Rayon, RegleRayon>
export type NiveauVolume = 'normal' | 'fort' | 'plein' | 'maxi'

// Référentiel cœur de gamme : [code, nom, unité de besoin, prix conseillé TTC, détail]
export type LigneCoeur = [string, string, string, number, string]
export interface Coeur { maj: string; l: LigneCoeur[]; det?: Record<string, string> }

// Une référence du cœur de gamme ; p : le même produit, quand le magasin le connaît
export interface RefCoeur { code: string; nom: string; ub: string; pvc: number; d: string; p: Produit | null; hors?: boolean }
export interface Gain { ca: number; m: number; seuil: number }
export type EtatBascule = 'now' | 'tour' | 'ecoule' | 'fait' | 'avis' | 'top' | 'garde' | 'libre' | 'craft' | 'sans' | 'dort' | 'saison'
export interface Bascule {
  p: Produit; st: EtatBascule; why: string; e: RefCoeur; choisi: boolean; frais: boolean; retard: boolean; nv: boolean
  autres: RefCoeur[]; j: number; g?: Gain
}
export interface Produit {
  key: string; code: string; codes: string[]; nom: string; ub: string; univ: string; r: Rayon; g: string
  stk: number; val: number; cout: number; pvc: number; q: number; qc: number; ca: number; cac: number; marge: number; mu: number
  cl: 'A' | 'B' | 'C' | '—'; p30: number; p30g: number; g: string; fs: number; sd: number; jours: number; recent: number; cg: number; qg: number; stb: number; fort?: boolean; gc?: boolean; auBar?: boolean; laisse?: RefCoeur; trop?: boolean; cj: number; exces: number; tampon: number; actif: boolean; lent: boolean; direct: boolean
  tm0: number | null; tm1: number | null; promo?: boolean; neuf?: boolean; entre?: number
  cdg: RefCoeur | null; bas: Bascule | null; rep?: Produit[]; note?: ['garder' | 'arreter', string] | null
  prev: (depuis: number, jours: number) => number
}
export interface UniteBesoin {
  exces: number // € de stock au-dessus du maximum
  ub: string; univ: string; r: Rayon; refs: number; jam: number; ca: number; marge: number; cj: number; pr: number; pc: number; ec: number
  st: 'trop' | 'peu' | 'ok'; local: boolean; vise?: number; zone?: string; L: Produit[]
}
export interface Fut { key: string; nom: string; stk: number; L: number }
export interface StyleFut { s: string; n: string; stk: number; lit: number; p30: number; tampon: number; L: Fut[] }
export interface Entree { ub: string; univ: string; r: Rayon; gc?: boolean; c: RefCoeur; q: number; cu: number; cout: number }
export interface Plan { V: Produit[]; G: Produit[]; X: Produit[]; places?: Produit[]; absents?: Entree[]; libres?: number; aj: Entree[]; mix: number; mixG: number }
// Une zone du magasin (sol, crémaillère, meubles) : place prise et disponible, invendus, et signal pour l'agrandir ou la réduire
export interface ZonePlace { z: string; n: number; cap: number; dort: number; dortVal: number; vite: number; entrer: number; sortir: number; sens: '' | 'ouvrir' | 'reduire'; de: number }
export interface Analyse {
  juge: (p: Produit) => boolean // un mois de ventes au moins, produit pas récent : on peut proposer
  sur: (p: Produit) => boolean // assez de mois de ventes pour sa famille ; sinon la proposition est à confirmer
  place: ZonePlace[]
  prix: (p: Produit) => number // prix de vente, estimé pour un produit jamais vendu
  P: Produit[]; ubs: UniteBesoin[]; un: Record<string, { refs: number; ca: number; val: number }>; futs: StyleFut[]
  mega: { stk: number; L: number }; jours: number; auj: number; sais: Record<string, number[]>; plan: Plan
  C: { L: Bascule[]; liste: RefCoeur[]; parUb: Record<string, RefCoeur[]>; ca: number; caC: number; refs: number; refsC: number; maj: string }
  // Déstockage du mois, posé par l'app avant les actions et la commande
  dst?: Set<string>
  dest?: { p: { nom: string; key: string }; q: number; lib: number; a: string }[]
}
export type Photo = { deb: number; fin: number; q: Record<string, [number, number]> }
export interface Suivi { d: number; ph: string; nom: string; ub: string; univ: string; eq: string; eqN: string }
export interface Reglages {
  region: string; deb: Date; fin: Date; auj: Date; phk: string
  [reglage: string]: unknown
}
export interface LigneBesoin { p: Produit; q: number; qt: number; cout: number; f: number; sec: number; lot: number; direct: boolean; tp?: number }
export interface Besoin {
  n: number; l: LigneBesoin[]; plus: LigneBesoin[]
  pool: { n: string; f: number; stk: number; tampon: number; q: number; cu: number }[]
  fu: { o: StyleFut; f: number; q: number; cu: number }[]
  vente: number; cen: number; tamp: number; reste: number; dir: number
}
export interface Verdict { k: 'ok' | 'allonge' | 'saute' | 'sous'; B: Besoin; W: { perte: number; sem: number; T: { n: string; e: number }[] }; seuil: number; next: number | null }
export interface Action {
  id: string; e: number; ic: string; t: string; d: string; g: string; go: 'cmd' | 'gamme' | 'suivi'
  l: { n: string; t: string; key?: string; promo?: number }[]
}
export interface Destock { p: Produit; q: number; jam: boolean; mois: number | null; lib: number; a: string; x: number; prix: number | null; plancher: number; sort: boolean; tard: boolean }
export interface PlaceSol { ub: string; n: number; vise: number; d: number; pr: number; pc: number; plus: { p: Produit; n: number }[]; ret: Produit[] }
export interface Poste { ca: number; m: number; n: number; base: number; ok?: number }
export interface Simulation { swap: Poste; place: Poste; stop: Poste; ub: Record<string, { ca: number; m: number }>; tot: { ca: number; m: number }; an: { ca: number; m: number } }
export interface FamilleTreso { u: string; st: number; ut: number; ps: number; pc: number; j: number; ju: number; d: number }
export interface FamilleVolume { u: string; q0: number; q1: number; vj: number; e0: number; e1: number; n0: number; n1: number }
export interface Tresorerie { l: FamilleTreso[]; vol: FamilleVolume[]; st: number; ut: number; mi: number }
export interface GroupeMesure { ks: string[]; eq: string; ub: string; j: number; perdu: number; repris: number; ubA: number; ubR: number; d: number }
export interface Mesure { G: GroupeMesure[]; pe: number; re: number; taux: number | null; se: number; j: number; sur: boolean; pb: string[] }

declare const E: {
  nz: (s: unknown) => string
  RAYONS: Rayons
  SAISONS: Record<string, [string, number[]]>
  REGIONS: Record<string, RegExp | null>
  detail: (ub: string, nom: string, code?: string) => string
  vin: (nom: string) => string
  seuils: (ub: string, nom: string) => number[] // vide : tous prix
  niveau: (ub: string, nom: string, prix: number) => number // 0 entrée, 1 milieu, 2 haut de gamme, 3 tous prix, 4 grands crus
  GRAND_CRU: number
  prixDe: (P: Produit[]) => (p: Produit) => number
  enRayon: (a: Analyse, un: string) => Produit[]
  UNIV: Record<string, Rayon[]>
  VOL: Record<NiveauVolume, Record<Exclude<Rayon, 'cof'>, [number, number]>>
  VIE: Record<string, [string, number]>
  FAMILLES: Record<string, string>
  aJuger: (famille: string, r: { stock: Record<string, number> }) => number
  STOCK: Record<string, number>
  classer: (p: { key?: string; code: string; nom: string; cat?: string; sc?: string }, dico: Record<string, string>, over?: Record<string, string>) => { ub: string | null }
  universOf: (ub: string) => string
  fine: (ub: string, nom: string) => string
  lire: (lignes: unknown[][]) => Lecture
  analyser: (d: { stock: LigneStock[]; cave: LigneVente[]; bar: LigneVente[]; dico: Record<string, string> }, r: Reglages) => Analyse
  coeur: (a: Analyse, ref: Coeur) => Analyse
  // À appeler avant treso, destock, projette, simule et actions : complète l'analyse en place
  plan: (a: Analyse, gardes: Record<string, { m: string; d: number }>) => Plan
  photo: (a: Analyse) => Photo
  entrees: (a: Analyse, aj: Entree[]) => void
  projette: (a: Analyse, parMois: number, mois: number[]) => Record<number, { refs: number; mix: number; reste: number; cdg: number; lib: number; rem: number }>
  destock: (a: Analyse) => Destock[]
  choixD: (l: Destock[], n: number) => Destock[]
  mesure: (a: Analyse, suivi: Record<string, Suivi>, photos: Record<string, Photo>) => Mesure
  besoin: (a: Analyse, jours: number) => Besoin
  verdict: (a: Analyse, jours: number) => Verdict
  actions: (a: Analyse) => Action[]
  simule: (a: Analyse, suivent: number, effetPlace: number) => Simulation
  treso: (a: Analyse) => Tresorerie
  sol: (a: Analyse, places: number) => { T: number; n: number; l: PlaceSol[]; refs: Produit[] } | null
  doubler: (a: Analyse) => { p: Produit; x: number; n: number }[]
}
export default E
