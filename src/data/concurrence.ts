// Analyse de la concurrence d'un magasin (Joseph, 08/12/2026), sur le modèle du marché extérieur. Elle remplace le bloc
// « Concurrents à 2 km » (OpenStreetMap, trop souvent sans réponse).
//
// Repérage : Annuaire des entreprises de l'État (gratuit, sans clé), dans le cercle du rayon, par codes d'activité :
// grande distribution (hypermarchés, supermarchés, supérettes), caves (commerce de détail de boissons) et bars (débits de
// boissons). Une cave dont le nom ou l'enseigne figure dans la liste des enseignes du réseau (My Beers, La Cervoiserie,
// La Vignery, Nicolas…) est une « cave en réseau », les autres des « caves indépendantes ». Chaque enseigne est aussi
// cherchée par son nom, quel que soit son code d'activité. Limite connue : une boutique dont l'enseigne n'est pas déclarée
// à l'INSEE sort sous le nom de sa société (ex. une SARL « Les 3 C ») ; l'équipe la renomme et la range à la main.
//
// Chiffre d'affaires, toujours marqué selon son origine (Joseph : 1, 2, 3) :
//   - saisi : corrigé à la main par l'équipe ;
//   - enseigne : cave en réseau ou chaîne de bars, CA moyen d'une boutique de l'enseigne, réglé par le Directeur
//     (jamais le CA du groupe) ;
//   - publié : comptes publics d'une entreprise qui n'a qu'un seul établissement ouvert ;
//   - estimé : effectif du site (milieu de la tranche INSEE) × CA moyen par salarié de la famille (repère réglable).
// Les événements des concurrents ne sont pas suivis : aucune source automatique fiable (choix de Joseph, 08/12/2026).
//
// Rangement : rubrique « concurrence » de suivi_magasins (0038), un objet { rayon, concurrents } par magasin ; l'ancienne
// forme (ajoutes, masques, notes, lus) est reprise à la lecture. Depuis 0070 (Joseph, 30/12/2026), le franchisé la lit
// par concurrence_franchise() et la tient par ecrire_concurrence(), sur ses magasins seulement.
// Repères du réseau : clé « concurrence_reperes » d'app_config, écrite par le Directeur.

import { API, TRANCHES, codesPostauxAutour, distance, lire } from './marcheExterieur'

export type Famille = 'gms' | 'independante' | 'reseau' | 'bar'
export const FAMILLES: { cle: Famille; libelle: string; pluriel: string }[] = [
  { cle: 'gms', libelle: 'Grande distribution', pluriel: 'Grande distribution' },
  { cle: 'independante', libelle: 'Cave indépendante', pluriel: 'Caves indépendantes' },
  { cle: 'reseau', libelle: 'Cave en réseau', pluriel: 'Caves en réseau' },
  { cle: 'bar', libelle: 'Bar', pluriel: 'Bars' },
]
export const libelleFamille = (f: Famille) => FAMILLES.find((x) => x.cle === f)?.libelle ?? 'Cave indépendante'

// Codes d'activité (NAF) cherchés par famille ; les caves en réseau sortent des caves par leur nom
export const NAF_CONCURRENCE: Record<'gms' | 'cave' | 'bar', Record<string, string>> = {
  gms: { '47.11F': 'Hypermarché', '47.11D': 'Supermarché', '47.11C': 'Supérette' },
  cave: { '47.25Z': 'Cave, commerce de boissons' },
  bar: { '56.30Z': 'Bar, débit de boissons' },
}

// Critères de menace, notés de 1 (faible) à 5 (forte) ; la proximité se calcule depuis la distance
export type Critere = 'prix' | 'gamme' | 'animation' | 'surPlace' | 'notoriete'
export const CRITERES: { cle: Critere; libelle: string; question: string }[] = [
  { cle: 'prix', libelle: 'Prix', question: 'Moins cher que nous sur les mêmes produits' },
  { cle: 'gamme', libelle: 'Gamme', question: 'Largeur et qualité de l’offre vins, bières, spiritueux' },
  { cle: 'animation', libelle: 'Animation', question: 'Dégustations, soirées, événements réguliers' },
  { cle: 'surPlace', libelle: 'Consommation sur place', question: 'Bar, terrasse, ambiance : prend nos clients du bar' },
  { cle: 'notoriete', libelle: 'Notoriété', question: 'Connu, fréquenté, bien noté par les clients' },
]

export interface Concurrent {
  id: string
  nom: string
  famille: Famille
  enseigne: string // enseigne du réseau reconnue, vide sinon
  activite: string
  adresse: string
  distance: number | null // mètres
  siren: string
  source: 'annuaire' | 'saisie'
  tranche: string // tranche d'effectif INSEE du site, vide si non publiée
  caPublie: { montant: number; annee: string } | null // comptes publics d'une entreprise à un seul établissement
  caSaisi: number | null // € HT par an, corrigé à la main
  complementaire: boolean // un bar qui amène des clients plutôt qu'il n'en prend (bar de nuit : before chez V and B)
  notes: Partial<Record<Critere, number>>
  remarque: string
  par: string
  le: string
  releves: Releve[] // relevés de prix (Joseph, 10/12/2026)
}
// Relevé de prix chez un concurrent : prix TTC en rayon, le sien et celui de V and B le même jour
export interface Releve {
  id: string
  ref: string // produit du panier de référence, vide pour un produit libre
  produit: string // libellé au moment du relevé
  prix: number // € TTC chez le concurrent
  prixVandB: number | null // € TTC chez V and B
  promo: boolean // prix promotionnel : affiché, jamais compté dans l'indice
  le: string
  par: string
}
export interface AnalyseConcurrence { rayon: number; concurrents: Concurrent[] }
export const RAYONS = [2, 5, 10]
export const analyseVide = (): AnalyseConcurrence => ({ rayon: 5, concurrents: [] })

