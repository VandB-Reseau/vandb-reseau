import { masseSalariale, type ParametresCharges, type Personne } from './equipe'

// Frais de personnel mois par mois (Joseph, 29/12/2026, repris de l'Excel « Suivi des frais de personnel multisite ») :
// - le prévu vient du budget de l'année : CA HT, marge, frais de personnel (masse salariale chargée) et heures (CA ÷ CA
//   par heure du budget) ;
// - le réel : CA HT et marge de la caisse, frais de personnel chargés et heures saisis chaque mois (personnel_mois, 0067) ;
// - indicateurs : % FP (frais de personnel ÷ CA HT), FP ÷ marge, CA par heure, du mois et cumulés sur les mois où le réel
//   du personnel est saisi (le cumul ne mélange jamais un mois sans saisie) ; cible = ratios du budget ;
// - multisite : magasins d'un même franchisé additionnés, plus les postes communs (gérant multisite…), répartis entre ses
//   magasins au prorata du CA prévu du mois ou par clés en % (ramenées à 100 % des magasins du poste). Le coût d'un poste
//   commun est calculé (équipe, charges, réduction générale) : le même au prévu et au réel, les frais saisis par magasin
//   n'en comprennent pas.
// Fonction pure, testée dans tests/pilotage/moteur/personnel-mois.spec.ts.

export interface MoisPrevu { ca: number; marge: number; personnel: number; heures: number | null }
export interface MoisReelPersonnel { ca: number | null; marge: number | null; frais: number | null; heures: number | null }
export interface SaisiePersonnel { mois: number; frais: number | null; heures: number | null }

export interface LignePersonnel {
  mois: number
  prevu: MoisPrevu
  reel: MoisReelPersonnel
  pctFPPrevu: number | null; pctFPReel: number | null
  fpMargePrevu: number | null; fpMargeReel: number | null
  caHeurePrevu: number | null; caHeureReel: number | null
}
export interface CumulPersonnel {
  mois: number                         // mois où les frais réels sont saisis
  caPrevu: number; caReel: number; fpPrevu: number; fpReel: number
  margePrevue: number; margeReelle: number | null
  heuresPrevues: number | null; heuresReelles: number | null
  pctFPPrevu: number | null; pctFPReel: number | null; ecartPctFP: number | null   // points, négatif = mieux
  fpMargePrevu: number | null; fpMargeReel: number | null
  caHeurePrevu: number | null; caHeureReel: number | null
}
export interface SuiviPersonnel { lignes: LignePersonnel[]; cumul: CumulPersonnel; annuel: { ca: number; personnel: number; heures: number | null; pctFP: number | null; fpMarge: number | null } }

const somme = (l: number[]) => l.reduce((a, b) => a + b, 0)
const ratio = (a: number | null, b: number | null) => (a === null || b === null || !b ? null : a / b)
const vide = (n: number | null | undefined) => (n === undefined || n === null || Number.isNaN(n) ? null : n)

export function suiviPersonnel(prevu: MoisPrevu[], reel: MoisReelPersonnel[]): SuiviPersonnel {
  const lignes: LignePersonnel[] = prevu.map((p, i) => {
    const r = reel[i] ?? { ca: null, marge: null, frais: null, heures: null }
    return {
      mois: i + 1, prevu: p, reel: r,
      pctFPPrevu: ratio(p.personnel, p.ca), pctFPReel: ratio(r.frais, r.ca),
      fpMargePrevu: ratio(p.personnel, p.marge), fpMargeReel: ratio(r.frais, r.marge),
      caHeurePrevu: ratio(p.ca, p.heures), caHeureReel: ratio(r.ca, r.heures),
    }
  })
  // Cumul sur les mois dont les frais réels et le CA sont connus
  const faits = lignes.filter((l) => l.reel.frais !== null && l.reel.ca !== null && l.reel.ca > 0)
  const caPrevu = somme(faits.map((l) => l.prevu.ca)), caReel = somme(faits.map((l) => l.reel.ca!))
  const fpPrevu = somme(faits.map((l) => l.prevu.personnel)), fpReel = somme(faits.map((l) => l.reel.frais!))
  const margePrevue = somme(faits.map((l) => l.prevu.marge))
  const margeReelle = faits.length && faits.every((l) => l.reel.marge !== null) ? somme(faits.map((l) => l.reel.marge!)) : null
  const avecHeures = faits.filter((l) => l.reel.heures !== null && l.prevu.heures !== null)
  const heuresPrevues = avecHeures.length ? somme(avecHeures.map((l) => l.prevu.heures!)) : null
  const heuresReelles = avecHeures.length ? somme(avecHeures.map((l) => l.reel.heures!)) : null
  const pctFPPrevu = faits.length ? ratio(fpPrevu, caPrevu) : null, pctFPReel = faits.length ? ratio(fpReel, caReel) : null
  const heuresAn = prevu.every((p) => p.heures !== null) ? somme(prevu.map((p) => p.heures!)) : null
  const caAn = somme(prevu.map((p) => p.ca)), fpAn = somme(prevu.map((p) => p.personnel))
  return {
    lignes,
    cumul: {
      mois: faits.length, caPrevu, caReel, fpPrevu, fpReel, margePrevue, margeReelle, heuresPrevues, heuresReelles,
      pctFPPrevu, pctFPReel, ecartPctFP: pctFPPrevu === null || pctFPReel === null ? null : pctFPReel - pctFPPrevu,
      fpMargePrevu: faits.length ? ratio(fpPrevu, margePrevue) : null, fpMargeReel: ratio(margeReelle === null ? null : fpReel, margeReelle),
      caHeurePrevu: avecHeures.length ? ratio(somme(avecHeures.map((l) => l.prevu.ca)), heuresPrevues) : null,
      caHeureReel: avecHeures.length ? ratio(somme(avecHeures.map((l) => l.reel.ca!)), heuresReelles) : null,
    },
    annuel: { ca: caAn, personnel: fpAn, heures: heuresAn, pctFP: ratio(fpAn, caAn), fpMarge: ratio(fpAn, somme(prevu.map((p) => p.marge))) },
  }
}

