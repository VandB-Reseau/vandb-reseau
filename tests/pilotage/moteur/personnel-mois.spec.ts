import { expect, test } from '@playwright/test'
import { coutPersonne, partsPresence, type Personne } from '../../../src/pilotage/moteur/equipe'
import { chargesParDefaut } from '../../../src/pilotage/moteur/parametres'
import { consolider, coutsCommuns, partsDuPoste, reelDuPersonnel, suiviPersonnel, type MoisPrevu } from '../../../src/pilotage/moteur/personnelMois'
import { avecJour, dateEntreeLue, dateSortieLue, datesEcrites, lirePersonne } from '../../../src/pilotage/moteur/saisieEquipe'

// Frais de personnel mois par mois (Joseph, 29/12/2026) : montants ronds, vérifiables à la main. Données fictives.
const proche = (valeur: number | null, attendu: number, decimales = 2) => expect(valeur ?? NaN).toBeCloseTo(attendu, decimales)
const vendeur = (p: Partial<Personne>): Personne => ({ poste: 'Vendeur 1', categorie: 'employe', heuresHebdo: 35, brutMensuel: 2_000, primes: [], entree: null, sortie: null, ...p })

test('arrivée et départ au jour près : le mois compte au prorata des jours calendaires', () => {
  // Arrivée le 16 juin (15 jours sur 30), départ le 10 septembre (10 jours sur 30)
  const parts = partsPresence({ entree: '2027-06-16', sortie: '2027-09-10' }, 2027)
  expect(parts.slice(0, 5)).toEqual([0, 0, 0, 0, 0])
  proche(parts[5], 0.5, 6)
  expect(parts.slice(6, 8)).toEqual([1, 1])
  proche(parts[8], 1 / 3, 6)
  expect(parts.slice(9)).toEqual([0, 0, 0])
  // Au mois, comme avant : le mois entier
  expect(partsPresence({ entree: '2027-06', sortie: '2027-09' }, 2027).filter((x) => x === 1)).toHaveLength(4)
  // Brut et heures au prorata, primes en entier : 2 000 × (0,5 + 2 + 1/3) = 5 666,67 € + prime de 300 € en septembre
  const c = coutPersonne(vendeur({ entree: '2027-06-16', sortie: '2027-09-10', primes: [{ mois: 9, montant: 300 }] }), chargesParDefaut, 2027)
  proche(c.brutAnnuel, 2_000 * (0.5 + 2 + 1 / 3) + 300)
  proche(c.heures[5], 35 * 52 / 12 / 2)
  proche(c.etp, (0.5 + 2 + 1 / 3) / 12, 6)
  // Arrivée et départ dans le même mois : du 10 au 19 juin = 10 jours sur 30
  proche(partsPresence({ entree: '2027-06-10', sortie: '2027-06-19' }, 2027)[5], 1 / 3, 6)
})

test('saisie des dates : jour facultatif, départ au mois après une arrivée au jour, lecture et écriture en base', () => {
  expect(avecJour('2027-02', '31')).toBe('2027-02-28')
  expect(avecJour('2027-02', '')).toBe('2027-02')
  const base = { poste: 'Vendeur', categorie: 'employe' as const, heures: '35', heuresSaisie: 'semaine' as const, brutMensuel: '2000', primes: [], hausses: [], enveloppe: false, extra: false, tauxHoraire: '' }
  expect(lirePersonne({ ...base, entree: '2027-03-15', sortie: '2027-03' }).erreurs).toEqual([])
  expect(lirePersonne({ ...base, entree: '2027-03-15', sortie: '2027-03-10' }).erreurs).toEqual(['Le départ est avant l’arrivée.'])
  // Au mois : le 1er, comme avant 0067 ; au jour : dates exactes, départ au mois = dernier jour
  expect(datesEcrites({ entree: '2027-03', sortie: '2027-06' }, false)).toEqual({ entree: '2027-03-01', sortie: '2027-06-01' })
  expect(datesEcrites({ entree: '2027-03-15', sortie: '2027-06' })).toEqual({ entree: '2027-03-15', sortie: '2027-06-30', dates_exactes: true })
  expect(dateEntreeLue('2027-03-01', true)).toBe('2027-03')
  expect(dateEntreeLue('2027-03-15', true)).toBe('2027-03-15')
  expect(dateSortieLue('2027-06-30', true)).toBe('2027-06')
  expect(dateSortieLue('2027-06-01', true)).toBe('2027-06-01')
  expect(dateSortieLue('2027-06-01', false)).toBe('2027-06')
})

