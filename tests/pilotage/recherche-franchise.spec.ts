import { expect, test, type Page } from '@playwright/test'
import { COMPTE, simulerSupabase, textesTropPetits, type OptionsSimulation } from '../supabase-simule'
import { magasinFictif } from './donnees-fictives'
import { simulerPilotage, zonesTropPetites, type MagasinSimule, type SimulationSimulee } from './supabase-simule'

// Recherche de l'espace franchisé (Joseph, 29/12/2026) : ses magasins, pages, tâches, comptes rendus, simulations
// enregistrées et cibles de prospection ; jamais un autre magasin. Données fictives uniquement.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const simulation: SimulationSimulee = { id: 7, store_name: NOM, type: 'soiree', nom: 'Soirée Beaujolais fictive', donnees: { nom: 'Soirée Beaujolais fictive', mois: 11 }, resume: 'Gain de 400 €.',
  auteur: 'autre', auteur_role: 'franchise', auteur_nom: 'Paul MULTI', cree_le: '2026-09-01T08:00:00Z' }
const franchise: OptionsSimulation = {
  acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] },
  espace: {
    visites: [
      { id: 50, store: NOM, visit_date: '2026-09-15', type: 'terrain', visitor: 'Hugo FICTIF', signed_required: false, docs: [], notes: '', sections: ['', '', 'Vitrine de rentrée très propre.', '', '', ''],
        action_plan: [{ id: 'b1', action: 'Lancer une dégustation de whisky', porteur: 'Paul MULTI', echeance: '2026-11-30' }] },
      { id: 52, store: NOM, visit_date: '2026-10-20', type: 'appel', visitor: 'Hugo FICTIF', signed_required: false, docs: [], notes: 'Calendrier de l’Avent relancé, on refait le point fin novembre.' },
    ],
  },
  config: { exterieur_magasins: { [NOM]: { rayon: 10, objectif: null, cibles: [{ id: 'c1', nom: 'Club de handball fictif', categorie: 'association', detail: 'Club sportif', adresse: '1 rue du Stade, Annecy' }] } } },
}

async function connecter(page: Page) {
  await simulerSupabase(page, franchise)
  await simulerPilotage(page, { magasins, role: 'franchise', simulations: [simulation] })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}
const champ = (page: Page) => page.getByRole('combobox', { name: 'Recherche globale' })
async function chercher(page: Page, texte: string) {
  await champ(page).click()
  await champ(page).fill(texte)
  return page.getByRole('listbox')
}

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('le franchisé retrouve ses tâches, comptes rendus, simulations et cibles, rien d’un autre magasin', async ({ page, isMobile }) => {
  await connecter(page)
  // Magasins : le sien seulement
  let liste = await chercher(page, 'test')
  await expect(liste.getByRole('option', { name: /Annecy Test/ }).first()).toBeVisible()
  await expect(liste.getByText(/Lyon Test|Brest Test|Rennes Test/)).toHaveCount(0)
  await expect(liste.getByText('Saisir une visite')).toHaveCount(0)
  // Pages de son espace
  liste = await chercher(page, 'budget')
  await expect(liste.getByRole('option', { name: /Mon budget/ })).toBeVisible()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  expect(await textesTropPetits(page)).toEqual([])
  // Une tâche à lui : sa liste arrive filtrée sur le texte
  liste = await chercher(page, 'whisky')
  await liste.getByRole('option', { name: /^Lancer une dégustation de whisky/ }).first().click()
  await expect(page).toHaveURL(/#\/taches\?q=/)
  await expect(page.getByText('Lancer une dégustation de whisky').first()).toBeVisible()
  // Un compte rendu de visite par un mot de ses parties
  liste = await chercher(page, 'vitrine')
  await liste.getByRole('option', { name: /Visite terrain du/ }).click()
  await expect(page).toHaveURL(/#\/visites\/compte-rendu\/50/)
  // Un compte rendu d'échange : l'Historique du magasin
  liste = await chercher(page, 'avent')
  await liste.getByRole('option', { name: /Appel/ }).click()
  await expect(page).toHaveURL(/vue=historique/)
  // Une simulation enregistrée : rouverte dans son simulateur
  liste = await chercher(page, 'beaujolais')
  await liste.getByRole('option', { name: /Soirée Beaujolais fictive/ }).click()
  await expect(page).toHaveURL(/#\/simulateurs\?.*sim=soiree/)
  // Une cible de prospection : sa fiche s'ouvre
  liste = await chercher(page, 'handball')
  await liste.getByRole('option', { name: /Club de handball fictif/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Club de handball fictif')
})
