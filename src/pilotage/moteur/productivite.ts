import { masseSalariale, SEMAINES_PAR_MOIS, type Categorie, type ParametresCharges, type Personne } from './equipe'

// Simulateur « Productivité et frais de personnel » (Joseph, 01/01/2027) : l'Excel de suivi des frais de personnel en
// très léger. On saisit le CA HT de chaque mois et une équipe simple (poste, catégorie, heures par semaine, brut mensuel,
// mois d'arrivée et de départ) ; on voit chaque mois les heures, le coût chargé, le % de
// frais de personnel (coût ÷ CA HT) et le CA par heure, face à la cible de productivité du réseau.
// - Coût chargé d'une personne : le moteur de l'équipe du budget (taux de charges par catégorie, réduction générale,
//   congés payés), sans primes ni hausses ; mois entiers.
// - Extras (Joseph, 01/01/2027) : des lignes de l'équipe comme les autres, en heures par semaine × taux horaire brut
//   (congés payés compris, comme les extras de l'équipe du budget), chargées au taux de leur catégorie ; arrivée et
//   départ pour une saison seulement.
// - Ton du mois : CA par heure ≥ cible → bon ; ≥ 90 % de la cible → surveiller ; en dessous → agir ; pas de cible ou
//   pas d'heures → neutre.
// Fonction pure, testée dans tests/pilotage/moteur/productivite.spec.ts.

// mois 1 à 12 ; extra : brut = taux horaire brut
export interface LigneEquipeSimple { poste: string; categorie: Categorie; heures: number; brut: number; arrivee: number; depart: number; extra?: boolean }
export type TonProductivite = 'bon' | 'surveiller' | 'agir' | 'neutre'
export interface MoisProductivite { mois: number; ca: number; heures: number; heuresExtras: number; cout: number; pctFP: number | null; caHeure: number | null; ton: TonProductivite }
export interface EffetProductivite {
  mois: MoisProductivite[]
  ca: number; cout: number; heures: number; pctFP: number | null; caHeure: number | null; etp: number
  cible: number | null; heuresCible: number | null; ecartHeures: number | null  // heures payées − heures à la cible (positif = trop)
  moisAgir: number; pireMois: number | null // mois au plus fort % de frais de personnel
}

export const SEUIL_SURVEILLER = 0.9
const HEURES_ETP = 1_607
const somme = (l: number[]) => l.reduce((a, b) => a + b, 0)
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)
const deux = (n: number) => String(n).padStart(2, '0')
const borne = (m: number) => Math.min(12, Math.max(1, Math.round(m) || 1))

export function versPersonne(l: LigneEquipeSimple, annee: number): Personne {
  const arrivee = borne(l.arrivee), depart = Math.max(arrivee, borne(l.depart || 12))
  return {
    poste: l.poste, categorie: l.categorie, heuresHebdo: pos(l.heures), primes: [],
    ...(l.extra ? { tauxHoraire: pos(l.brut), brutMensuel: pos(l.brut) * pos(l.heures) * SEMAINES_PAR_MOIS } : { brutMensuel: pos(l.brut) }),
    entree: arrivee > 1 ? `${annee}-${deux(arrivee)}` : null, sortie: depart < 12 ? `${annee}-${deux(depart)}` : null,
  }
}

export function tonProductivite(caHeure: number | null, cible: number | null): TonProductivite {
  if (caHeure === null || !cible) return 'neutre'
  return caHeure >= cible - 1e-9 ? 'bon' : caHeure >= cible * SEUIL_SURVEILLER ? 'surveiller' : 'agir'
}

export function simulerProductivite(x: {
  ca: number[]; equipe: LigneEquipeSimple[]; cible: number | null
  charges: ParametresCharges; annee: number
}): EffetProductivite {
  const m = masseSalariale(x.equipe.map((l) => versPersonne(l, x.annee)), x.charges, x.annee)
  const extras = m.personnes.filter((p) => p.personne.tauxHoraire)
  const cible = x.cible && x.cible > 0 ? x.cible : null
  const mois = Array.from({ length: 12 }, (_, i): MoisProductivite => {
    const ca = pos(x.ca[i] ?? 0), heuresExtras = somme(extras.map((p) => p.heures[i]))
    const heures = m.parMois[i].heures, cout = m.parMois[i].cout
    const caHeure = heures > 0 && ca > 0 ? ca / heures : null
    return { mois: i + 1, ca, heures, heuresExtras, cout, pctFP: ca > 0 ? cout / ca : null, caHeure, ton: tonProductivite(caHeure, cible) }
  })
  const ca = somme(mois.map((l) => l.ca)), cout = somme(mois.map((l) => l.cout)), heures = somme(mois.map((l) => l.heures))
  const caHeure = heures > 0 && ca > 0 ? ca / heures : null
  const heuresCible = cible && ca > 0 ? ca / cible : null
  const avecPct = mois.filter((l) => l.pctFP !== null)
  const pire = avecPct.length ? avecPct.reduce((a, l) => (l.pctFP! > a.pctFP! ? l : a)) : null
  return {
    mois, ca, cout, heures, pctFP: ca > 0 ? cout / ca : null, caHeure, etp: heures / HEURES_ETP,
    cible, heuresCible, ecartHeures: heuresCible !== null ? heures - heuresCible : null,
    moisAgir: mois.filter((l) => l.ton === 'agir').length, pireMois: pire?.mois ?? null,
  }
}

// CA annuel réparti sur une saisonnalité (12 parts ; parts vides ou nulles : 12 mois égaux), arrondi à l'euro
export function repartirCA(total: number, poids: number[] | null | undefined): number[] {
  const p = poids && poids.length === 12 && somme(poids.map(pos)) > 0 ? poids.map(pos) : Array(12).fill(1)
  const t = somme(p)
  return p.map((x) => Math.round(pos(total) * x / t))
}
