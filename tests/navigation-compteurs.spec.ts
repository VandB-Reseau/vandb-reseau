import { expect, test } from '@playwright/test'
import { seConnecter, textesTropPetits } from './supabase-simule'

// Navigation (Joseph, 29/11/2026, propositions 4 et 5) : Visites et Carnet portent dans le menu ce qui attend (magasins
// pas vus à temps, notes à clore) ; la recherche comprend le geste et le magasin tapés ensemble. Données fictives.

const notes = {
  'Lyon Test': [
    { id: 'na', date: '2026-10-24', quand: '2026-10-24T17:12:00.000Z', texte: 'Visite tendue avec le franchisé.', par: 'Noé MODELE', ton: 'alerte' },
    { id: 'nc', date: '2026-10-01', texte: 'Point réglé.', par: 'Noé MODELE', ton: 'surveiller', close: { par: 'Noé MODELE', quand: '2026-10-02T10:00:00.000Z' } },
  ],
  'Annecy Test': [
    { id: 'ns', date: '2026-10-20', quand: '2026-10-20T09:00:00.000Z', texte: 'Équipe fatiguée avant les fêtes.', par: 'Hugo FICTIF', ton: 'surveiller' },
    { id: 'ni', date: '2026-10-21', texte: 'Simple information.', par: 'Hugo FICTIF' },
  ],
}

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('Visites et Carnet portent dans le menu ce qui attend : magasins pas vus à temps, notes à clore', async ({ page }) => {
  await seConnecter(page, { config: { notes_magasins: notes } })
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  // Deux notes ouvertes à clore (l'alerte de Lyon, le point à surveiller d'Annecy) ; la note close et l'information ne comptent pas
  await expect(nav.getByRole('button', { name: 'Carnet : 2 à clore' })).toBeVisible()
  await expect(nav.getByRole('button', { name: /^Visites : \d+ à voir$/ })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
})

test('la recherche comprend le geste et le magasin tapés ensemble', async ({ page }) => {
  await seConnecter(page, { config: { notes_magasins: notes } })
  const champ = page.getByRole('combobox', { name: 'Recherche globale' })
  await expect(champ).toBeVisible()
  await champ.fill('carnet annecy')
  await page.getByRole('option', { name: 'Carnet de Annecy Test' }).click()
  await expect(page).toHaveURL(/Annecy%20Test\?vue=carnet/)
  await expect(page.getByRole('tab', { name: /^Carnet/ })).toHaveAttribute('aria-selected', 'true')

  await champ.fill('visite lyon')
  await page.getByRole('option', { name: 'Saisir une visite à Lyon Test' }).click()
  await expect(page.getByRole('dialog', { name: 'Saisir une visite' })).toBeVisible()
})
