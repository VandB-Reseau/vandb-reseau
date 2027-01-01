import { expect, test } from '@playwright/test'
import { repartirCA, simulerProductivite, tonProductivite, versPersonne } from '../../../src/pilotage/moteur/productivite'
import type { ParametresCharges } from '../../../src/pilotage/moteur/equipe'

// Productivité et frais de personnel (Joseph, 01/01/2027). Chiffres fictifs, vérifiés à la main.
const charges: ParametresCharges = {
  taux: { employe: 0.4, agent_maitrise: 0.4, cadre: 0.45, apprenti: 0.1, gerant_tns: 0.3 },
  reduction: { smicAnnuel: 21_876.4, tmin: 0.02, tdelta: 0.3781, puissance: 1.75, horsReduction: 0 },
  congesPayes: 0,
}
const H = 35 * 52 / 12 // 151,67 h par mois

test('mois par mois : heures, coût, % frais de personnel, CA par heure et ton face à la cible', () => {
  const ca = Array(12).fill(20_000); ca[5] = 17_000; ca[11] = 10_000
  const r = simulerProductivite({
    ca, cible: 120, charges, annee: 2027,
    equipe: [
      { poste: 'Gérant', categorie: 'gerant_tns', heures: 35, brut: 2_000, arrivee: 1, depart: 12 }, // 2 600 € par mois, sans réduction
      { poste: 'Renfort', categorie: 'gerant_tns', heures: 35, brut: 1_000, arrivee: 3, depart: 4 },  // mars et avril seulement
      // Extras de juillet : 6 h par semaine à 12 € brut, employé à 40 % de charges, réduction générale maximale (0,3981)
      { poste: 'Extras', categorie: 'employe', heures: 6, brut: 12, arrivee: 7, depart: 7, extra: true },
    ],
  })
  expect(r.mois[0].cout).toBeCloseTo(2_600, 2)
  expect(r.mois[0].heures).toBeCloseTo(H, 4)
  expect(r.mois[0].pctFP).toBeCloseTo(0.13, 6)
  expect(r.mois[0].caHeure).toBeCloseTo(20_000 / H, 4) // 131,87 € ≥ 120 €
  expect(r.mois[0].ton).toBe('bon')
  expect(r.mois[2].cout).toBeCloseTo(3_900, 2)
  expect(r.mois[4].cout).toBeCloseTo(2_600, 2)
  expect(r.mois[5].ton).toBe('surveiller') // 112,09 € : entre 108 et 120 €
  expect(r.mois[11].ton).toBe('agir')       // 65,93 €
  const hExtra = 6 * 52 / 12, coutExtra = 12 * hExtra * (1 + 0.4 - 0.3981) // 26 h, 312 € brut, 312,59 € chargés
  expect(r.mois[6].heures).toBeCloseTo(H + hExtra, 4)
  expect(r.mois[6].heuresExtras).toBeCloseTo(hExtra, 4)
  expect(r.mois[6].cout).toBeCloseTo(2_600 + coutExtra, 2)
  expect(r.mois[7].heuresExtras).toBe(0)
  expect(r.cout).toBeCloseTo(2_600 * 12 + 1_300 * 2 + coutExtra, 2)
  expect(r.ca).toBe(20_000 * 10 + 17_000 + 10_000)
  expect(r.moisAgir).toBe(3) // mars, avril (renfort) et décembre
  expect(r.pireMois).toBe(12)
  expect(r.heuresCible).toBeCloseTo(227_000 / 120, 4)
  expect(r.ecartHeures).toBeCloseTo(r.heures - 227_000 / 120, 4)
})

test('sans cible ni heures : ton neutre ; arrivée et départ en mois', () => {
  expect(tonProductivite(100, null)).toBe('neutre')
  expect(tonProductivite(null, 100)).toBe('neutre')
  expect(versPersonne({ poste: 'V', categorie: 'employe', heures: 20, brut: 900, arrivee: 4, depart: 9 }, 2027)).toMatchObject({ entree: '2027-04', sortie: '2027-09' })
  expect(versPersonne({ poste: 'V', categorie: 'employe', heures: 20, brut: 900, arrivee: 1, depart: 12 }, 2027)).toMatchObject({ entree: null, sortie: null })
  // Extra : taux horaire brut × heures par semaine × 52 ÷ 12, comme les extras de l'équipe du budget
  expect(versPersonne({ poste: 'E', categorie: 'employe', heures: 6, brut: 12, arrivee: 1, depart: 12, extra: true }, 2027)).toMatchObject({ tauxHoraire: 12, brutMensuel: 312 })
})

test('CA annuel réparti sur la saisonnalité, ou à parts égales', () => {
  expect(repartirCA(120_000, null)).toEqual(Array(12).fill(10_000))
  const p = [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]
  expect(repartirCA(12_000, p)).toEqual([2_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 1_000, 0])
})
