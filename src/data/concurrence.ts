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
// Rangement : rubrique « concurrence » de suivi_magasins (0038, équipe seule, jamais renvoyée au franchisé), un objet
// { rayon, concurrents } par magasin ; l'ancienne forme (ajoutes, masques, notes, lus) est reprise à la lecture.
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
}
export interface AnalyseConcurrence { rayon: number; concurrents: Concurrent[] }
export const RAYONS = [2, 5, 10]
export const analyseVide = (): AnalyseConcurrence => ({ rayon: 5, concurrents: [] })

// Repères du réseau, réglés par le Directeur : CA moyen par salarié de chaque famille (estimations) et enseignes connues
// source : d'où vient le CA moyen proposé (vide dès que le Directeur le corrige).
export interface Enseigne { nom: string; famille: Famille; caMoyen: number | null; source?: string } // CA moyen d'une boutique, € HT
// retirees : enseignes proposées par défaut que le Directeur a retirées, pour qu'elles ne reviennent pas
export interface Reperes { caParSalarie: Record<Famille, number>; enseignes: Enseigne[]; retirees?: string[] }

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
  if (!Array.isArray(o.enseignes)) return { caParSalarie, enseignes: ENSEIGNES_DEFAUT.map((e) => ({ ...e })), retirees: [] }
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
  return { caParSalarie, enseignes, retirees }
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
  if (c.caSaisi !== null) return { montant: c.caSaisi, nature: 'saisi', detail: 'corrigé par l’équipe' }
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
export const estNote = (c: Concurrent) => CRITERES.every(({ cle }) => typeof c.notes[cle] === 'number')
export function scoreMenace(c: Concurrent): number | null {
  if (!estNote(c)) return null
  const l = [...CRITERES.map(({ cle }) => c.notes[cle]!), noteProximite(c.distance)].filter((x): x is number => x !== null)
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
export function niveau(c: Concurrent): Niveau {
  if (c.complementaire) return 'complementaire'
  const s = scoreMenace(c)
  return s === null ? 'a_noter' : s >= 3.5 ? 'forte' : s >= 2.5 ? 'moyenne' : 'faible'
}
const rang: Record<Niveau, number> = { forte: 0, moyenne: 1, a_noter: 2, faible: 3, complementaire: 4 }
export const ordreMenace = (l: Concurrent[]) => [...l].sort((a, b) => rang[niveau(a)] - rang[niveau(b)] || (scoreMenace(b) ?? 0) - (scoreMenace(a) ?? 0) || (a.distance ?? 1e9) - (b.distance ?? 1e9))

// ── Repérage ────────────────────────────────────────────────────────
export interface Repere extends Omit<Concurrent, 'caSaisi' | 'complementaire' | 'notes' | 'remarque' | 'par' | 'le'> { conseil: string }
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
  return { ...reste, caSaisi: null, complementaire: false, notes: {}, remarque: '', par, le }
}
export const nouvelId = () => `k_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const libelleDistance = (d: number | null) => (d === null ? '' : d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`)
export const libelleMontant = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(n / 1000).toLocaleString('fr-FR')} k€`)

// ── Vue réseau ──────────────────────────────────────────────────────
export interface Exposition { magasin: string; suivis: number; fortes: number; plusProche: number | null; caConcurrent: number }
export function expositions(analyses: Record<string, AnalyseConcurrence>, magasins: string[], r: Reperes): Exposition[] {
  return magasins.map((magasin) => {
    const l = (analyses[magasin]?.concurrents ?? []).filter((c) => !c.complementaire)
    const d = l.map((c) => c.distance).filter((x): x is number => x !== null)
    return { magasin, suivis: l.length, fortes: l.filter((c) => niveau(c) === 'forte').length, plusProche: d.length ? Math.min(...d) : null, caConcurrent: l.reduce((s, c) => s + (caConcurrent(c, r)?.montant ?? 0), 0) }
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