// Repères du réseau, réglés par le Directeur : CA moyen par salarié de chaque famille (estimations) et enseignes connues
// source : d'où vient le CA moyen proposé (vide dès que le Directeur le corrige).
export interface Enseigne { nom: string; famille: Famille; caMoyen: number | null; source?: string } // CA moyen d'une boutique, € HT
// retirees : enseignes proposées par défaut que le Directeur a retirées, pour qu'elles ne reviennent pas
export interface Reperes { caParSalarie: Record<Famille, number>; enseignes: Enseigne[]; retirees?: string[]; panier: ProduitPanier[] }
// Panier de référence : les produits à relever partout, fixés par le Directeur pour comparer les magasins entre eux. Rangé
// par univers (Joseph, 11/12/2026) : la cave, le bar (surtout la pression) et l'extérieur (le fût de 30 l le moins cher).
// prixConseille : prix de vente conseillé V and B (€ TTC), prérempli dans un relevé quand le magasin n'a pas encore de prix
// connu. Un prix conseillé, jamais imposé : le franchisé reste libre de ses prix de revente.
export type UniversPanier = 'cave' | 'bar' | 'exterieur'
export const UNIVERS_PANIER: { cle: UniversPanier; libelle: string }[] = [
  { cle: 'cave', libelle: 'Cave' }, { cle: 'bar', libelle: 'Bar' }, { cle: 'exterieur', libelle: 'Extérieur' },
]
export const MAX_PRODUITS_UNIVERS = 15
export interface ProduitPanier { id: string; libelle: string; univers: UniversPanier; prixConseille: number | null }
// Proposition de départ, à préciser par le Directeur (marque et format exacts de la référence suivie)
export const PANIER_DEFAUT: ProduitPanier[] = ([
  ['champagne', 'Champagne brut de grande marque 75 cl', 'cave'], ['cremant', 'Crémant brut 75 cl', 'cave'], ['rose', 'Rosé de Provence AOP 75 cl', 'cave'],
  ['bordeaux', 'Bordeaux rouge AOC 75 cl', 'cave'], ['blanc', 'Vin blanc sec de Loire 75 cl', 'cave'], ['whisky', 'Whisky écossais blended 70 cl', 'cave'],
  ['whisky12', 'Whisky single malt 12 ans 70 cl', 'cave'], ['rhum', 'Rhum ambré 70 cl', 'cave'], ['gin', 'Gin 70 cl', 'cave'], ['pastis', 'Pastis 1 l', 'cave'],
  ['biere-belge', 'Bière blonde belge 33 cl', 'cave'], ['ipa', 'Bière IPA artisanale 33 cl', 'cave'],
  ['demi-blonde', 'Demi de bière blonde pression 25 cl', 'bar'], ['pinte-blonde', 'Pinte de bière blonde pression 50 cl', 'bar'],
  ['pinte-speciale', 'Pinte de bière spéciale pression 50 cl', 'bar'], ['verre-vin', 'Verre de vin rouge 12 cl', 'bar'],
  ['fut-30', 'Fût de bière 30 l, le moins cher', 'exterieur'],
] as [string, string, UniversPanier][]).map(([id, libelle, univers]) => ({ id, libelle, univers, prixConseille: null }))
// Le panier rangé par univers, dans l'ordre Cave, Bar, Extérieur ; un univers vide n'apparaît pas
export const panierParUnivers = (panier: ProduitPanier[]) => UNIVERS_PANIER.map((u) => ({ univers: u.cle, libelle: u.libelle, produits: panier.filter((p) => p.univers === u.cle) })).filter((g) => g.produits.length)
export const libelleUnivers = (u: UniversPanier) => UNIVERS_PANIER.find((x) => x.cle === u)?.libelle ?? 'Cave'

