import { expect, test, type Page } from '@playwright/test'
import { COMPTE, MOI, simulerSupabase, textesTropPetits, type OptionsSimulation } from '../supabase-simule'
import { magasinFictif } from './donnees-fictives'
import { simulerPilotage, zonesTropPetites, type MagasinSimule, type OptionsSimulation as OptionsPilotage, type SimulationSimulee } from './supabase-simule'

// Réenregistrer une simulation rouverte (Joseph, 17/12/2026, migration 0062) : « Enregistrer » met à jour la simulation
// rouverte, « Garder une copie » en crée une autre ; seul son auteur ou le Directeur l'enregistre. Données fictives.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const donnees = { montant: 20_000, remise: 0.12, marge: 0.35, reste: 0.25, dormant: 0.1, mois: 3, depreciation: 0.5, taux: 0.06 }
const mienne: SimulationSimulee = { id: 7, store_name: NOM, type: 'achat', nom: 'Précommande de Noël', donnees, resume: 'Gain de 264 €.', auteur: MOI, auteur_role: 'franchise', auteur_nom: 'Paul MULTI', cree_le: '2026-10-25T08:00:00Z' }
const duCoach: SimulationSimulee = { ...mienne, id: 8, nom: 'Précommande de Pâques', auteur: 'autre', auteur_role: 'coach', auteur_nom: 'Coach Nord', cree_le: '2026-10-24T08:00:00Z' }
const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } }

async function connecter(page: Page, pilotage: OptionsPilotage) {
  await simulerSupabase(page, franchise)
  const ecritures = await simulerPilotage(page, { magasins, role: 'franchise', ...pilotage })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=chiffres&partie=simulateurs&sim=embauche`)
  return ecritures
}
const liste = (page: Page) => page.getByRole('region', { name: 'Simulations gardées' })
const ligne = (page: Page, nom: string) => liste(page).getByRole('listitem').filter({ hasText: nom })

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('une simulation rouverte s’enregistre par-dessus elle-même, ou se garde en copie', async ({ page, isMobile }) => {
  const ecritures = await connecter(page, { simulations: [mienne, duCoach] })
  await expect(page.getByRole('button', { name: 'Enregistrer', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder une copie' })).toHaveCount(0)

  await ligne(page, 'Précommande de Noël').getByRole('button', { name: 'Rouvrir' }).click()
  await expect(page.getByRole('heading', { name: 'Acheter en volume' })).toBeVisible()
  await expect(page.getByLabel('Nom de la simulation')).toHaveValue('Précommande de Noël')
  // Rouverte sans changement : déjà enregistrée
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enregistrer', exact: true })).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // Mise à jour : même ligne, nouvelles saisies, nouveau nom
  await page.getByLabel('Part de ce reste qui dormira').fill('100')
  await page.getByLabel('Nom de la simulation').fill('Précommande de Noël, version 2')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  const patch = ecritures.find((e) => e.table === 'simulations' && e.methode === 'PATCH')!
  expect(patch.filtre).toContain('id=eq.7')
  expect(patch.corps).toMatchObject({ nom: 'Précommande de Noël, version 2', donnees: { dormant: 1 } })
  expect(String((patch.corps as { resume: string }).resume)).toMatch(/l’achat en volume coûte/)
  expect(ecritures.filter((e) => e.table === 'simulations' && e.methode === 'POST')).toEqual([])
  await expect(liste(page).getByRole('listitem')).toHaveCount(2)
  await expect(ligne(page, 'version 2')).toContainText('modifiée le')

  // Deuxième enregistrement : toujours la même simulation
  await page.getByLabel('Part de ce reste qui dormira').fill('50')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect.poll(() => ecritures.filter((e) => e.table === 'simulations' && e.methode === 'PATCH').length).toBe(2)

  // Copie : une nouvelle ligne, la rouverte ne bouge pas
  await page.getByLabel('Nom de la simulation').fill('Précommande de Noël, prudente')
  await page.getByRole('button', { name: 'Garder une copie' }).click()
  await expect(page.getByText('Copie gardée.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'simulations' && e.methode === 'POST')!.corps).toMatchObject({ nom: 'Précommande de Noël, prudente', type: 'achat' })
  await expect(liste(page).getByRole('listitem')).toHaveCount(3)
})

test('la simulation d’un autre se rouvre et se garde à son nom, sans l’écraser', async ({ page }) => {
  const ecritures = await connecter(page, { simulations: [mienne, duCoach] })
  await ligne(page, 'Précommande de Pâques').getByRole('button', { name: 'Rouvrir' }).click()
  await expect(page.getByLabel('Nom de la simulation')).toHaveValue('Précommande de Pâques')
  await expect(page.getByRole('button', { name: 'Garder une copie' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'simulations' && e.methode === 'PATCH')).toEqual([])
  // Changer de simulateur referme la simulation rouverte
  await ligne(page, 'Précommande de Noël').getByRole('button', { name: 'Rouvrir' }).click()
  await expect(page.getByRole('button', { name: 'Garder une copie' })).toBeVisible()
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=chiffres&partie=simulateurs&sim=embauche`)
  await expect(page.getByRole('heading', { name: 'Embaucher' })).toBeVisible()
  await expect(page.getByLabel('Nom de la simulation')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Garder une copie' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Enregistrer', exact: true })).toBeVisible()
})

// Bouton « Enregistrer » dans le bandeau du résultat (Joseph, 29/12/2026) : toujours en vue, il devient « Enregistrée »,
// revient dès qu'une saisie change, et le 2e enregistrement met à jour la même simulation au lieu d'en créer une autre
test('« Enregistrer » reste en vue, devient « Enregistrée » et met à jour au 2e clic', async ({ page, isMobile }) => {
  const ecritures = await connecter(page, { simulations: [] })
  const bouton = page.getByRole('button', { name: 'Enregistrer', exact: true })
  await expect(bouton).toBeVisible()
  if (!isMobile) await expect(bouton).toBeInViewport()
  await bouton.click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  await expect(bouton).toHaveCount(0)
  await expect(liste(page).getByRole('listitem')).toHaveCount(1)
  expect(ecritures.filter((e) => e.table === 'simulations' && e.methode === 'POST')).toHaveLength(1)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // Une saisie change : le bouton revient, et il met à jour la même ligne
  await page.getByLabel('Nom de la simulation').fill('Embauche printemps')
  await expect(page.getByText('Enregistrée', { exact: true })).toHaveCount(0)
  await bouton.click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  await expect.poll(() => ecritures.filter((e) => e.table === 'simulations' && e.methode === 'PATCH').length).toBe(1)
  expect(ecritures.filter((e) => e.table === 'simulations' && e.methode === 'POST')).toHaveLength(1)
  await expect(ligne(page, 'Embauche printemps')).toBeVisible()
})
