import { expect, test } from '@playwright/test'
import { paliersVolume } from '../../../src/pilotage/moteur/volumes'

// Tableaux « selon les fûts vendus » (Joseph, 16/12/2026 : au-delà de l'équilibre, le tableau s'arrêtait à 70)
test('paliers au-delà de l’équilibre et du prévu', () => {
  // 200 fûts prévus, équilibre 144 : jusqu'à 300, de 50 en 50
  expect(paliersVolume(200, 144)).toEqual([50, 100, 144, 150, 200, 250, 300])
  // Équilibre au-dessus du prévu : on va jusqu'à 1,5 × l'équilibre
  expect(paliersVolume(40, 90)).toEqual([20, 40, 60, 80, 90, 100, 120])
  // Pas d'équilibre (jamais) : autour du prévu ; rien à montrer sans volume
  expect(paliersVolume(30, null)).toEqual([10, 20, 30, 40])
  expect(paliersVolume(0, null)).toEqual([])
})