const prevu = (ca: number, personnel: number, heures: number | null = 500, marge = ca * 0.4): MoisPrevu => ({ ca, marge, personnel, heures })
const douze = (m: MoisPrevu) => Array.from({ length: 12 }, () => ({ ...m }))

test('suivi mois par mois : % FP, frais ÷ marge et CA par heure, cumul sur les mois saisis seulement', () => {
  const p = douze(prevu(50_000, 7_500))
  // Janvier et février saisis, mars a du CA mais pas encore de frais
  const caisse = [{ ca: 48_000, marge: 19_200 }, { ca: 52_000, marge: 20_000 }, { ca: 51_000, marge: null }]
  const reel = reelDuPersonnel(caisse, [{ mois: 1, frais: 7_800, heures: 520 }, { mois: 2, frais: 7_400, heures: 480 }])
  const s = suiviPersonnel(p, reel)
  proche(s.lignes[0].pctFPReel, 7_800 / 48_000, 6)
  proche(s.lignes[0].pctFPPrevu, 0.15, 6)
  proche(s.lignes[0].fpMargeReel, 7_800 / 19_200, 6)
  proche(s.lignes[1].caHeureReel, 52_000 / 480, 6)
  expect(s.lignes[2].pctFPReel).toBeNull()
  expect(s.cumul.mois).toBe(2)
  proche(s.cumul.pctFPReel, 15_200 / 100_000, 6)
  proche(s.cumul.pctFPPrevu, 0.15, 6)
  proche(s.cumul.ecartPctFP, 0.152 - 0.15, 6)
  proche(s.cumul.fpMargeReel, 15_200 / 39_200, 6)
  proche(s.cumul.caHeureReel, 100_000 / 1_000, 6)
  proche(s.annuel.pctFP, 0.15, 6)
})

test('postes communs : prorata du CA prévu du mois ou clés ramenées à 100 %, puis consolidation multisite', () => {
  expect(partsDuPoste({ magasins: ['A', 'B'], repartition: 'ca', cles: {} }, { A: 60_000, B: 40_000 })).toEqual({ A: 0.6, B: 0.4 })
  expect(partsDuPoste({ magasins: ['A', 'B'], repartition: 'cles', cles: { A: 3, B: 1 } }, {})).toEqual({ A: 0.75, B: 0.25 })
  // Sans CA ni clé : parts égales
  expect(partsDuPoste({ magasins: ['A', 'B'], repartition: 'cles', cles: {} }, {})).toEqual({ A: 0.5, B: 0.5 })
  // Gérant TNS multisite : 3 000 € × 1,33 = 3 990 € par mois, sans réduction
  const gerant = { personne: vendeur({ poste: 'Gérant multisite', categorie: 'gerant_tns', brutMensuel: 3_000, heuresHebdo: 40 }), magasins: ['A', 'B'], repartition: 'ca' as const, cles: {} }
  const communs = coutsCommuns([gerant], chargesParDefaut, 2027, { A: Array(12).fill(60_000), B: Array(12).fill(40_000) })
  proche(communs[0].cout[0], 3_990)
  proche(communs[0].parMagasin.A[0], 3_990 * 0.6)
  const a = { magasin: 'A', prevu: douze(prevu(60_000, 9_000)), reel: reelDuPersonnel([{ ca: 62_000, marge: 25_000 }], [{ mois: 1, frais: 9_100, heures: 600 }]) }
  const b = { magasin: 'B', prevu: douze(prevu(40_000, 6_000, null)), reel: reelDuPersonnel([{ ca: 39_000, marge: 15_000 }], [{ mois: 1, frais: 6_200, heures: null }]) }
  const c = consolider([a, b], communs)
  proche(c.prevu[0].ca, 100_000)
  proche(c.prevu[0].personnel, 15_000 + 3_990)
  // Heures prévues inconnues pour B : pas de total des heures
  expect(c.prevu[0].heures).toBeNull()
  proche(c.reel[0].frais, 9_100 + 6_200 + 3_990)
  expect(c.reel[0].heures).toBeNull()
  // Février : aucun magasin n'a de réel
  expect(c.reel[1].frais).toBeNull()
  const s = suiviPersonnel(c.prevu, c.reel)
  proche(s.cumul.pctFPReel, 19_290 / 101_000, 6)
})