// Enseignes proposées et CA moyen d'une boutique (recherche du 08/12/2026). Aucune enseigne ne publie de CA moyen constaté
// par boutique : « annoncé » = CA potentiel affiché par l'enseigne pour un franchisé (souvent optimiste), « estimation » =
// CA de la société ou du réseau divisé par le nombre de boutiques. Le Directeur corrige s'il a mieux.
const TLF = 'Toute la Franchise'
export const ENSEIGNES_DEFAUT: Enseigne[] = [
  // Caves et caves-bars en réseau
  { nom: 'My Beers', famille: 'reseau', caMoyen: 1200000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), 50 boutiques` },
  { nom: 'La Cervoiserie', famille: 'reseau', caMoyen: 700000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), une quarantaine de sites` },
  { nom: 'Orge & Houblon', famille: 'reseau', caMoyen: 340000, source: `Annoncé : 280 à 400 k€ après 2 ans (${TLF}, 2024), plus de 85 sites` },
  { nom: 'Nicolas', famille: 'reseau', caMoyen: 540000, source: 'Estimation : près de 300 M€ pour 558 boutiques dont 478 en France (presse, octobre 2025)' },
  { nom: 'Inter Caves', famille: 'reseau', caMoyen: 560000, source: `Moyenne annoncée 670 k€ TTC par magasin, ramenée en HT (${TLF}, 2023), 85 caves` },
  { nom: 'Le Repaire de Bacchus', famille: 'reseau', caMoyen: 410000, source: 'Estimation : comptes 2024 de la société, 15,9 M€ pour 39 caves' },
  { nom: 'Nysa', famille: 'reseau', caMoyen: 320000, source: 'Estimation : environ 20 M€ pour 62 boutiques (Mapa, année non précisée)' },
  { nom: 'Cavavin', famille: 'reseau', caMoyen: 300000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), 170 caves` },
  { nom: 'La Vignery', famille: 'reseau', caMoyen: 1500000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), 23 grandes caves` },
  { nom: 'Le Comptoir Irlandais', famille: 'reseau', caMoyen: 400000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), 42 magasins` },
  // Bars à bières en réseau
  { nom: 'Chope et Compagnie', famille: 'bar', caMoyen: 500000, source: 'Estimation par analogie avec les bars à bières comparables : aucun chiffre publié (une trentaine de bars, 2026)' },
  { nom: 'Beer’s Corner', famille: 'bar', caMoyen: 500000, source: `Annoncé : CA potentiel après 2 ans (${TLF}, 2025), 11 bars` },
  { nom: 'Beer O’Clock', famille: 'bar', caMoyen: 400000, source: `Annoncé : objectif de CA (${TLF}, 2025), 7 bars` },
  { nom: 'Beers & Co', famille: 'bar', caMoyen: 2200000, source: `Annoncé : CA potentiel après 2 ans, brasserie avec restauration (${TLF}, 2025), 9 établissements` },
]
// Autres écritures d'une enseigne, lues à l'INSEE ou dans d'anciennes saisies
const AUTRES_NOMS: Record<string, string[]> = {
  'inter caves': ['Intercaves'], 'la vignery': ['La Vignerie'], 'beer s corner': ['Beers Corner'], 'beer o clock': ['Beer Oclock'],
  'chope et compagnie': ['Chope & Compagnie', 'Chope & Cie'], 'orge houblon': ['Orge et Houblon'], 'nicolas': ['Maison Nicolas'],
}
export const REPERES_DEFAUT: Reperes = {
  caParSalarie: { gms: 250000, independante: 200000, reseau: 200000, bar: 130000 },
  enseignes: ENSEIGNES_DEFAUT,
  retirees: [],
  panier: PANIER_DEFAUT,
}

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const positif = (v: unknown) => { const n = nombre(v); return n !== null && n >= 0 ? Math.round(n) : null }
const estFamille = (v: unknown): v is Famille => FAMILLES.some((f) => f.cle === v)
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const nomsDe = (nom: string) => [nom, ...(AUTRES_NOMS[simple(nom)] ?? [])]
// L'enseigne par défaut qui correspond à un nom saisi (y compris sous une autre écriture), s'il y en a une
export const enseigneDefautDe = (nom: string) => ENSEIGNES_DEFAUT.find((d) => nomsDe(d.nom).some((n) => simple(n) === simple(nom)))

// Les repères enregistrés gardent la main : une enseigne saisie ou corrigée par le Directeur n'est jamais écrasée. Les
// enseignes proposées depuis s'ajoutent (sauf celles qu'il a retirées), un CA laissé vide reprend le chiffre proposé, et
// une ancienne écriture (« La Vignerie », « Intercaves ») prend le nom de l'enseigne.
export function normaliserReperes(v: unknown): Reperes {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}
  const c = o.caParSalarie && typeof o.caParSalarie === 'object' ? o.caParSalarie as Record<string, unknown> : {}
  const caParSalarie = { ...REPERES_DEFAUT.caParSalarie }
  for (const f of FAMILLES) { const n = positif(c[f.cle]); if (n) caParSalarie[f.cle] = n }
  const panier = normaliserPanier(o.panier)
  if (!Array.isArray(o.enseignes)) return { caParSalarie, enseignes: ENSEIGNES_DEFAUT.map((e) => ({ ...e })), retirees: [], panier }
  const retirees = Array.isArray(o.retirees) ? o.retirees.map((x) => texte(x, 80)).filter(Boolean) : []
  const vus = new Set<string>()
  const enseignes: Enseigne[] = o.enseignes.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .flatMap((x): Enseigne[] => {
      const saisi = texte(x.nom, 80)
      if (!saisi) return []
      const d = enseigneDefautDe(saisi)
      const nom = d?.nom ?? saisi
      if (vus.has(simple(nom))) return []
      vus.add(simple(nom))
      const famille = estFamille(x.famille) ? x.famille : d?.famille ?? 'reseau'
      const caMoyen = positif(x.caMoyen) || null
      const source = texte(x.source, 200)
      if (caMoyen) return [{ nom, famille, caMoyen, ...(source ? { source } : {}) }]
      return [d?.caMoyen ? { nom, famille, caMoyen: d.caMoyen, source: d.source } : { nom, famille, caMoyen: null }]
    })
  const ecartees = new Set(retirees.map(simple))
  for (const d of ENSEIGNES_DEFAUT) if (!vus.has(simple(d.nom)) && !nomsDe(d.nom).some((n) => ecartees.has(simple(n)))) enseignes.push({ ...d })
  return { caParSalarie, enseignes, retirees, panier }
}
// Panier jamais enregistré : la proposition de départ ; enregistré (même vide) : celui du Directeur. Un produit enregistré
// avant le rangement par univers est un produit de cave (le panier du 10/12 n'avait que la cave).
const estUnivers = (v: unknown): v is UniversPanier => UNIVERS_PANIER.some((u) => u.cle === v)
function normaliserPanier(v: unknown): ProduitPanier[] {
  if (!Array.isArray(v)) return PANIER_DEFAUT.map((p) => ({ ...p }))
  const vus = new Set<string>()
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x): ProduitPanier => ({ id: texte(x.id, 40), libelle: texte(x.libelle, 120), univers: estUnivers(x.univers) ? x.univers : 'cave', prixConseille: prix(x.prixConseille) }))
    .filter((p) => p.id && p.libelle && !vus.has(p.id) && (vus.add(p.id), true))
}
const prix = (v: unknown) => { const n = nombre(v); return n !== null && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null }
function normaliserReleves(v: unknown): Releve[] {
  if (!Array.isArray(v)) return []
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').flatMap((x): Releve[] => {
    const id = texte(x.id, 60), produit = texte(x.produit, 120), p = prix(x.prix), le = texte(x.le, 10)
    if (!id || !produit || p === null || !/^\d{4}-\d{2}-\d{2}$/.test(le)) return []
    return [{ id, ref: texte(x.ref, 40), produit, prix: p, prixVandB: prix(x.prixVandB), promo: x.promo === true, le, par: texte(x.par, 80) }]
  })
}

function normaliserConcurrent(x: Record<string, unknown>): Concurrent | null {
  const id = texte(x.id, 60), nom = texte(x.nom, 160)
  if (!id || !nom) return null
  const n = x.notes && typeof x.notes === 'object' && !Array.isArray(x.notes) ? x.notes as Record<string, unknown> : {}
  const notes: Partial<Record<Critere, number>> = {}
  for (const { cle } of CRITERES) { const v = nombre(n[cle]); if (v !== null && v >= 1 && v <= 5) notes[cle] = Math.round(v) }
  const p = x.caPublie && typeof x.caPublie === 'object' ? x.caPublie as Record<string, unknown> : null
  const montant = positif(p?.montant)
  return {
    id, nom, famille: estFamille(x.famille) ? x.famille : 'independante', enseigne: texte(x.enseigne, 80), activite: texte(x.activite, 120),
    adresse: texte(x.adresse, 200), distance: positif(x.distance), siren: texte(x.siren, 14), source: x.source === 'annuaire' ? 'annuaire' : 'saisie',
    tranche: TRANCHES[texte(x.tranche, 2)] ? texte(x.tranche, 2) : '', caPublie: montant ? { montant, annee: texte(p?.annee, 4) } : null,
    caSaisi: positif(x.caSaisi), complementaire: x.complementaire === true, notes, remarque: texte(x.remarque, 500), par: texte(x.par, 80), le: texte(x.le, 10),
    releves: normaliserReleves(x.releves),
  }
}
export function normaliserAnalyse(v: unknown): AnalyseConcurrence | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const rayon = nombre(o.rayon)
  const brut = Array.isArray(o.concurrents) ? o.concurrents : []
  // Ancienne forme (bloc « Concurrents à 2 km ») : les concurrents ajoutés à la main sont repris, le reste est oublié
  const anciens = Array.isArray(o.ajoutes) ? o.ajoutes.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ id: x.id, nom: x.nom, adresse: x.detail, remarque: x.note, par: x.par, le: x.le, famille: 'independante', source: 'saisie' })) : []
  const concurrents = [...brut, ...anciens].filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map(normaliserConcurrent).filter((c): c is Concurrent => !!c)
  if (!concurrents.length && rayon === null) return null
  return { rayon: rayon !== null && RAYONS.includes(rayon) ? rayon : 5, concurrents }
}
export function normaliserConcurrence(v: unknown): Record<string, AnalyseConcurrence> {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {}
  return Object.fromEntries(Object.entries(o).map(([m, a]) => [m, normaliserAnalyse(a)] as const).filter((e): e is [string, AnalyseConcurrence] => !!e[1]))
}

// ── Chiffre d'affaires ──────────────────────────────────────────────
// Effectif retenu pour l'estimation : milieu de la tranche du site ; un site sans salarié compte son seul gérant
const MILIEUX: Record<string, number> = { '00': 1, '01': 1.5, '02': 4, '03': 7.5, '11': 15, '12': 35, '21': 75, '22': 150, '31': 225, '32': 375, '41': 750, '42': 1500, '51': 3500, '52': 7500, '53': 10000 }
export type NatureCA = 'saisi' | 'enseigne' | 'publie' | 'estime'
export const LIBELLES_NATURE: Record<NatureCA, string> = { saisi: 'Saisi', enseigne: 'Moyenne de l’enseigne', publie: 'Publié', estime: 'Estimé' }
export const enseigneDe = (c: Pick<Concurrent, 'enseigne'>, r: Reperes) => (c.enseigne ? r.enseignes.find((e) => e.nom.toLowerCase() === c.enseigne.toLowerCase()) : undefined)
export function caConcurrent(c: Concurrent, r: Reperes): { montant: number; nature: NatureCA; detail: string } | null {
  if (c.caSaisi !== null) return { montant: c.caSaisi, nature: 'saisi', detail: 'corrigé à la main' }
  const e = enseigneDe(c, r)
  if (e?.caMoyen) return { montant: e.caMoyen, nature: 'enseigne', detail: `CA moyen d’une boutique ${e.nom}, pas celui du groupe` }
  if (c.caPublie) return { montant: c.caPublie.montant, nature: 'publie', detail: `comptes ${c.caPublie.annee}, un seul établissement` }
  const milieu = MILIEUX[c.tranche]
  if (milieu) {
    const ratio = r.caParSalarie[c.famille]
    return { montant: Math.round((milieu * ratio) / 1000) * 1000, nature: 'estime', detail: `${TRANCHES[c.tranche].libelle} sur le site × ${Math.round(ratio / 1000)} k€ par salarié` }
  }
  return null
}

// ── Menace ──────────────────────────────────────────────────────────
// Proximité : 5 à moins de 500 m, 4 à moins de 1 km, 3 à moins de 2 km, 2 à moins de 5 km, 1 au-delà
export const noteProximite = (d: number | null) => (d === null ? null : d < 500 ? 5 : d < 1000 ? 4 : d < 2000 ? 3 : d < 5000 ? 2 : 1)
// La note « prix » vient des relevés quand il y en a d'à jour, sinon de la note donnée à la main
// jour : date du jour, pour écarter les relevés trop anciens ; sans elle, tous les relevés comptent
export const notePrix = (c: Concurrent, jour?: string) => { const i = indicePrix(c, jour); return i ? noteDepuisEcart(i.ecart) : c.notes.prix ?? null }
const notesDe = (c: Concurrent, jour?: string) => CRITERES.map(({ cle }) => (cle === 'prix' ? notePrix(c, jour) : c.notes[cle] ?? null))
export const estNote = (c: Concurrent, jour?: string) => notesDe(c, jour).every((n) => typeof n === 'number')
export function scoreMenace(c: Concurrent, jour?: string): number | null {
  if (!estNote(c, jour)) return null
  const l = [...notesDe(c, jour), noteProximite(c.distance)].filter((x): x is number => x !== null)
  return l.reduce((s, x) => s + x, 0) / l.length
}
export type Niveau = 'forte' | 'moyenne' | 'faible' | 'complementaire' | 'a_noter'
export const NIVEAUX: Record<Niveau, { libelle: string; ton: 'rouge' | 'orange' | 'vert' | 'gris' }> = {
  forte: { libelle: 'Menace forte', ton: 'rouge' },
  moyenne: { libelle: 'À surveiller', ton: 'orange' },
  faible: { libelle: 'Menace faible', ton: 'vert' },
  complementaire: { libelle: 'Complémentaire', ton: 'vert' },
  a_noter: { libelle: 'À noter', ton: 'gris' },
}
export function niveau(c: Concurrent, jour?: string): Niveau {
  if (c.complementaire) return 'complementaire'
  const s = scoreMenace(c, jour)
  return s === null ? 'a_noter' : s >= 3.5 ? 'forte' : s >= 2.5 ? 'moyenne' : 'faible'
}
const rang: Record<Niveau, number> = { forte: 0, moyenne: 1, a_noter: 2, faible: 3, complementaire: 4 }
export const ordreMenace = (l: Concurrent[], jour?: string) => [...l].sort((a, b) => rang[niveau(a, jour)] - rang[niveau(b, jour)] || (scoreMenace(b, jour) ?? 0) - (scoreMenace(a, jour) ?? 0) || (a.distance ?? 1e9) - (b.distance ?? 1e9))

// ── Relevés de prix (Joseph, 10/12/2026) ────────────────────────────
// Écart du concurrent par rapport à V and B, en % : négatif = il est moins cher que nous
export const ecartReleve = (r: Pick<Releve, 'prix' | 'prixVandB'>) => (r.prixVandB ? ((r.prix - r.prixVandB) / r.prixVandB) * 100 : null)
// Rouge : moins cher que nous de plus de 5 % ; orange : un peu moins cher ; vert : au même prix ou plus cher
export const tonEcart = (e: number): 'rouge' | 'orange' | 'vert' => (e <= -5 ? 'rouge' : e < 0 ? 'orange' : 'vert')
export const libelleEcart = (e: number) => `${e > 0 ? '+' : e < 0 ? '−' : ''}${Math.abs(e).toFixed(1).replace('.', ',').replace(',0', '')} %`
export const libellePrix = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
// Un relevé de plus de 6 mois est à refaire : grisé, et hors de l'indice
export const AGE_RELEVE_JOURS = 183
export const aRefaire = (r: Pick<Releve, 'le'>, jour: string) => (Date.parse(jour) - Date.parse(r.le)) / 86400000 > AGE_RELEVE_JOURS
export const cleProduit = (r: Pick<Releve, 'ref' | 'produit'>) => r.ref || `libre:${simple(r.produit)}`
// Le dernier relevé de chaque produit chez ce concurrent
export function derniersReleves(c: Pick<Concurrent, 'releves'>): Releve[] {
  const m = new Map<string, Releve>()
  for (const r of c.releves) { const k = cleProduit(r), d = m.get(k); if (!d || r.le > d.le || (r.le === d.le && r.id > d.id)) m.set(k, r) }
  return [...m.values()]
}
const compte = (r: Releve, jour?: string) => !r.promo && r.prixVandB !== null && !(jour && aRefaire(r, jour))
// Indice prix : écart moyen sur le dernier relevé de chaque produit, hors promotions et relevés à refaire
export function indicePrix(c: Pick<Concurrent, 'releves'>, jour?: string): { ecart: number; produits: number } | null {
  const l = derniersReleves(c).filter((r) => compte(r, jour)).map((r) => ecartReleve(r)!)
  return l.length ? { ecart: l.reduce((s, x) => s + x, 0) / l.length, produits: l.length } : null
}
// Note de menace « prix » : 5 s'il est moins cher de 10 % ou plus, 1 s'il est plus cher de 5 % ou plus
export const noteDepuisEcart = (e: number) => (e <= -10 ? 5 : e <= -5 ? 4 : e < 0 ? 3 : e < 5 ? 2 : 1)
// État des relevés d'un concurrent, pour la préparation de visite
export function etatReleves(c: Pick<Concurrent, 'releves'>, jour: string): { etat: 'jamais' | 'a_refaire' | 'a_jour'; dernier: string } {
  if (!c.releves.length) return { etat: 'jamais', dernier: '' }
  const dernier = c.releves.reduce((d, r) => (r.le > d ? r.le : d), '')
  return { etat: aRefaire({ le: dernier }, jour) ? 'a_refaire' : 'a_jour', dernier }
}
// Prix V and B à préremplir dans un relevé : le dernier connu dans le magasin, sinon le prix conseillé du panier
export const prixVandBPropose = (a: AnalyseConcurrence, p: Pick<ProduitPanier, 'id' | 'prixConseille'>) => dernierPrixVandB(a, p.id) ?? p.prixConseille
// Dernier prix V and B connu d'un produit dans le magasin (pour préremplir un relevé)
export function dernierPrixVandB(a: AnalyseConcurrence, cle: string): number | null {
  let d: Releve | null = null
  for (const c of a.concurrents) for (const r of c.releves) if (cleProduit(r) === cle && r.prixVandB !== null && (!d || r.le > d.le)) d = r
  return d?.prixVandB ?? null
}

// ── Repérage ────────────────────────────────────────────────────────
export interface Repere extends Omit<Concurrent, 'caSaisi' | 'complementaire' | 'notes' | 'remarque' | 'par' | 'le' | 'releves'> { conseil: string }
type Etab = { siret?: string; adresse?: string; latitude?: string | number | null; longitude?: string | number | null; activite_principale?: string; tranche_effectif_salarie?: string | null; liste_enseignes?: string[] | null; etat_administratif?: string }
type Resultat = { siren?: string; nom_complet?: string; nom_raison_sociale?: string; nombre_etablissements_ouverts?: number | null; activite_principale?: string; matching_etablissements?: Etab[]; siege?: Etab; finances?: Record<string, { ca?: number | null } | null> | null }

const estVandB = (nom: string) => /\bv\s*(and|&|et)\s*b\b/i.test(nom)
// Une enseigne est reconnue si elle figure dans les enseignes déclarées de l'établissement ou ouvre le nom de la société
// (forme juridique ôtée) : « MY BEERS ANNECY » oui, « BAR CHEZ NICOLAS » non.
const sansForme = (s: string) => simple(s).replace(/^(?:(?:sarl|sas|sasu|eurl|sa|snc|sci|ste|societe|ets|etablissements)\s+)+/, '')
export const enseigneReconnue = (enseignes: string[], societe: string, r: Reperes) => r.enseignes.find((e) => nomsDe(e.nom).some((nom) => {
  const n = simple(nom)
  return !!n && (enseignes.some((x) => ` ${simple(x)} `.includes(` ${n} `)) || ` ${sansForme(societe)} `.startsWith(` ${n} `))
}))
const majuscules = (s: string) => s.toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
const nombreOuNul = (v: unknown) => (v === null || v === undefined || v === '' ? NaN : Number(v))
function dernierCA(f: Resultat['finances']) {
  const annees = Object.entries(f ?? {}).filter(([a, v]) => /^\d{4}$/.test(a) && typeof v?.ca === 'number' && v.ca > 0).sort(([a], [b]) => b.localeCompare(a))
  return annees.length ? { montant: Math.round(annees[0][1]!.ca as number), annee: annees[0][0] } : null
}
const libelleNaf = (code: string) => NAF_CONCURRENCE.gms[code] ?? NAF_CONCURRENCE.cave[code] ?? NAF_CONCURRENCE.bar[code] ?? AUTRES_NAF[code] ?? ''
const AUTRES_NAF: Record<string, string> = { '46.34Z': 'Commerce de gros de boissons', '47.29Z': 'Épicerie spécialisée', '11.05Z': 'Brasserie' }

export function lireConcurrents(j: { results?: Resultat[] }, depuis: { lat: number; lon: number }, rayonM: number, r: Reperes): Repere[] {
  return (j.results ?? []).flatMap((x) => {
    const base = x.nom_complet || x.nom_raison_sociale || ''
    if (!base) return []
    const unSite = x.nombre_etablissements_ouverts === 1
    return (x.matching_etablissements?.length ? x.matching_etablissements : x.siege ? [x.siege] : [])
      .filter((e) => e.etat_administratif !== 'F')
      .map((e) => ({ e, lat: nombreOuNul(e.latitude), lon: nombreOuNul(e.longitude) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
      .map((p) => ({ ...p, d: distance(depuis, p) }))
      .filter((p) => p.d <= rayonM)
      .flatMap(({ e, d }): Repere[] => {
        const enseigneLue = e.liste_enseignes?.find(Boolean) ?? ''
        const nom = majuscules(enseigneLue && !base.toLowerCase().includes(enseigneLue.toLowerCase()) ? `${enseigneLue} (${base})` : base).slice(0, 160)
        if (estVandB(nom)) return []
        const naf = e.activite_principale || x.activite_principale || ''
        const connue = enseigneReconnue(e.liste_enseignes ?? [], base, r)
        // Une enseigne du réseau garde sa famille même déclarée en bar (une Cervoiserie est une cave avec bar, comme nous)
        const famille: Famille = naf in NAF_CONCURRENCE.gms ? 'gms' : connue ? connue.famille : naf in NAF_CONCURRENCE.bar ? 'bar' : 'independante'
        const tranche = TRANCHES[e.tranche_effectif_salarie ?? ''] ? e.tranche_effectif_salarie! : ''
        const caPublie = unSite ? dernierCA(x.finances) : null
        const conseil = d < 1000 && famille !== 'bar' ? 'À moins de 1 km' : famille === 'reseau' ? 'Cave en réseau' : ''
        return [{ id: `siret/${e.siret ?? x.siren}`, nom, famille, enseigne: connue?.nom ?? '', activite: libelleNaf(naf), adresse: majuscules(e.adresse ?? '').slice(0, 200), distance: Math.round(d), siren: x.siren ?? '', source: 'annuaire', tranche, caPublie, conseil }]
      })
  })
}

// Recherche autour du point (et non plus par codes postaux) : seuls les établissements du cercle reviennent, ce qui évite
// qu'une ville dense dépasse les pages lues et qu'un voisin direct passe à la trappe (Castres, 08/12/2026).
export const PROCHE = 'https://recherche-entreprises.api.gouv.fr/near_point'
// Un appel par code d'activité, plus sûr qu'une liste de codes sur cette recherche
export function requeteConcurrence(naf: string, lat: number, lon: number, rayonKm: number, page: number) {
  return `${PROCHE}?lat=${lat.toFixed(5)}&long=${lon.toFixed(5)}&radius=${rayonKm}&activite_principale=${naf}&etat_administratif=A&limite_matching_etablissements=20&per_page=25&page=${page}`
}
// Recherche par nom de chaque enseigne du réseau, quel que soit son code d'activité : une Cervoiserie ou un My Beers
// déclaré en bar, en commerce de gros ou en épicerie ne sortait pas de la recherche des caves.
export function requeteEnseigne(nom: string, codesPostaux: string[]) {
  return `${API}?q=${encodeURIComponent(nom)}&code_postal=${codesPostaux.join(',')}&etat_administratif=A&limite_matching_etablissements=20&per_page=25&page=1`
}

// L'Annuaire limite le nombre d'appels par seconde : trois appels à la fois au plus, un second essai après un refus,
// pour qu'une page refusée ne fasse plus disparaître ses concurrents sans bruit.
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))
function file(max: number) {
  let actifs = 0
  const attente: (() => void)[] = []
  return async <T>(f: () => Promise<T>): Promise<T> => {
    if (actifs >= max) await new Promise<void>((r) => attente.push(r))
    actifs++
    try { return await f() } finally { actifs--; attente.shift()?.() }
  }
}
async function lireAvecEssai<T>(url: string): Promise<T> {
  try { return await lire<T>(url) } catch { await attendre(1200); return lire<T>(url) }
}

const PAGES_MAX = 10
type Page = { results?: Resultat[]; total_pages?: number }
async function chercherCode(naf: string, lat: number, lon: number, rayonKm: number, r: Reperes, appel: ReturnType<typeof file>) {
  const j1 = await appel(() => lireAvecEssai<Page>(requeteConcurrence(naf, lat, lon, rayonKm, 1)))
  const n = Math.min(PAGES_MAX, j1.total_pages ?? 1)
  const suite = await Promise.allSettled(Array.from({ length: n - 1 }, (_, i) => appel(() => lireAvecEssai<Page>(requeteConcurrence(naf, lat, lon, rayonKm, i + 2)))))
  const pages = [j1, ...suite.flatMap((l) => (l.status === 'fulfilled' ? [l.value] : []))]
  return pages.flatMap((j) => lireConcurrents(j, { lat, lon }, rayonKm * 1000, r))
}
async function chercherEnseignes(lat: number, lon: number, rayonKm: number, r: Reperes, appel: ReturnType<typeof file>) {
  const codes = await codesPostauxAutour(lat, lon, rayonKm)
  const lus = await Promise.allSettled(r.enseignes.filter((e) => e.nom.trim()).map((e) => appel(() => lireAvecEssai<Page>(requeteEnseigne(e.nom, codes)))))
  // Seuls les établissements qui portent vraiment l'enseigne et vendent des boissons sont gardés (la recherche ratisse large)
  return lus.flatMap((l) => (l.status === 'fulfilled' ? lireConcurrents(l.value, { lat, lon }, rayonKm * 1000, r) : [])).filter((c) => c.enseigne && c.activite && c.famille !== 'gms')
}
// Les recherches par activité (grande distribution, caves, bars) et celle des enseignes ; un échec n'empêche pas les autres
export async function chercherConcurrents(lat: number, lon: number, rayonKm: number, r: Reperes): Promise<{ liste: Repere[]; echecs: number }> {
  const appel = file(3)
  const codes = (['gms', 'cave', 'bar'] as const).flatMap((g) => Object.keys(NAF_CONCURRENCE[g]))
  const lus = await Promise.allSettled([...codes.map((c) => chercherCode(c, lat, lon, rayonKm, r, appel)), chercherEnseignes(lat, lon, rayonKm, r, appel)])
  const vus = new Set<string>()
  // Une même boutique trouvée deux fois : la version qui reconnaît l'enseigne l'emporte
  const tous = lus.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])).sort((a, b) => Number(!!b.enseigne) - Number(!!a.enseigne))
  const liste = tous.filter((c) => !vus.has(c.id) && (vus.add(c.id), true)).sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
  const echecs = lus.slice(0, codes.length).filter((l) => l.status === 'rejected').length
  if (echecs === codes.length) throw new Error('annuaire')
  return { liste, echecs }
}

export const concurrentDepuis = (x: Repere, par: string, le: string): Concurrent => {
  const { conseil: _c, ...reste } = x
  void _c
  return { ...reste, caSaisi: null, complementaire: false, notes: {}, remarque: '', par, le, releves: [] }
}
export const nouvelId = () => `k_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const libelleDistance = (d: number | null) => (d === null ? '' : d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`)
export const libelleMontant = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(n / 1000).toLocaleString('fr-FR')} k€`)