// Saisies de la base ramenées à 12 mois, avec le CA et la marge de la caisse (null après le dernier mois de caisse)
export function reelDuPersonnel(caisse: { ca: number; marge: number | null }[], saisies: SaisiePersonnel[]): MoisReelPersonnel[] {
  return Array.from({ length: 12 }, (_, i) => {
    const s = saisies.find((x) => x.mois === i + 1)
    const c = caisse[i]
    return { ca: c && c.ca > 0 ? c.ca : null, marge: c && c.ca > 0 ? vide(c.marge) : null, frais: vide(s?.frais), heures: vide(s?.heures) }
  })
}

// ── Postes communs à plusieurs magasins
export type Repartition = 'ca' | 'cles'
export interface PosteCommun { id?: number; personne: Personne; magasins: string[]; repartition: Repartition; cles: Record<string, number> }

// Part de chaque magasin d'un poste commun pour un mois : au prorata du CA prévu du mois, ou par clés ramenées à 100 % ;
// sans CA ni clé, parts égales
export function partsDuPoste(p: Pick<PosteCommun, 'magasins' | 'repartition' | 'cles'>, caDuMois: Record<string, number>): Record<string, number> {
  const poids = p.magasins.map((m) => Math.max(0, p.repartition === 'cles' ? p.cles[m] ?? 0 : caDuMois[m] ?? 0))
  const total = somme(poids)
  return Object.fromEntries(p.magasins.map((m, i) => [m, total > 0 ? poids[i] / total : 1 / p.magasins.length]))
}

// Coût chargé et heures de chaque poste commun, mois par mois, et la part qui revient à chaque magasin
export interface CoutCommun { poste: PosteCommun; cout: number[]; heures: number[]; parMagasin: Record<string, number[]> }
export function coutsCommuns(postes: PosteCommun[], charges: ParametresCharges, annee: number, caPrevu: Record<string, number[]>): CoutCommun[] {
  return postes.map((poste) => {
    const m = masseSalariale([poste.personne], charges, annee)
    const cout = m.parMois.map((x) => x.cout), heures = m.parMois.map((x) => x.heures)
    const parMagasin: Record<string, number[]> = Object.fromEntries(poste.magasins.map((n) => [n, Array(12).fill(0)]))
    for (let i = 0; i < 12; i++) {
      const parts = partsDuPoste(poste, Object.fromEntries(poste.magasins.map((n) => [n, caPrevu[n]?.[i] ?? 0])))
      for (const n of poste.magasins) parMagasin[n][i] = cout[i] * parts[n]
    }
    return { poste, cout, heures, parMagasin }
  })
}

// Consolidation de plusieurs magasins : prévu et réel additionnés mois par mois, postes communs ajoutés aux deux.
// Un mois n'a de réel consolidé que si TOUS les magasins ont leur CA et leurs frais saisis (pas de cumul bancal).
export interface MagasinPersonnel { magasin: string; prevu: MoisPrevu[]; reel: MoisReelPersonnel[] }
export function consolider(magasins: MagasinPersonnel[], communs: CoutCommun[]): { prevu: MoisPrevu[]; reel: MoisReelPersonnel[] } {
  const commun = (i: number) => somme(communs.map((c) => c.cout[i]))
  const heuresCommunes = (i: number) => somme(communs.map((c) => c.heures[i]))
  const prevu = Array.from({ length: 12 }, (_, i): MoisPrevu => {
    const l = magasins.map((m) => m.prevu[i])
    const heures = l.every((x) => x.heures !== null) ? somme(l.map((x) => x.heures!)) + heuresCommunes(i) : null
    return { ca: somme(l.map((x) => x.ca)), marge: somme(l.map((x) => x.marge)), personnel: somme(l.map((x) => x.personnel)) + commun(i), heures }
  })
  const reel = Array.from({ length: 12 }, (_, i): MoisReelPersonnel => {
    const l = magasins.map((m) => m.reel[i])
    const tous = (k: keyof MoisReelPersonnel) => l.every((x) => x[k] !== null)
    return {
      ca: tous('ca') ? somme(l.map((x) => x.ca!)) : null,
      marge: tous('marge') ? somme(l.map((x) => x.marge!)) : null,
      frais: tous('frais') ? somme(l.map((x) => x.frais!)) + commun(i) : null,
      heures: tous('heures') ? somme(l.map((x) => x.heures!)) + heuresCommunes(i) : null,
    }
  })
  return { prevu, reel }
}
