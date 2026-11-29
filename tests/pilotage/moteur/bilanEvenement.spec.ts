import { expect, test } from '@playwright/test'
import {
  bilanEvenement, chiffresSaisis, cleEvenement, editionParDefaut, editionPrecedente, lirePrevu, lireRealise, prevuDuSimulateur,
} from '../../../src/pilotage/moteur/bilanEvenement'
import { parametresParDefaut } from '../../../src/pilotage/moteur/parametres'

// Bilan d'un événement (Joseph, 29/11/2026). Chiffres fictifs, chaque résultat se vérifie à la main.
const p = parametresParDefaut // redevance 2 %, publicité 1 %
const proche = (v: number | null | undefined, attendu: number) => expect(v).toBeCloseTo(attendu, 6)

test('prévu relevé sur le simulateur : les coûts retombent sur son résultat', () => {
  // CA 2 000, marge 1 200, redevance 60, gain 640 → coûts 1 200 − 60 − 640 = 500
  expect(prevuDuSimulateur({ ca: 2000, marge: 1200, redevance: 60, resultat: 640 })).toEqual({ ca: 2000, marge: 1200, couts: 500, resultat: 640 })
})

test('réalisé saisi : marge = CA × taux, résultat après redevance, publicité et coûts', () => {
  // 1 800 × 55 % = 990 ; 990 − 54 − 620 = 316
  const r = chiffresSaisis({ ca: 1800, tauxMarge: 0.55, couts: 620 }, p)
  proche(r.marge, 990)
  proche(r.resultat, 316)
  // Montants négatifs ou vides ramenés à zéro
  expect(chiffresSaisis({ ca: -5, tauxMarge: Number.NaN, couts: -1 }, p)).toEqual({ ca: 0, marge: 0, couts: 0, resultat: 0 })
})

test('bilan : écarts au prévu, en euros, en part et en points ; coûts en hausse défavorables', () => {
  const prevu = prevuDuSimulateur({ ca: 2000, marge: 1200, redevance: 60, resultat: 640 })
  const reel = chiffresSaisis({ ca: 1800, tauxMarge: 0.55, couts: 620 }, p)
  const l = Object.fromEntries(bilanEvenement(prevu, reel).map((x) => [x.cle, x]))
  proche(l.ca.ecart, -200); proche(l.ca.ecartPart, -0.1); expect(l.ca.favorable).toBe(false)
  proche(l.taux.prevu, 0.6); proche(l.taux.reel, 0.55); proche(l.taux.ecart, -0.05); expect(l.taux.ecartPart).toBeNull()
  proche(l.couts.ecart, 120); expect(l.couts.favorable).toBe(false)
  proche(l.resultat.ecart, -324); proche(l.resultat.ecartPart, -324 / 640)
  expect(l.ca.precedent).toBeNull()
})

test('bilan avec l’édition précédente : écart du réalisé, ou du prévu tant que rien n’est saisi', () => {
  const prevu = prevuDuSimulateur({ ca: 2000, marge: 1200, redevance: 60, resultat: 640 })
  const avant = chiffresSaisis({ ca: 1500, tauxMarge: 0.6, couts: 400 }, p) // 900 − 45 − 400 = 455
  const reel = chiffresSaisis({ ca: 1800, tauxMarge: 0.55, couts: 620 }, p) // 316
  const avecReel = Object.fromEntries(bilanEvenement(prevu, reel, avant).map((x) => [x.cle, x]))
  proche(avecReel.resultat.precedent, 455); proche(avecReel.resultat.ecartPrecedent, 316 - 455)
  proche(avecReel.ca.ecartPrecedent, 300)
  const sansReel = Object.fromEntries(bilanEvenement(prevu, null, avant).map((x) => [x.cle, x]))
  proche(sansReel.resultat.ecartPrecedent, 640 - 455); expect(sansReel.resultat.ecart).toBeNull(); expect(sansReel.resultat.favorable).toBe(true)
})

test('prévu d’une simulation gardée avant le bilan : repris à la main avec le réalisé', () => {
  expect(lirePrevu({ _prevu: { ca: 10, marge: 5, couts: 1, resultat: 3.7 } }, null, p)).toEqual({ ca: 10, marge: 5, couts: 1, resultat: 3.7 })
  expect(lirePrevu({}, null, p)).toBeNull()
  const realise = lireRealise({ ca: 1000, tauxMarge: 0.5, couts: 100, prevu: { ca: 1200, tauxMarge: 0.5, couts: 100 } })!
  proche(lirePrevu({}, realise, p)!.resultat, 600 - 36 - 100)
  expect(lireRealise({ ca: '1000' })).toBeNull()
  expect(lireRealise(null)).toBeNull()
})

test('même événement d’une année à l’autre, année de l’édition, édition précédente', () => {
  expect(cleEvenement('Fête de la Bière 2026')).toBe(cleEvenement('  fete de la biere '))
  expect(cleEvenement('Fête de la bière')).not.toBe(cleEvenement('Fête du vin'))
  // Gardée le 25/11/2026 : une soirée de juin est pour 2027, une de décembre pour 2026
  expect(editionParDefaut('2026-11-25T10:00:00Z', 6)).toBe(2027)
  expect(editionParDefaut('2026-11-25T10:00:00Z', 12)).toBe(2026)
  expect(editionParDefaut('2026-11-25T10:00:00Z')).toBe(2026)
  const liste = [
    { id: 1, evenement: 'Fête de la bière', edition: 2024, creeLe: '2024-05-01' },
    { id: 2, evenement: 'Fete de la biere 2025', edition: 2025, creeLe: '2025-05-01' },
    { id: 3, evenement: 'Fête du vin', edition: 2025, creeLe: '2025-05-01' },
    { id: 4, evenement: 'Fête de la bière', edition: 2026, creeLe: '2026-05-01' },
  ]
  expect(editionPrecedente(liste, liste[3])?.id).toBe(2)
  expect(editionPrecedente(liste, liste[0])).toBeNull()
  expect(editionPrecedente(liste, { id: 9, evenement: '', edition: 2030 })).toBeNull()
})