// ── Vue réseau ──────────────────────────────────────────────────────
export interface Exposition { magasin: string; suivis: number; fortes: number; plusProche: number | null; caConcurrent: number }
export function expositions(analyses: Record<string, AnalyseConcurrence>, magasins: string[], r: Reperes, jour?: string): Exposition[] {
  return magasins.map((magasin) => {
    const l = (analyses[magasin]?.concurrents ?? []).filter((c) => !c.complementaire)
    const d = l.map((c) => c.distance).filter((x): x is number => x !== null)
    return { magasin, suivis: l.length, fortes: l.filter((c) => niveau(c, jour) === 'forte').length, plusProche: d.length ? Math.min(...d) : null, caConcurrent: l.reduce((s, c) => s + (caConcurrent(c, r)?.montant ?? 0), 0) }
  }).filter((e) => e.suivis > 0).sort((a, b) => b.fortes - a.fortes || (a.plusProche ?? 1e9) - (b.plusProche ?? 1e9))
}
export interface PresenceEnseigne { nom: string; famille: Famille; magasins: string[] }
export function presences(analyses: Record<string, AnalyseConcurrence>, magasins: string[]): PresenceEnseigne[] {
  const m = new Map<string, PresenceEnseigne>()
  for (const magasin of magasins) {
    for (const c of analyses[magasin]?.concurrents ?? []) {
      if (!c.enseigne) continue
      const p = m.get(c.enseigne) ?? { nom: c.enseigne, famille: c.famille, magasins: [] }
      if (!p.magasins.includes(magasin)) p.magasins.push(magasin)
      m.set(c.enseigne, p)
    }
  }
  return [...m.values()].sort((a, b) => b.magasins.length - a.magasins.length || a.nom.localeCompare(b.nom, 'fr'))
}

// Écart de prix par enseigne (ou par famille pour les concurrents sans enseigne), sur les relevés à jour du réseau
const SANS_ENSEIGNE: Record<Famille, string> = { gms: 'Grande distribution', independante: 'Caves indépendantes', reseau: 'Autres caves en réseau', bar: 'Bars indépendants' }
export interface EcartEnseigne { nom: string; famille: Famille; ecart: number; releves: number; magasins: string[] }
export function ecartsParEnseigne(analyses: Record<string, AnalyseConcurrence>, magasins: string[], jour: string): EcartEnseigne[] {
  const m = new Map<string, { nom: string; famille: Famille; somme: number; releves: number; magasins: Set<string> }>()
  for (const magasin of magasins) {
    for (const c of analyses[magasin]?.concurrents ?? []) {
      const l = derniersReleves(c).filter((r) => compte(r, jour))
      if (!l.length) continue
      const nom = c.enseigne || SANS_ENSEIGNE[c.famille]
      const e = m.get(nom) ?? { nom, famille: c.famille, somme: 0, releves: 0, magasins: new Set<string>() }
      for (const r of l) { e.somme += ecartReleve(r)!; e.releves++ }
      e.magasins.add(magasin)
      m.set(nom, e)
    }
  }
  return [...m.values()].map((e) => ({ nom: e.nom, famille: e.famille, ecart: e.somme / e.releves, releves: e.releves, magasins: [...e.magasins] }))
    .sort((a, b) => a.ecart - b.ecart || b.releves - a.releves)
}
// Suivi du panier sur le réseau : pour chaque produit, les relevés à jour, ceux où un concurrent est moins cher, l'écart moyen,
// les magasins qui l'ont relevé et la date du dernier relevé (même ancien ou en promotion). Les produits jamais relevés restent.
export interface ProduitCompare { id: string; libelle: string; univers: UniversPanier; prixConseille: number | null; releves: number; plusCher: number; ecart: number | null; magasins: number; dernier: string }
export function suiviPanier(analyses: Record<string, AnalyseConcurrence>, magasins: string[], panier: ProduitPanier[], jour: string): ProduitCompare[] {
  return panier.map((p) => {
    let dernier = ''
    const ou = new Set<string>()
    const l: Releve[] = []
    for (const magasin of magasins) {
      for (const c of analyses[magasin]?.concurrents ?? []) {
        for (const r of derniersReleves(c)) {
          if (r.ref !== p.id) continue
          ou.add(magasin)
          if (r.le > dernier) dernier = r.le
          if (compte(r, jour)) l.push(r)
        }
      }
    }
    const e = l.map((r) => ecartReleve(r)!)
    return { id: p.id, libelle: p.libelle, univers: p.univers, prixConseille: p.prixConseille, releves: l.length, plusCher: e.filter((x) => x < 0).length, ecart: e.length ? e.reduce((s, x) => s + x, 0) / e.length : null, magasins: ou.size, dernier }
  })
}

// ── Prix des enseignes dans le réseau (Joseph, 30/12/2026) ─────────
// Relevés faits chez une enseigne connue (cave ou bar en réseau) par tous les magasins, renvoyés par releves_enseignes()
// (0070) sans rien qui désigne un magasin V and B : enseigne, famille, département du point de vente relevé, produit,
// prix TTC, promotion, date. Médiane des prix à jour (6 mois au plus), hors promotions, dans la région du magasin et en
// France. Les caves indépendantes et la grande distribution restent au magasin qui les suit.
export interface ReleveEnseigne { enseigne: string; famille: Famille; dep: string; ref: string; produit: string; prix: number; promo: boolean; le: string }
export function normaliserRelevesEnseignes(v: unknown): ReleveEnseigne[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((x) => {
    if (!x || typeof x !== 'object') return []
    const o = x as Record<string, unknown>
    const prix = Number(o.prix), le = String(o.le ?? ''), enseigne = String(o.enseigne ?? '').trim()
    if (!enseigne || !Number.isFinite(prix) || prix <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(le)) return []
    const famille = FAMILLES.some((f) => f.cle === o.famille) ? o.famille as Famille : 'reseau'
    return [{ enseigne, famille, dep: String(o.dep ?? '').trim().toUpperCase(), ref: String(o.ref ?? ''), produit: String(o.produit ?? '').slice(0, 120), prix, promo: o.promo === true, le }]
  })
}
// Régions administratives (2016), par département
const REGIONS: [string, string[]][] = [
  ['Auvergne-Rhône-Alpes', ['01', '03', '07', '15', '26', '38', '42', '43', '63', '69', '73', '74']],
  ['Bourgogne-Franche-Comté', ['21', '25', '39', '58', '70', '71', '89', '90']],
  ['Bretagne', ['22', '29', '35', '56']],
  ['Centre-Val de Loire', ['18', '28', '36', '37', '41', '45']],
  ['Corse', ['20', '2A', '2B']],
  ['Grand Est', ['08', '10', '51', '52', '54', '55', '57', '67', '68', '88']],
  ['Hauts-de-France', ['02', '59', '60', '62', '80']],
  ['Île-de-France', ['75', '77', '78', '91', '92', '93', '94', '95']],
  ['Normandie', ['14', '27', '50', '61', '76']],
  ['Nouvelle-Aquitaine', ['16', '17', '19', '23', '24', '33', '40', '47', '64', '79', '86', '87']],
  ['Occitanie', ['09', '11', '12', '30', '31', '32', '34', '46', '48', '65', '66', '81', '82']],
  ['Pays de la Loire', ['44', '49', '53', '72', '85']],
  ['Provence-Alpes-Côte d’Azur', ['04', '05', '06', '13', '83', '84']],
  ['Guadeloupe', ['971']], ['Martinique', ['972']], ['Guyane', ['973']], ['La Réunion', ['974']], ['Mayotte', ['976']],
]
const REGION_DU_DEPARTEMENT = new Map(REGIONS.flatMap(([r, ds]) => ds.map((d) => [d, r] as const)))
export const regionDe = (dep: string) => REGION_DU_DEPARTEMENT.get(dep.trim().toUpperCase().padStart(2, '0')) ?? ''

const mediane = (l: number[]) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 }
export interface Mesure { mediane: number; n: number }
export interface LignePrixEnseigne { cle: string; libelle: string; region: Mesure | null; france: Mesure; vandb: number | null }
// Enseignes relevées dans le réseau, les plus relevées d'abord ; celles que le magasin suit en tête
export function enseignesRelevees(releves: ReleveEnseigne[], suivies: string[]): { nom: string; n: number; suivie: boolean }[] {
  const n = new Map<string, number>()
  for (const r of releves) n.set(r.enseigne, (n.get(r.enseigne) ?? 0) + 1)
  const s = new Set(suivies.map((x) => x.toLowerCase()))
  return [...n.entries()].map(([nom, k]) => ({ nom, n: k, suivie: s.has(nom.toLowerCase()) }))
    .sort((a, b) => Number(b.suivie) - Number(a.suivie) || b.n - a.n || a.nom.localeCompare(b.nom, 'fr'))
}
// Une ligne par produit relevé chez l'enseigne : panier de référence d'abord, dans son ordre, puis les autres produits
export function prixEnseigne(releves: ReleveEnseigne[], enseigne: string, region: string, jour: string, reperes: Reperes, analyse: AnalyseConcurrence | null): LignePrixEnseigne[] {
  const lus = releves.filter((r) => r.enseigne.toLowerCase() === enseigne.toLowerCase() && !r.promo && !aRefaire(r, jour))
  const groupes = new Map<string, ReleveEnseigne[]>()
  for (const r of lus) { const k = cleProduit(r); groupes.set(k, [...(groupes.get(k) ?? []), r]) }
  const ordre = reperes.panier.map((p) => p.id)
  return [...groupes.entries()].map(([cle, l]) => {
    const ref = reperes.panier.find((p) => p.id === cle)
    const dansRegion = region ? l.filter((r) => regionDe(r.dep) === region).map((r) => r.prix) : []
    return {
      cle, libelle: ref?.libelle ?? [...l].sort((a, b) => b.le.localeCompare(a.le))[0].produit,
      region: dansRegion.length ? { mediane: mediane(dansRegion), n: dansRegion.length } : null,
      france: { mediane: mediane(l.map((r) => r.prix)), n: l.length },
      vandb: analyse ? dernierPrixVandB(analyse, cle) : null,
    }
  }).sort((a, b) => {
    const ia = ordre.indexOf(a.cle), ib = ordre.indexOf(b.cle)
    return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib) || a.libelle.localeCompare(b.libelle, 'fr')
  })
}
